/**
 * Read-only view of a public GitHub account, through /api/github in production
 * and straight from the public API (60 requests/hour per IP) when the proxy is
 * missing. Results are cached in localStorage for 15 minutes.
 */
import type { GithubData, GithubPull, WorkspaceEvent } from '../types'
import type { ProxyPayload, RawEvent, RawPull, RawRepo } from './api-types'

export const DEFAULT_USER = 'evelynrodriguezc'
const USER_KEY = 'nova:gh-user'
const TTL = 15 * 60 * 1000
const API = 'https://api.github.com'

const headers = { Accept: 'application/vnd.github+json' }

/** Only ever open or link to github.com; API data is trusted, but this costs nothing. */
export function isGithubUrl(url: string | undefined | null): url is string {
  if (!url) return false
  try { return new URL(url).origin === 'https://github.com' } catch { return false }
}
const safeUrl = (url: string | undefined): string | undefined => (isGithubUrl(url) ? url : undefined)

export class GithubError extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers })
  if (res.status === 404) throw new GithubError(404, 'not found')
  if (res.status === 403 || res.status === 429) throw new GithubError(403, 'rate limited')
  if (!res.ok) throw new GithubError(res.status, `${res.status}`)
  return res.json() as Promise<T>
}

/** ?gh=user in the URL wins over the saved choice; both fall back to the default account. */
export function savedUser(): string {
  try {
    const fromUrl = normalizeUser(new URLSearchParams(window.location.search).get('gh'))
    if (fromUrl) return fromUrl
    return localStorage.getItem(USER_KEY) || DEFAULT_USER
  } catch { return DEFAULT_USER }
}

export function shareUrl(user: string): string {
  const url = new URL(window.location.origin + window.location.pathname)
  if (user && user !== DEFAULT_USER) url.searchParams.set('gh', user)
  return url.toString()
}

/** Keep the address bar in sync so the visitor can copy it. */
export function reflectUserInUrl(user: string): void {
  try { window.history.replaceState(null, '', shareUrl(user)) } catch { /* ignore */ }
}
export function saveUser(user: string): void {
  try { localStorage.setItem(USER_KEY, user) } catch { /* ignore */ }
}
export function normalizeUser(input: string | null | undefined): string | null {
  const s = String(input ?? '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/^@/, '').split('/')[0] ?? ''
  return /^[A-Za-z0-9-]{1,39}$/.test(s) ? s : null
}

/** "owner/name" or an API URL ending in ".../repos/owner/name" → "name" */
function short(repoRef: string): string {
  const parts = repoRef.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? repoRef
}

/** Spread in `url` only when it points at github.com. */
const withUrl = (url: string) => (isGithubUrl(url) ? { url } : {})

/** Collapse several pushes to one repo on one day into a single event. */
function mapEvents(raw: RawEvent[]): WorkspaceEvent[] {
  const out: WorkspaceEvent[] = []
  const seen = new Map<string, WorkspaceEvent & { count: number }>()
  for (const e of raw) {
    if (!e.repo.name || !e.actor.login) continue
    const repo = short(e.repo.name)
    const url = `https://github.com/${e.repo.name}`
    const day = e.created_at.slice(0, 10)
    if (e.type === 'PushEvent') {
      const key = `${repo}:${day}`
      const prev = seen.get(key)
      if (prev) { prev.count += 1; prev.action = `pushed ${prev.count} times to`; continue }
      const ev: WorkspaceEvent & { count: number } = { id: `gh-${e.id}`, at: e.created_at, actorId: `gh:${e.actor.login}`, type: 'github', action: 'pushed to', target: repo, url, count: 1 }
      seen.set(key, ev)
      out.push(ev)
    } else if (e.type === 'IssueCommentEvent' && e.payload.issue) {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: `gh:${e.actor.login}`, type: 'github', action: 'commented on', target: `#${e.payload.issue.number} in ${repo}`, ...withUrl(e.payload.issue.html_url) })
    } else if (e.type === 'PullRequestEvent' && e.payload.pull_request) {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: `gh:${e.actor.login}`, type: 'github', action: `${e.payload.action} pull request`, target: `#${e.payload.number} in ${repo}`, ...withUrl(e.payload.pull_request.html_url) })
    } else if (e.type === 'CreateEvent' && e.payload.ref_type === 'repository') {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: `gh:${e.actor.login}`, type: 'github', action: 'created', target: repo, url })
    }
  }
  return out.slice(0, 12)
}

/**
 * Production goes through /api/github (one shared token, CDN-cached). Returns
 * null when the proxy is not there or not configured, e.g. on the Vite dev
 * server, so the caller can fall back to the public API.
 */
async function viaProxy(user: string): Promise<ProxyPayload | null> {
  let res: Response
  try {
    res = await fetch(`/api/github?user=${encodeURIComponent(user.toLowerCase())}`)
  } catch { return null }
  if (!res.headers.get('x-nova-proxy')) return null
  if (res.status === 404) throw new GithubError(404, 'not found')
  if (res.status === 429) throw new GithubError(403, 'rate limited')
  if (!res.ok) return null
  return res.json() as Promise<ProxyPayload>
}

async function direct(user: string): Promise<ProxyPayload> {
  const [events, repos] = await Promise.all([
    get<RawEvent[]>(`/users/${user}/events/public?per_page=30`),
    get<RawRepo[]>(`/users/${user}/repos?sort=pushed&per_page=4`),
  ])
  // Oldest open pull requests first: those are the ones waiting.
  // A rate limit here must surface as such, never as "nothing waiting".
  const pullLists = await Promise.all(
    repos.map(r => get<RawPull[]>(`/repos/${r.full_name}/pulls?state=open&sort=created&direction=asc&per_page=10`)
      .catch((err: unknown): RawPull[] => { if (err instanceof GithubError && err.status === 403) throw err; return [] })),
  )
  return { events, repos, pulls: pullLists.flat() }
}

export async function fetchGithub(user: string = DEFAULT_USER, { force = false } = {}): Promise<GithubData> {
  const cacheKey = `nova:gh:${user.toLowerCase()}`
  if (!force) {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as GithubData | null
      if (cached && Date.now() - cached.fetchedAt < TTL) return cached
    } catch { /* ignore */ }
  }

  const { events, repos, pulls: rawPulls } = (await viaProxy(user)) ?? (await direct(user))
  const pulls: GithubPull[] = rawPulls
    .map(i => ({
      id: `pr-${i.id}`,
      repo: short(i.base?.repo?.full_name ?? i.html_url.split('/pull/')[0] ?? ''),
      number: i.number,
      title: i.title,
      openedAt: i.created_at,
      url: safeUrl(i.html_url),
      draft: Boolean(i.draft),
      bot: i.user?.type === 'Bot' || /\[bot\]$/.test(i.user?.login ?? ''),
    }))

  const data: GithubData = {
    user,
    fetchedAt: Date.now(),
    events: mapEvents(events),
    pulls,
    repos: repos.map(r => ({ name: r.name, pushedAt: r.pushed_at, url: safeUrl(r.html_url), language: r.language })),
  }
  try { localStorage.setItem(cacheKey, JSON.stringify(data)) } catch { /* ignore */ }
  return data
}
