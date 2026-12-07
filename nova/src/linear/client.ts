/**
 * Reads the demo Linear workspace through /api/linear and turns it into a
 * board Nova can seed from.
 *
 * Dates are replayed: every issue keeps its real distance from the most recent
 * change in the workspace, and that change is placed at "now". The gaps are
 * Linear's, so the rules find what a team would have found on the day; the
 * demo never goes stale. People and calendars stay sample data: Linear's
 * "Owner" label group says which sample teammate owns each issue.
 */
import { DAY } from '../lib/format'
import { OWNERS } from '../store/sample-board'
import type { Board, BoardProject, BoardPull, BoardTask, TaskStatus } from '../types'
import type { LinearPayload, RawIssue, RawLinkedPull } from './api-types'

const CACHE_KEY = 'nova:linear'
const TTL = 15 * 60 * 1000
const TONES = ['accent', 'warn', 'ok'] as const
/** A due date is a calendar day; read it as the end of that working day. */
const DUE_HOUR = 'T17:00:00.000Z'
const FALLBACK_OWNER = 'sarah'

const ms = (iso: string) => new Date(iso).getTime()
/** The last time an issue changed in a way Nova reads: completion, or creation. */
const activity = (i: RawIssue) => ms(i.completedAt ?? i.createdAt)
const round = (days: number) => Math.round(days * 100) / 100

function status(i: RawIssue): TaskStatus | null {
  switch (i.state.type) {
    case 'completed': return 'done'
    case 'started': return /review/i.test(i.state.name) ? 'review' : 'in-progress'
    case 'unstarted':
    case 'backlog':
    case 'triage': return 'todo'
    default: return null // canceled, duplicate
  }
}

function owner(i: RawIssue): string {
  const name = i.labels.find(l => l.parent?.toLowerCase() === 'owner')?.name.toLowerCase()
  return name && (OWNERS as readonly string[]).includes(name) ? name : FALLBACK_OWNER
}

const pullId = (p: { repo: string; number: number }) => `pr-${p.repo}-${p.number}`

/** Pure: payload in, board out. `null` when there is nothing worth showing. */
export function toBoard(payload: LinearPayload): Board | null {
  const live = payload.issues.flatMap(i => {
    const s = status(i)
    return s ? [{ issue: i, status: s }] : []
  })
  if (live.length === 0) return null

  const anchor = Math.max(...live.map(({ issue }) => activity(issue)))
  const daysBefore = (t: number) => round(Math.max(0, (anchor - t) / DAY))

  // Projects in Linear's own order (drag to reorder there); issues without one share a bucket at the end.
  const seen = new Map<string, { name: string; order: number }>()
  for (const { issue: i } of live) {
    const id = i.project?.id ?? 'none'
    if (!seen.has(id)) seen.set(id, { name: i.project?.name ?? 'No project', order: i.project?.sortOrder ?? Infinity })
  }
  const projects: BoardProject[] = [...seen.entries()]
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([id, p], n) => ({ id, name: p.name, tone: TONES[n % TONES.length] ?? 'accent' }))
  const projectOf = (i: RawIssue): string => i.project?.id ?? 'none'

  const pulls: BoardPull[] = payload.pulls.map((p: RawLinkedPull) => ({
    id: pullId(p),
    number: p.number,
    repo: p.repo,
    title: p.title,
    url: p.url,
    openedDaysAgo: daysBefore(ms(p.createdAt)),
    done: p.state !== 'open',
  }))

  const tasks: BoardTask[] = live.map(({ issue: i, status: s }) => {
    const blocked = pulls.find(p => i.links.includes(p.url ?? ''))
    return {
      ref: i.identifier,
      url: i.url,
      projectId: projectOf(i),
      title: i.title,
      assigneeId: owner(i),
      status: s,
      points: i.estimate ?? 1,
      tags: i.labels.filter(l => !l.parent).map(l => l.name.toLowerCase()),
      dueInDays: i.dueDate ? round((ms(i.dueDate + DUE_HOUR) - anchor) / DAY) : null,
      ageDays: daysBefore(activity(i)),
      ...(blocked ? { blockedBy: blocked.id } : {}),
    }
  })

  return { source: 'linear', projects, tasks, pulls }
}

interface Cached { at: number; board: Board }

/** The last board read in this browser, if it is still fresh. Lets a repeat visit start on Linear data. */
export function cachedBoard(): Board | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Cached | null
    return c && Date.now() - c.at < TTL && c.board?.source === 'linear' ? c.board : null
  } catch { return null }
}

/** `null` when the proxy is missing, unconfigured or failing: the sample board stands in. */
export async function fetchBoard(): Promise<Board | null> {
  const cached = cachedBoard()
  if (cached) return cached
  let res: Response
  try {
    res = await fetch('/api/linear')
  } catch { return null }
  if (!res.ok || !res.headers.get('x-nova-proxy')) return null
  try {
    const board = toBoard((await res.json()) as LinearPayload)
    if (board) localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), board } satisfies Cached))
    return board
  } catch { return null }
}
