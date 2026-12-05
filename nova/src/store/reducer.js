import { createSeed } from './seed.js'

let counter = 0
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`

function addEvent(state, event) {
  return { ...state, events: [{ id: uid('e'), session: true, ...event }, ...state.events] }
}

function updateTask(state, taskId, patch) {
  return { ...state, tasks: state.tasks.map(t => (t.id === taskId ? { ...t, ...patch } : t)) }
}

function memberName(state, id) {
  return state.members.find(m => m.id === id)?.name ?? id
}

function shortName(state, id) {
  const m = state.members.find(x => x.id === id)
  if (!m) return id
  const [first, last] = m.name.split(' ')
  return `${first} ${last?.[0] ?? ''}.`
}

export function reducer(state, action) {
  // Everything is stamped with the workspace clock, which may be advanced by the visitor.
  const now = new Date(Date.now() + (state.clock?.offsetMs ?? 0)).toISOString()
  const next = reduce(state, action, now)
  // Autopilot actions never count as the visitor's; a visitor's first action pins the state.
  if (next !== state && !action.auto && action.type !== 'reset' && !next.touched) return { ...next, touched: true }
  return next
}

function reduce(state, action, now) {
  switch (action.type) {
    case 'reset':
      return createSeed()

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
      const next = updateTask(state, task.id, { status: 'done', completedAt: now, updatedAt: now })
      return addEvent(next, { at: now, actorId: 'you', type: 'task', action: 'completed', target: task.title })
    }

    case 'insight/dismiss':
      return {
        ...state,
        insights: { ...state.insights, dismissed: { ...state.insights.dismissed, [action.key]: now } },
      }

    case 'insight/apply': {
      const { insight } = action
      const { kind, payload } = insight.action
      let next = state

      if (kind === 'reassign') {
        const task = state.tasks.find(t => t.id === payload.taskId)
        if (!task) return state
        next = updateTask(next, task.id, { assigneeId: payload.toId, updatedAt: now })
        next = addEvent(next, {
          at: now, actorId: 'nova', type: 'ai', action: 'reassigned',
          target: `${task.title} to ${shortName(state, payload.toId)}`,
        })
      } else if (kind === 'rebalance') {
        for (const { taskId, toId } of payload.moves) {
          next = updateTask(next, taskId, { assigneeId: toId, updatedAt: now })
        }
        next = addEvent(next, {
          at: now, actorId: 'nova', type: 'ai', action: 'rebalanced',
          target: `${payload.moves.length} tasks off ${memberName(state, payload.fromId)}`,
        })
      } else if (kind === 'batch') {
        for (const taskId of payload.taskIds) {
          next = updateTask(next, taskId, { status: 'in-progress', batchedAt: now, updatedAt: now })
        }
        next = addEvent(next, {
          at: now, actorId: 'nova', type: 'ai', action: 'batched',
          target: `${payload.taskIds.length} ${payload.tag} tasks into one session`,
        })
      } else if (kind === 'flag') {
        const task = state.tasks.find(t => t.id === payload.taskId)
        if (!task) return state
        next = updateTask(next, task.id, { flagged: true, updatedAt: now })
        next = addEvent(next, { at: now, actorId: 'nova', type: 'ai', action: 'flagged at risk', target: task.title })
      } else if (kind === 'open-link') {
        next = addEvent(next, { at: now, actorId: action.auto ? 'nova' : 'you', type: 'github', action: 'opened', target: `${payload.target} on GitHub`, url: payload.url })
      } else if (kind === 'pause-workflow') {
        const wf = state.workflows.find(w => w.id === payload.workflowId)
        if (!wf) return state
        next = { ...next, workflows: next.workflows.map(w => (w.id === wf.id ? { ...w, active: false } : w)) }
        next = addEvent(next, { at: now, actorId: 'nova', type: 'ai', action: 'paused noisy workflow', target: wf.name })
      } else {
        return state
      }

      return {
        ...next,
        insights: {
          ...next.insights,
          applied: [{ id: insight.id, rule: insight.rule, at: now }, ...next.insights.applied],
          dismissed: { ...next.insights.dismissed, [insight.key]: now },
        },
      }
    }

    default:
      return state
  }
}
