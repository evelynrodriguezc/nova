/**
 * Read-only proxy to Nova's demo Linear workspace, plus the state of any
 * GitHub pull requests its issues link to.
 *
 * - One fixed GraphQL query; the request carries no input at all.
 * - Responses are cached on Vercel's CDN for 15 minutes.
 * - Only fields the client maps leave this function.
 *
 * Env: LINEAR_API_KEY (personal key, Read only, Nova demo team).
 *      GITHUB_TOKEN (optional; without it, linked pull requests are left out).
 */
// Node runs these functions as ES modules: relative imports need their .js extension,
// and from src/ only types may be imported (they vanish at compile time).
import type { LinearPayload, RawIssue, RawLinkedPull } from '../src/linear/api-types'
import { CACHE_OK, clientIp, crossSite, overLimit, reply } from './_shared.js'

const LINEAR = 'https://api.linear.app/graphql'
const TEAM = 'NOV'
/** Linear's free plan caps a workspace at 250 issues; one page covers the demo. */
const MAX_ISSUES = 100
const MAX_PULLS = 3
/** https://github.com/owner/repo/pull/12, nothing else. */
const PULL_URL_RE = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/pull\/(\d{1,7})$/

const QUERY = `query Board($team: String!, $first: Int!) {
  team(id: $team) {
    issues(first: $first, orderBy: createdAt) {
      nodes {
        identifier url title createdAt completedAt dueDate estimate
        state { name type }
        project { id name sortOrder }
        labels { nodes { name parent { name } } }
        attachments { nodes { url } }
      }
    }
  }
}`

interface GqlIssue {
  identifier: string
  url: string
  title: string
  createdAt: string
  completedAt: string | null
  dueDate: string | null
  estimate: number | null
  state: { name: string; type: string }
  project: { id: string; name: string; sortOrder: number } | null
  labels: { nodes: { name: string; parent: { name: string } | null }[] }
  attachments: { nodes: { url: string }[] }
}

const trimIssue = (i: GqlIssue): RawIssue => ({
  identifier: i.identifier,
  url: i.url,
  title: i.title,
  createdAt: i.createdAt,
  completedAt: i.completedAt,
  dueDate: i.dueDate,
  estimate: i.estimate,
  state: { name: i.state.name, type: i.state.type },
  project: i.project ? { id: i.project.id, name: i.project.name, sortOrder: i.project.sortOrder } : null,
  labels: i.labels.nodes.map(l => ({ name: l.name, parent: l.parent?.name ?? null })),
  links: i.attachments.nodes.map(a => a.url).filter(u => PULL_URL_RE.test(u)),
})

interface GhPull { number: number; title: string; created_at: string; html_url: string; state: string; merged_at: string | null }

/** A linked pull request's state. A failure just leaves it out: the board still loads. */
async function linkedPull(url: string, token: string): Promise<RawLinkedPull | null> {
  const m = PULL_URL_RE.exec(url)
  if (!m) return null
  const [, owner, repo, number] = m
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${number}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'nova-proxy' },
    })
    if (!res.ok) return null
    const p = (await res.json()) as GhPull
    return {
      url,
      repo: repo ?? '',
      number: p.number,
      title: p.title,
      createdAt: p.created_at,
      state: p.merged_at ? 'merged' : p.state === 'closed' ? 'closed' : 'open',
    }
  } catch {
    return null
  }
}

export async function GET(request: Request): Promise<Response> {
  if (crossSite(request)) return reply(403, { error: 'forbidden' })

  const key = process.env.LINEAR_API_KEY
  if (!key) return reply(503, { error: 'not configured' })

  if (await overLimit(clientIp(request))) return reply(429, { error: 'rate limited' })

  let issues: RawIssue[]
  try {
    const res = await fetch(LINEAR, {
      method: 'POST',
      headers: { Authorization: key, 'content-type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { team: TEAM, first: MAX_ISSUES } }),
    })
    if (res.status === 429) return reply(429, { error: 'rate limited' })
    if (!res.ok) return reply(502, { error: 'upstream' })
    const json = (await res.json()) as { data?: { team?: { issues?: { nodes?: GqlIssue[] } } } }
    const nodes = json.data?.team?.issues?.nodes
    if (!nodes) return reply(502, { error: 'upstream' })
    issues = nodes.map(trimIssue)
  } catch {
    return reply(502, { error: 'upstream' })
  }

  const token = process.env.GITHUB_TOKEN
  const urls = [...new Set(issues.flatMap(i => i.links))].slice(0, MAX_PULLS)
  const pulls = token ? (await Promise.all(urls.map(u => linkedPull(u, token)))).filter(p => p !== null) : []

  const body: LinearPayload = { issues, pulls }
  return reply(200, body, CACHE_OK)
}
