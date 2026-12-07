import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Mock } from 'vitest'
import { GET } from '../../api/linear'
import { toBoard } from '../linear/client'
import type { LinearPayload, RawIssue } from '../linear/api-types'
import { createSeed } from '../store/seed'
import { reducer } from '../store/reducer'
import { SAMPLE_BOARD } from '../store/sample-board'
import { deriveInsights } from '../insights/rules'
import type { Board } from '../types'
import { must } from './helpers'

const NOW = Date.parse('2026-12-04T16:40:00Z')
const PR = 'https://github.com/someone/api/pull/7'

const issue = (over: Partial<RawIssue> = {}): RawIssue => ({
  identifier: 'NOV-1',
  url: 'https://linear.app/x/issue/NOV-1',
  title: 'A task',
  createdAt: '2026-12-01T12:00:00.000Z',
  completedAt: null,
  dueDate: null,
  estimate: 3,
  state: { name: 'Todo', type: 'unstarted' },
  project: { id: 'p1', name: 'Project', sortOrder: 0 },
  labels: [],
  links: [],
  ...over,
})

const board = (issues: RawIssue[], pulls: LinearPayload['pulls'] = []) => must(toBoard({ issues, pulls }), 'board')

describe('Linear board mapping', () => {
  it('replays dates: the latest change becomes now, every gap is kept', () => {
    const b = board([
      issue({ identifier: 'NOV-1', createdAt: '2026-12-01T12:00:00.000Z' }),
      issue({ identifier: 'NOV-2', createdAt: '2026-11-20T00:00:00.000Z', completedAt: '2026-12-03T12:00:00.000Z', state: { name: 'Done', type: 'completed' } }),
      issue({ identifier: 'NOV-3', createdAt: '2026-11-30T12:00:00.000Z', dueDate: '2026-12-04' }),
    ])
    const [one, two, three] = b.tasks
    expect(two?.ageDays).toBe(0)
    expect(one?.ageDays).toBe(2)
    expect(three?.ageDays).toBe(3)
    // Due Dec 4 reads as 17:00 UTC that day: 1 day 5 hours after the anchor.
    expect(three?.dueInDays).toBeCloseTo(1 + 5 / 24, 2)
  })

  it('maps workflow states, and leaves canceled work out', () => {
    const b = board([
      issue({ identifier: 'A', state: { name: 'In Review', type: 'started' } }),
      issue({ identifier: 'B', state: { name: 'In Progress', type: 'started' } }),
      issue({ identifier: 'C', state: { name: 'Backlog', type: 'backlog' } }),
      issue({ identifier: 'D', state: { name: 'Canceled', type: 'canceled' } }),
    ])
    expect(b.tasks.map(t => [t.ref, t.status])).toEqual([['A', 'review'], ['B', 'in-progress'], ['C', 'todo']])
  })

  it('reads the owner from the "Owner" label group, and tags from the rest', () => {
    const b = board([
      issue({ identifier: 'A', labels: [{ name: 'Marcus', parent: 'Owner' }, { name: 'Design', parent: null }] }),
      issue({ identifier: 'B', labels: [{ name: 'Nobody', parent: 'Owner' }] }),
      issue({ identifier: 'C' }),
    ])
    expect(b.tasks.map(t => [t.assigneeId, t.tags])).toEqual([['marcus', ['design']], ['sarah', []], ['sarah', []]])
  })

  it('keeps Linear\'s project order', () => {
    const b = board([
      issue({ identifier: 'A', project: { id: 'late', name: 'Late', sortOrder: 9 } }),
      issue({ identifier: 'B', project: { id: 'early', name: 'Early', sortOrder: 1 } }),
      issue({ identifier: 'C', project: null }),
    ])
    expect(b.projects.map(p => p.name)).toEqual(['Early', 'Late', 'No project'])
  })

  it('links a task to the pull request it attaches, open or not', () => {
    const b = board(
      [issue({ links: [PR] })],
      [{ url: PR, repo: 'api', number: 7, title: 'quota store', createdAt: '2026-12-01T00:00:00.000Z', state: 'merged' }],
    )
    expect(b.tasks[0]?.blockedBy).toBe('pr-api-7')
    expect(b.pulls[0]).toMatchObject({ id: 'pr-api-7', url: PR, done: true, openedDaysAgo: 0.5 })
  })

  it('has nothing to show for an empty workspace', () => {
    expect(toBoard({ issues: [], pulls: [] })).toBeNull()
    expect(toBoard({ issues: [issue({ state: { name: 'Canceled', type: 'canceled' } })], pulls: [] })).toBeNull()
  })
})

