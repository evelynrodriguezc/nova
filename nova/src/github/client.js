/**
 * Read-only view of a public GitHub account. No token: 60 requests/hour per IP,
 * so results are cached in localStorage for 15 minutes and failures stay silent.
 */
export const GITHUB_USER = 'evelynrodriguezc'
const CACHE_KEY = 'nova:gh'
const TTL = 15 * 60 * 1000
const API = 'https://api.github.com'

const headers = { Accept: 'application/vnd.github+json' }

async function get(path) {
  const res = await fetch(`${API}${path}`, { headers })
  if (!res.ok) throw new Error(`${res.status} ${path}`)
  return res.json()
}

/** "owner/name" or an API URL ending in ".../repos/owner/name" → "name" */
function short(repoRef) {
  const parts = repoRef.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? repoRef
}

/** Collapse several pushes to one repo on one day into a single event. */
function mapEvents(raw) {
  const out = []
  const seen = new Map()
  for (const e of raw) {
    const repo = short(e.repo.name)
    const url = `https://github.com/${e.repo.name}`
    const day = e.created_at.slice(0, 10)
    if (e.type === 'PushEvent') {
      const key = `${repo}:${day}`
      const prev = seen.get(key)
      if (prev) { prev.count += 1; prev.action = `pushed ${prev.count} times to`; continue }
      const ev = { id: `gh-${e.id}`, at: e.created_at, actorId: 'evelyn', type: 'github', action: 'pushed to', target: repo, url, count: 1 }
      seen.set(key, ev)
      out.push(ev)
    } else if (e.type === 'IssueCommentEvent') {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: 'evelyn', type: 'github', action: 'commented on', target: `#${e.payload.issue.number} in ${repo}`, url: e.payload.issue.html_url })
    } else if (e.type === 'PullRequestEvent') {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: 'evelyn', type: 'github', action: `${e.payload.action} pull request`, target: `#${e.payload.number} in ${repo}`, url: e.payload.pull_request.html_url })
    } else if (e.type === 'CreateEvent' && e.payload.ref_type === 'repository') {
      out.push({ id: `gh-${e.id}`, at: e.created_at, actorId: 'evelyn', type: 'github', action: 'created', target: repo, url })
    }
  }
  return out.slice(0, 12)
}

export async function fetchGithub(user = GITHUB_USER) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
    if (cached && Date.now() - cached.fetchedAt < TTL) return cached
  } catch { /* ignore */ }

  const [events, repos] = await Promise.all([
    get(`/users/${user}/events/public?per_page=30`),
    get(`/users/${user}/repos?sort=pushed&per_page=4`),
  ])
  const issueLists = await Promise.all(
    repos.map(r => get(`/repos/${r.full_name}/issues?state=open&per_page=10`).catch(() => [])),
  )
  const pulls = issueLists.flat()
    .filter(i => i.pull_request)
    .map(i => ({
      id: `pr-${i.id}`,
      repo: short(i.repository_url),
      number: i.number,
      title: i.title,
      openedAt: i.created_at,
      url: i.html_url,
      bot: i.user?.type === 'Bot' || /\[bot\]$/.test(i.user?.login ?? ''),
    }))

  const data = {
    user,
    fetchedAt: Date.now(),
    events: mapEvents(events),
    pulls,
    repos: repos.map(r => ({ name: r.name, pushedAt: r.pushed_at, url: r.html_url, language: r.language })),
  }
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)) } catch { /* ignore */ }
  return data
}
