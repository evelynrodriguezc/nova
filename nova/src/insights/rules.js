import { DAY } from '../lib/format.js'
import { memberLoad, openTasks } from '../store/selectors.js'

/**
 * Nova's "AI" is a deterministic rules engine that runs in the browser over the
 * workspace state. Every insight carries the evidence it fired on, a confidence
 * derived from that evidence, and an action the reducer knows how to apply.
 */
const ts = (iso) => new Date(iso).getTime()
const DISMISS_FOR = 7 * DAY

const shortName = (m) => {
  const [first, last] = m.name.split(' ')
  return `${first} ${last?.[0] ?? ''}.`
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

function stalledReviews(state, now) {
  const load = memberLoad(state)
  return state.tasks
    .filter(t => t.status === 'review' && now - ts(t.updatedAt) > 3 * DAY)
    .map(t => {
      const days = Math.floor((now - ts(t.updatedAt)) / DAY)
      const reviewer = state.members.find(m => m.id === t.assigneeId)
      const queue = load.find(l => l.member.id === t.assigneeId)?.open.length ?? 0
      const project = state.projects.find(p => p.id === t.projectId)
      const least = [...load].reverse().find(l => l.member.id !== t.assigneeId)
      return {
        rule: 'stalled-review',
        key: `stalled-review:${t.id}`,
        category: 'Handoff',
        tone: 'muted',
        title: `${t.title.replace(/^Design review: /, 'Design review on ')} has stalled`,
        description: `No activity for ${days} days on ${project?.name ?? 'this project'}. ${reviewer ? shortName(reviewer) : 'The reviewer'} has ${queue} open items ahead of it. Reassigning to ${least ? shortName(least.member) : 'someone else'} keeps the deadline.`,
        evidence: [`in review ${days}d`, `${queue} items in queue`],
        confidence: clamp(55 + days * 5 + queue * 2, 55, 92),
        action: least
          ? { kind: 'reassign', label: `Reassign to ${shortName(least.member)}`, payload: { taskId: t.id, toId: least.member.id } }
          : null,
      }
    })
}

function overload(state) {
  const open = openTasks(state)
  if (open.length < 6) return []
  const load = memberLoad(state)
  const [top] = load
  const share = top.open.length / open.length
  if (share < 0.35 || top.open.length < 4) return []
  const least = load[load.length - 1]
  const moves = top.open
    .filter(t => t.status === 'todo')
    .slice(0, Math.ceil((top.open.length - least.open.length) / 2))
    .map(t => ({ taskId: t.id, toId: least.member.id }))
  if (moves.length === 0) return []
  return [{
    rule: 'overload',
    key: `overload:${top.member.id}`,
    category: 'Capacity',
    tone: 'warn',
    title: `${shortName(top.member)} owns ${Math.round(share * 100)}% of open work`,
    description: `${top.open.length} of ${open.length} open tasks sit with one person while ${shortName(least.member)} has ${least.open.length}. Moving ${moves.length} unstarted ${moves.length === 1 ? 'task' : 'tasks'} evens the queue without touching anything in progress.`,
    evidence: [`${top.open.length}/${open.length} open`, `${least.open.length} on lightest`],
    confidence: clamp(Math.round(60 + (share - 0.35) * 120), 60, 95),
    action: { kind: 'rebalance', label: `Move ${moves.length} to ${shortName(least.member)}`, payload: { fromId: top.member.id, moves } },
  }]
}

function batchable(state) {
  // Small, unstarted tasks that share a tag AND an owner can be drafted in one sitting.
  const open = openTasks(state).filter(t => t.status === 'todo' && !t.batchedAt && t.points <= 3)
  const groups = {}
  for (const t of open) for (const tag of t.tags) (groups[`${tag}|${t.assigneeId}`] ??= []).push(t)
  return Object.entries(groups)
    .filter(([, list]) => list.length >= 3)
    .map(([groupKey, list]) => {
      const tag = groupKey.split('|')[0]
      const titles = list.slice(0, 3).map(t => t.title)
      const saved = 15 * list.length - 10
      return {
        rule: 'batchable',
        key: `batchable:${tag}`,
        category: 'Focus',
        tone: 'accent',
        title: `${list.length} ${tag} tasks ready to batch`,
        description: `${titles.join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''} share enough context to draft in one session. Switching between them individually costs roughly ${saved} extra minutes.`,
        evidence: [`${list.length} tasks tagged ${tag}`],
        confidence: clamp(80 + list.length * 3, 80, 96),
        action: { kind: 'batch', label: 'Batch into one session', payload: { tag, taskIds: list.map(t => t.id) } },
      }
    })
}

function deadlineRisk(state, now) {
  return openTasks(state)
    .filter(t => t.dueAt && !t.flagged && ts(t.dueAt) - now < 2 * DAY)
    .map(t => {
      const hoursLeft = Math.round((ts(t.dueAt) - now) / 3_600_000)
      const overdue = hoursLeft < 0
      const owner = state.members.find(m => m.id === t.assigneeId)
      const project = state.projects.find(p => p.id === t.projectId)
      return {
        rule: 'deadline-risk',
        key: `deadline-risk:${t.id}`,
        category: 'Schedule',
        tone: 'warn',
        title: overdue ? `${t.title} is overdue` : `${t.title} is due in ${hoursLeft < 24 ? `${hoursLeft}h` : `${Math.round(hoursLeft / 24)}d`}`,
        description: `${owner ? shortName(owner) : 'The owner'} still has it ${t.status === 'todo' ? 'unstarted' : t.status.replace('-', ' ')} on ${project?.name ?? 'the project'}. Flagging it puts it at the top of the standup and marks the project at risk until it moves.`,
        evidence: [overdue ? `${-hoursLeft}h overdue` : `${hoursLeft}h left`, t.status],
        confidence: clamp(70 + (overdue ? 20 : Math.round((48 - hoursLeft) / 4)), 70, 95),
        action: { kind: 'flag', label: 'Flag at risk', payload: { taskId: t.id } },
      }
    })
}

function noisyWorkflows(state, now) {
  return state.workflows
    .filter(w => w.active)
    .map(w => ({ w, lastDay: w.runs.filter(r => now - ts(r) < DAY).length }))
    .filter(({ lastDay }) => lastDay >= 6)
    .map(({ w, lastDay }) => ({
      rule: 'noisy-workflow',
      key: `noisy-workflow:${w.id}`,
      category: 'Noise',
      tone: 'muted',
      title: `${w.name} fired ${lastDay} times today`,
      description: `Each run notifies the team lead. That is ${lastDay} interruptions in 24 hours for one automation. Pausing it until the trigger is narrowed cuts the noise immediately.`,
      evidence: [`${lastDay} runs / 24h`],
      confidence: clamp(60 + lastDay * 3, 60, 90),
      action: { kind: 'pause-workflow', label: 'Pause workflow', payload: { workflowId: w.id } },
    }))
}

export function deriveInsights(state, now = Date.now()) {
  const all = [
    ...stalledReviews(state, now),
    ...overload(state),
    ...batchable(state),
    ...deadlineRisk(state, now),
    ...noisyWorkflows(state, now),
  ]
  return all
    .filter(i => {
      const dismissedAt = state.insights.dismissed[i.key]
      return !dismissedAt || now - ts(dismissedAt) > DISMISS_FOR
    })
    .map(i => ({ ...i, id: i.key }))
    .sort((a, b) => b.confidence - a.confidence)
}

export const RULES = [
  { id: 'stalled-review', name: 'Stalled review', description: 'A task has sat in review for more than 3 days.' },
  { id: 'overload', name: 'Overloaded owner', description: 'One person holds 35%+ of all open tasks.' },
  { id: 'batchable', name: 'Batchable work', description: '3+ small unstarted tasks share a tag and an owner.' },
  { id: 'deadline-risk', name: 'Deadline risk', description: 'An open task is due within 48 hours or overdue.' },
  { id: 'noisy-workflow', name: 'Noisy automation', description: 'An automation fired 6+ times in 24 hours.' },
]
export const RULE_COUNT = RULES.length