describe('seeding from a Linear board', () => {
  // The sample board, as if it had come back from Linear with a real pull request.
  const linear: Board = {
    ...SAMPLE_BOARD,
    source: 'linear',
    tasks: SAMPLE_BOARD.tasks.map((t, i) => ({ ...t, ref: `NOV-${i + 1}`, ...(t.blockedBy ? { blockedBy: 'pr-api-7' } : {}) })),
    pulls: [{ id: 'pr-api-7', number: 7, repo: 'api', title: 'quota store', url: PR, openedDaysAgo: 1, done: false }],
  }

  it('finds the same problems, naming the real pull request', () => {
    const fromLinear = deriveInsights(createSeed(NOW, linear), NOW)
    expect(fromLinear.map(i => i.rule)).toEqual(deriveInsights(createSeed(NOW), NOW).map(i => i.rule))
    expect(must(fromLinear.find(i => i.rule === 'hidden-dependency')).title).toBe('Per-tenant quota config looks on track, but waits on api#7')
  })

  it('stops flagging the dependency once the pull request is merged', () => {
    const merged = { ...linear, pulls: linear.pulls.map(p => ({ ...p, done: true })) }
    expect(deriveInsights(createSeed(NOW, merged), NOW).some(i => i.rule === 'hidden-dependency')).toBe(false)
  })

  it('swaps the board in while nothing has happened, and a reset replays it', () => {
    const loaded = reducer(createSeed(NOW), { type: 'board/load', board: linear })
    expect(loaded.tasks[0]?.ref).toBe('NOV-1')
    expect(loaded.touched).toBeFalsy()
    expect(reducer(loaded, { type: 'reset' }).tasks[0]?.ref).toBe('NOV-1')
  })

  it('never swaps data out from under a visitor who has acted', () => {
    const state = createSeed(NOW)
    const open = must(state.tasks.find(t => t.status === 'todo'))
    const acted = reducer(state, { type: 'task/complete', id: open.id })
    const loaded = reducer(acted, { type: 'board/load', board: linear })
    expect(loaded.tasks).toBe(acted.tasks)
    expect(loaded.board).toBe(linear)
  })
})

describe('Linear proxy', () => {
  let upstream: Mock<(url: string, init?: RequestInit) => Promise<Response>>
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
  const node = {
    identifier: 'NOV-1', url: 'u', title: 't', createdAt: 'c', completedAt: null, dueDate: null, estimate: 2,
    state: { name: 'Todo', type: 'unstarted', color: '#fff' },
    project: { id: 'p', name: 'P', sortOrder: 1, lead: { email: 'x' } },
    labels: { nodes: [{ name: 'Ana', parent: { name: 'Owner' } }] },
    attachments: { nodes: [{ url: PR }, { url: 'https://evil.test/pull/1' }] },
    description: 'long',
  }

  beforeEach(() => {
    vi.stubEnv('LINEAR_API_KEY', 'lin-test')
    vi.stubEnv('GITHUB_TOKEN', 'gh-test')
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
    upstream = vi.fn(async (url: string) => {
      if (url === 'https://api.linear.app/graphql') return json({ data: { team: { issues: { nodes: [node] } } } })
      if (url === 'https://api.github.com/repos/someone/api/pulls/7') return json({ number: 7, title: 'quota', created_at: 'c', html_url: PR, state: 'open', merged_at: null, body: 'long' })
      return json({}, 404)
    })
    vi.stubGlobal('fetch', upstream)
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  const call = (headers: Record<string, string> = {}) => GET(new Request('https://nova.test/api/linear', { headers }))

  it('returns trimmed issues and linked pull requests, cached on the CDN', async () => {
    const res = await call()
    expect(res.status).toBe(200)
    expect(res.headers.get('x-nova-proxy')).toBe('1')
    expect(res.headers.get('cache-control')).toContain('s-maxage=900')
    const body = (await res.json()) as LinearPayload
    expect(body.issues[0]).toEqual({
      identifier: 'NOV-1', url: 'u', title: 't', createdAt: 'c', completedAt: null, dueDate: null, estimate: 2,
      state: { name: 'Todo', type: 'unstarted' },
      project: { id: 'p', name: 'P', sortOrder: 1 },
      labels: [{ name: 'Ana', parent: 'Owner' }],
      links: [PR],
    })
    expect(body.pulls).toEqual([{ url: PR, repo: 'api', number: 7, title: 'quota', createdAt: 'c', state: 'open' }])
    expect(new Headers(upstream.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('lin-test')
  })

  it('only ever calls Linear and fixed GitHub pull request paths', async () => {
    await call()
    for (const [url] of upstream.mock.calls) expect(url).toMatch(/^https:\/\/(api\.linear\.app\/graphql$|api\.github\.com\/repos\/[^/]+\/[^/]+\/pulls\/\d+$)/)
  })

  it('still answers without a GitHub token, just without pull requests', async () => {
    vi.stubEnv('GITHUB_TOKEN', '')
    const body = (await (await call()).json()) as LinearPayload
    expect(body.issues).toHaveLength(1)
    expect(body.pulls).toEqual([])
  })

  it('says 503 without a key, so the sample board stays', async () => {
    vi.stubEnv('LINEAR_API_KEY', '')
    expect((await call()).status).toBe(503)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('refuses cross-site browser requests', async () => {
    expect((await call({ 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  })

  it('maps Linear failures to 429 or 502, never cached', async () => {
    upstream.mockImplementation(async () => json({}, 429))
    expect((await call()).status).toBe(429)
    upstream.mockImplementation(async () => json({ errors: [{ message: 'bad' }] }))
    const res = await call()
    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})
