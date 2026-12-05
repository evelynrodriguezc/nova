/**
 * Read-only proxy to the public GitHub API, so visitors share one token's
 * 5,000 requests an hour instead of spending their own IP's 60.
 *
 * - Fixed paths only: a validated username in, three known endpoints out.
 * - Responses are cached on Vercel's CDN for 15 minutes per username.
 * - Optional per-IP rate limit when UPSTASH_REDIS_REST_URL/TOKEN are set.
 * - Every response carries `x-nova-proxy`, so the client can tell this
 *   function apart from a dev server's HTML fallback and go direct instead.
 *
 * Env: GITHUB_TOKEN (fine-grained, public repositories read-only).
 */
import type { ProxyPayload, RawEvent, RawPull, RawRepo } from '../src/github/api-types'

const API = 'https://api.github.com'
const USER_RE = /^[A-Za-z0-9-]{1,39}$/
const REPO_RE = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/
const LIMIT_PER_MINUTE = 20

const CACHE_OK = 'public, max-age=60, s-maxage=900, stale-while-revalidate=600'
const CACHE_NOT_FOUND = 'public, max-age=60, s-maxage=300'

function reply(status: number, body: ProxyPayload | { error: string }, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
      'x-nova-proxy': '1',
      'x-content-type-options': 'nosniff',
    },
  })
}

class Upstream extends Error {
  readonly status: number
  constructor(status: number) { super(`github ${status}`); this.status = status }
}

async function gh<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'nova-proxy',
    },
  })
  if (!res.ok) throw new Upstream(res.status)
  return res.json() as Promise<T>
}

/** Fixed-window counter in Upstash Redis. Fails open: a limiter outage must not take the demo down. */
async function overLimit(ip: string | null): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token || !ip) return false
  const key = `nova:rl:${ip}:${Math.floor(Date.now() / 60_000)}`
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify([['INCR', key], ['EXPIRE', key, '60']]),
    })
    const [incr] = (await res.json()) as { result?: unknown }[]
    return Number(incr?.result) > LIMIT_PER_MINUTE
  } catch {
    return false
  }
}

const clientIp = (request: Request): string | null =>
  request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null

// Only the fields the client maps. Keeps the cached payload small and the surface obvious.
const trimEvent = (e: RawEvent): RawEvent => ({
  id: e.id,
  type: e.type,
  created_at: e.created_at,
  actor: { login: e.actor?.login },
  repo: { name: e.repo?.name },
  payload: {
    action: e.payload?.action,
    number: e.payload?.number,
    ref_type: e.payload?.ref_type,
    issue: e.payload?.issue ? { number: e.payload.issue.number, html_url: e.payload.issue.html_url } : undefined,
    pull_request: e.payload?.pull_request ? { html_url: e.payload.pull_request.html_url } : undefined,
  },
})
const trimRepo = (r: RawRepo): RawRepo => ({ name: r.name, full_name: r.full_name, pushed_at: r.pushed_at, html_url: r.html_url, language: r.language })
const trimPull = (p: RawPull): RawPull => ({
  id: p.id,
  number: p.number,
  title: p.title,
  created_at: p.created_at,
  html_url: p.html_url,
  draft: p.draft,
  user: { login: p.user?.login, type: p.user?.type },
  base: { repo: { full_name: p.base?.repo?.full_name } },
})

export async function GET(request: Request): Promise<Response> {
  // Browsers say where a request came from. Refuse other sites embedding this endpoint;
  // non-browser clients send nothing and meet the rate limit instead.
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return reply(403, { error: 'forbidden' })

  const user = new URL(request.url).searchParams.get('user') ?? ''
  if (!USER_RE.test(user)) return reply(400, { error: 'bad user' })

  const token = process.env.GITHUB_TOKEN
  if (!token) return reply(503, { error: 'not configured' })

  if (await overLimit(clientIp(request))) return reply(429, { error: 'rate limited' })

  try {
    const [events, repos] = await Promise.all([
      gh<RawEvent[]>(`/users/${user}/events/public?per_page=30`, token),
      gh<RawRepo[]>(`/users/${user}/repos?sort=pushed&per_page=4`, token),
    ])
    const safeRepos = repos.filter(r => REPO_RE.test(r.full_name ?? ''))
    const pullLists = await Promise.all(
      safeRepos.map(r => gh<RawPull[]>(`/repos/${r.full_name}/pulls?state=open&sort=created&direction=asc&per_page=10`, token)
        .catch((err: unknown): RawPull[] => { if (err instanceof Upstream && (err.status === 403 || err.status === 429)) throw err; return [] })),
    )
    return reply(200, {
      events: events.map(trimEvent),
      repos: safeRepos.map(trimRepo),
      pulls: pullLists.flat().map(trimPull),
    }, CACHE_OK)
  } catch (err) {
    if (err instanceof Upstream && err.status === 404) return reply(404, { error: 'not found' }, CACHE_NOT_FOUND)
    if (err instanceof Upstream && (err.status === 403 || err.status === 429)) return reply(429, { error: 'rate limited' })
    return reply(502, { error: 'upstream' })
  }
}
