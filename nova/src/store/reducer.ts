import { createSeed } from './seed'
import { DAY, formatDate } from '../lib/format'
import { LIMITS } from '../lib/limits'
import type { Action, ISODate, Task, Workspace, WorkspaceEvent } from '../types'

let counter = 0
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`

function addEvent(state: Workspace, event: Omit<WorkspaceEvent, 'id'>): Workspace {
  return { ...state, events: [{ id: uid('e'), session: true, ...event }, ...state.events].slice(0, LIMITS.eventsKept) }
}

function updateTask(state: Workspace, taskId: string, patch: Partial<Task>): Workspace {
  return { ...state, tasks: state.tasks.map(t => (t.id === taskId ? { ...t, ...patch } : t)) }
}

function memberName(state: Workspace, id: string): string {
  return state.members.find(m => m.id === id)?.name ?? id
}

function shortName(state: Workspace, id: string): string {
  const m = state.members.find(x => x.id === id)
  if (!m) return id
  const [first, last] = m.name.split(' ')
  return `${first} ${last?.[0] ?? ''}.`
}

/** Dismissals older than seven days no longer silence anything; drop them so the map can't grow forever. */
function liveDismissals(dismissed: Record<string, ISODate>, now: ISODate): Record<string, ISODate> {
  const cutoff = new Date(now).getTime() - 7 * DAY
  return Object.fromEntries(Object.entries(dismissed).filter(([, at]) => new Date(at).getTime() > cutoff))
}

/** Nothing applied, no time skipped, no visitor input: swapping the data underneath loses nothing. */
const pristine = (state: Workspace): boolean =>
  !state.touched && state.insights.applied.length === 0 && (state.clock?.offsetMs ?? 0) === 0

export function reducer(state: Workspace, action: Action): Workspace {
  // Everything is stamped with the workspace clock, which may be advanced by the visitor.
  const now = new Date(Date.now() + (state.clock?.offsetMs ?? 0)).toISOString()
  const next = reduce(state, action, now)
  // Autopilot actions and data loads never count as the visitor's; a visitor's first action pins the state.
  if (next !== state && !action.auto && action.type !== 'reset' && action.type !== 'board/load' && !next.touched) return { ...next, touched: true }
  return next
}

function reduce(state: Workspace, action: Action, now: ISODate): Workspace {
  switch (action.type) {
    case 'reset':
      return createSeed(Date.now(), state.board)

    case 'board/load':
      // Replay the new board only while nothing has happened yet; otherwise keep it for the next reset.
      return pristine(state) ? createSeed(Date.now(), action.board) : { ...state, board: action.board }

    case 'clock/advance':
      return { ...state, clock: { offsetMs: (state.clock?.offsetMs ?? 0) + action.ms } }

    case 'clock/reset':
      return { ...state, clock: { offsetMs: 0 } }

    case 'workflow/toggle': {
      const wf = state.workflows.find(w => w.id === action.id)
      if (!wf) return state
      const active = !wf.active
      const next = { ...state, workflows: state.workflows.map(w => (w.id === wf.id ? { ...w, active } : w)) }
      return addEvent(next, {
        at: now,
        actorId: action.auto ? 'nova' : 'you',
        type: action.auto ? 'ai' : 'workflow',
        action: active ? 'enabled' : 'paused',
        target: `${wf.name} workflow`,
      })
    }

    case 'task/complete': {
      const task = state.tasks.find(t => t.id === action.id)
      if (!task || task.status === 'done') return state
      let next = updateTask(state, task.id, { status: 'done', completedAt: now, updatedAt: now })
      // Finishing a review task approves the pull request it was created for.
      if (task.reviewOf) {
        next = { ...next, pulls: (next.pulls ?? []).map(p => (p.id === task.reviewOf ? { ...p, approved: true } : p)) }
      }
      return addEvent(next, { at: now, actorId: 'you', type: 'task', action: 'completed', target: task.title })
    }

    case 'insight/dismiss':
      return {
        ...state,
        insights: { ...state.insights, dismissed: { ...liveDismissals(state.insights.dismissed, now), [action.key]: now } },
      }

    case 'insight/apply': {
      const { insight } = action
      const a = insight.action
      if (!a) return state
      let next = state

      switch (a.kind) {
        case 'reassign': {
          const task = state.tasks.find(t => t.id === a.payload.taskId)
          if (!task) return state
          next = updateTask(next, task.id, { assigneeId: a.payload.toId, updatedAt: now })
          next = addEvent(next, {
            at: now, actorId: 'nova', type: 'ai', action: 'reassigned',
            target: `${task.title} to ${shortName(state, a.payload.toId)}`,
          })
          break
        }
        case 'rebalance': {
          for (const { taskId, toId } of a.payload.moves) {
            next = updateTask(next, taskId, { assigneeId: toId, updatedAt: now })
          }
          next = addEvent(next, {
            at: now, actorId: 'nova', type: 'ai', action: 'rebalanced',
            target: `${a.payload.moves.length} tasks off ${memberName(state, a.payload.fromId)}`,
          })
          break
        }
        case 'batch': {
          for (const taskId of a.payload.taskIds) {
            next = updateTask(next, taskId, { status: 'in-progress', batchedAt: now, updatedAt: now })
          }
          next = addEvent(next, {
            at: now, actorId: 'nova', type: 'ai', action: 'batched',
            target: `${a.payload.taskIds.length} ${a.payload.tag} tasks into one session`,
          })
          break
        }
        case 'flag': {
          const p = a.payload
          if ('taskIds' in p) {
            for (const taskId of p.taskIds) next = updateTask(next, taskId, { flagged: true, updatedAt: now })
            next = addEvent(next, { at: now, actorId: 'nova', type: 'ai', action: 'flagged at risk', target: `${p.taskIds.length} tasks` })
          } else {
            const task = state.tasks.find(t => t.id === p.taskId)
            if (!task) return state
            next = updateTask(next, task.id, { flagged: true, updatedAt: now })
            next = addEvent(next, { at: now, actorId: 'nova', type: 'ai', action: 'flagged at risk', target: task.title })
          }
          break
        }
        case 'open-link': {
          next = addEvent(next, {
            at: now, actorId: action.auto ? 'nova' : 'you', type: 'github', action: 'opened',
            target: `${a.payload.target} on GitHub`,
            ...(a.payload.url ? { url: a.payload.url } : {}),
          })
          break
        }
        case 'request-review': {
          const pull = (state.pulls ?? []).find(p => p.id === a.payload.pullId)
          const blocked = state.tasks.find(t => t.id === a.payload.taskId)
          if (!pull || !blocked) return state
          const review: Task = {
            id: uid('t'),
            projectId: blocked.projectId,
            title: `Review PR #${pull.number}`,
            assigneeId: pull.reviewerId,
            status: 'todo',
            points: 1,
            tags: ['review'],
            dueAt: a.payload.dueAt,
            updatedAt: now,
            createdAt: now,
            completedAt: null,
            flagged: false,
            reviewOf: pull.id,
          }
          next = { ...next, tasks: [...next.tasks, review], pulls: next.pulls.map(p => (p.id === pull.id ? { ...p, reviewTaskId: review.id } : p)) }
          next = addEvent(next, {
            at: now, actorId: 'nova', type: 'ai', action: 'asked for review',
            target: `#${pull.number} from ${shortName(state, pull.reviewerId)} before ${formatDate(a.payload.dueAt)}`,
          })
          break
        }
        case 'pause-workflow': {
          const wf = state.workflows.find(w => w.id === a.payload.workflowId)
          if (!wf) return state
          next = { ...next, workflows: next.workflows.map(w => (w.id === wf.id ? { ...w, active: false } : w)) }
          next = addEvent(next, {
            at: now, actorId: 'nova', type: 'ai',
            action: a.payload.reason === 'duplicate' ? 'paused duplicate workflow' : 'paused noisy workflow',
            target: wf.name,
          })
          break
        }
        default:
          return state
      }

      return {
        ...next,
        insights: {
          ...next.insights,
          applied: [{ id: insight.id, rule: insight.rule, at: now }, ...next.insights.applied].slice(0, LIMITS.appliedKept),
          dismissed: { ...liveDismissals(next.insights.dismissed, now), [insight.key]: now },
        },
      }
    }

    default:
      return state
  }
}
