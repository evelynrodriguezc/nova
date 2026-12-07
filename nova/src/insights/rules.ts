import { DAY, formatDate } from '../lib/format'
import { memberLoad, openTasks, projectStatus, workflowWaste } from '../store/selectors'
import type { GithubData, GithubPull, ISODate, Insight, InsightAction, Member, RawInsight, RuleId, Task, Workflow, Workspace } from '../types'

/**
 * Nova's "AI" is a deterministic rules engine that runs in the browser over the
 * workspace state. Every insight carries the evidence it fired on, a confidence
 * derived from that evidence, and an action the reducer knows how to apply.
 */
const ts = (iso: ISODate) => new Date(iso).getTime()
const DISMISS_FOR = 7 * DAY

const shortName = (m: Pick<Member, 'name'>) => {
  const [first, last] = m.name.split(' ')
  return `${first} ${last?.[0] ?? ''}.`
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const list = groups.get(key)
    if (list) list.push(item)
    else groups.set(key, [item])
  }
  return groups
}

function stalledReviews(state: Workspace, now: number): RawInsight[] {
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
        description: `No activity for ${days} days on ${project?.name ?? 'this project'}. ${reviewer ? shortName(reviewer) : 'The reviewer'} has ${queue} open items ahead of it.`,
        evidence: [`in review ${days}d`, `${queue} items in queue`],
        confidence: clamp(55 + days * 5 + queue * 2, 55, 92),
        action: least
          ? { kind: 'reassign', label: `Reassign to ${shortName(least.member)}`, payload: { taskId: t.id, toId: least.member.id } }
          : null,
      }
    })
}

function overload(state: Workspace): RawInsight[] {
  const open = openTasks(state)
  if (open.length < 6) return []
  const load = memberLoad(state)
  const top = load[0]
  const least = load[load.length - 1]
  if (!top || !least) return []
  const share = top.open.length / open.length
  if (share < 0.35 || top.open.length < 4) return []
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
    description: `${top.open.length} of ${open.length} open tasks sit with one person. ${shortName(least.member)} has ${least.open.length}.`,
    evidence: [`${top.open.length}/${open.length} open`, `${least.open.length} on lightest`],
    confidence: clamp(Math.round(60 + (share - 0.35) * 120), 60, 95),
    action: { kind: 'rebalance', label: `Move ${moves.length} to ${shortName(least.member)}`, payload: { fromId: top.member.id, moves } },
  }]
}

function batchable(state: Workspace): RawInsight[] {
  // Small, unstarted tasks that share a tag AND an owner can be drafted in one sitting.
  const open = openTasks(state).filter(t => t.status === 'todo' && !t.batchedAt && t.points <= 3)
  const pairs = open.flatMap(t => t.tags.map(tag => ({ tag, t })))
  const groups = groupBy(pairs, ({ tag, t }) => `${tag}|${t.assigneeId}`)
  return [...groups.values()]
    .map(group => ({ tag: group[0]?.tag ?? '', list: group.map(g => g.t) }))
    .filter(({ list }) => list.length >= 3)
    .map(({ tag, list }) => {
      const titles = list.slice(0, 3).map(t => t.title)
      const saved = 15 * list.length - 10
      return {
        rule: 'batchable',
        key: `batchable:${tag}`,
        category: 'Focus',
        tone: 'accent',
        title: `${list.length} ${tag} tasks ready to batch`,
        description: `${titles.join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}. One session saves about ${saved} minutes.`,
        evidence: [`${list.length} tasks tagged ${tag}`],
        confidence: clamp(80 + list.length * 3, 80, 96),
        action: { kind: 'batch', label: 'Batch into one session', payload: { tag, taskIds: list.map(t => t.id) } },
      }
    })
}

/**
 * One card per task when a project has a single deadline at risk; one card per
 * project when it has several, so letting days pass doesn't flood the brief
 * with near-identical rows.
 */
type Dated = Task & { dueAt: ISODate }
const hasDue = (t: Task): t is Dated => t.dueAt !== null

function deadlineRisk(state: Workspace, now: number): RawInsight[] {
  const atRisk = openTasks(state).filter(hasDue).filter(t => !t.flagged && ts(t.dueAt) - now < 2 * DAY)
  return [...groupBy(atRisk, t => t.projectId)].flatMap(([projectId, list]) =>
    list.length === 1 ? singleDeadline(state, now, list) : [projectDeadlines(state, now, projectId, list)])
}

function projectDeadlines(state: Workspace, now: number, projectId: string, list: Dated[]): RawInsight {
  const project = state.projects.find(p => p.id === projectId)
  const overdue = list.filter(t => ts(t.dueAt) < now).length
  const soon = list.length - overdue
  const worst = Math.max(...list.map(t => (now - ts(t.dueAt)) / 3_600_000))
  return {
    rule: 'deadline-risk',
    key: `deadline-risk:project:${projectId}`,
    category: 'Schedule',
    tone: 'warn',
    title: overdue === list.length
      ? `${list.length} tasks on ${project?.name ?? 'a project'} are overdue`
      : `${list.length} tasks on ${project?.name ?? 'a project'} are due within 48h`,
    description: `${list.slice(0, 3).map(t => t.title).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}.`,
    evidence: [...(overdue ? [`${overdue} overdue`] : []), ...(soon ? [`${soon} due < 48h`] : [])],
    confidence: clamp(75 + list.length * 3 + (worst > 0 ? 10 : 0), 75, 95),
    action: { kind: 'flag', label: `Flag ${list.length} at risk`, payload: { taskIds: list.map(t => t.id) } },
  }
}

function singleDeadline(state: Workspace, now: number, list: Dated[]): RawInsight[] {
  return list.map(t => {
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
        description: `Still ${t.status === 'todo' ? 'unstarted' : t.status.replace('-', ' ')} with ${owner ? shortName(owner) : 'the owner'} on ${project?.name ?? 'the project'}.`,
        evidence: [overdue ? `${-hoursLeft}h overdue` : `${hoursLeft}h left`, t.status],
        confidence: clamp(70 + (overdue ? 20 : Math.round((48 - hoursLeft) / 4)), 70, 95),
        action: { kind: 'flag', label: 'Flag at risk', payload: { taskId: t.id } },
      }
    })
}

/**
 * A task the board calls healthy that cannot ship: it waits on a pull request
 * with no approval, and the only reviewer is out before the due date. No single
 * tool sees this: the board has the task, the repo has the PR, the calendar has the absence.
 */
function hiddenDependencies(state: Workspace, now: number): RawInsight[] {
  return openTasks(state)
    .filter(hasDue)
    .filter(t => t.blockedBy && !t.flagged && projectStatus(state, t.projectId, now) === 'on-track')
    .flatMap((t): RawInsight[] => {
      const pull = (state.pulls ?? []).find(p => p.id === t.blockedBy)
      if (!pull || pull.approved || pull.reviewTaskId) return []
      const due = ts(t.dueAt)
      const reviewer = state.members.find(m => m.id === pull.reviewerId)
      const out = reviewer?.away?.find(a => ts(a.from) < due && ts(a.to) > now)
      if (!reviewer || !out) return []
      const leavesLater = ts(out.from) > now
      const first = reviewer.name.split(' ')[0] ?? reviewer.name
      const project = state.projects.find(p => p.id === t.projectId)
      // A real pull request names its repo; the sample one lives in the team's only repo.
      const pr = pull.url ? `${pull.repo}#${pull.number}` : `#${pull.number}`
      return [{
        rule: 'hidden-dependency',
        key: `hidden-dependency:${t.id}`,
        category: 'Dependency',
        tone: 'warn',
        title: `${t.title} looks on track, but waits on ${pr}`,
        description: `${project?.name ?? 'The project'} reads on track. But PR ${pr} (${pull.title}) has no approval, and ${first}, its only reviewer, is out ${formatDate(out.from)} to ${formatDate(out.to)}. The task is due ${formatDate(t.dueAt)}.`,
        evidence: ['on track on the board', `${pr} not approved`, `${first} out from ${formatDate(out.from)}`],
        confidence: clamp(Math.round(75 + (due - Math.max(now, ts(out.from))) / DAY * 4), 75, 94),
        action: (leavesLater
          ? { kind: 'request-review', label: `Ask ${shortName(reviewer)} to review before ${formatDate(out.from)}`, payload: { pullId: pull.id, taskId: t.id, dueAt: out.from } }
          : { kind: 'flag', label: 'Flag at risk', payload: { taskId: t.id } }) satisfies InsightAction,
      }]
    })
}

const dollars = (n: number) => `$${Math.round(n)}`

/**
 * Two active automations on the same trigger. The one whose runs mostly change
 * nothing is the duplicate: the other one got there first.
 */
function duplicateWorkflows(state: Workspace, now: number): RawInsight[] {
  const onTrigger = state.workflows.filter((w): w is Workflow & { trigger: string } => w.active && Boolean(w.trigger))
  return [...groupBy(onTrigger, w => w.trigger).values()]
    .map(group => group
      .map(w => ({ w, ...workflowWaste(w, now) }))
      .filter(x => x.runsWeek > 0)
      .sort((a, b) => b.emptyShare - a.emptyShare))
    .flatMap(([dup, keep]): RawInsight[] => (!dup || !keep || dup.emptyWeek === 0) ? [] : [{
      rule: 'duplicate-workflow',
      key: `duplicate-workflow:${dup.w.id}`,
      category: 'Waste',
      tone: 'warn',
      title: `${dup.w.name} duplicates ${keep.w.name}`,
      description: `Both fire on the same trigger. ${dup.emptyWeek} of ${dup.runsWeek} ${dup.w.name} runs this week changed nothing because ${keep.w.name} got there first. About ${dollars(dup.perMonth)} a month in API credits.`,
      evidence: ['same trigger', `${dup.emptyWeek}/${dup.runsWeek} runs did nothing`, `${dollars(dup.perMonth)}/mo`],
      confidence: clamp(Math.round(65 + dup.emptyShare * 30), 65, 95),
      action: { kind: 'pause-workflow', label: `Pause ${dup.w.name}`, payload: { workflowId: dup.w.id, reason: 'duplicate' } },
    }])
}

function noisyWorkflows(state: Workspace, now: number): RawInsight[] {
  return state.workflows
    .filter(w => w.active)
    .map(w => {
      const lastDay = w.runs.filter(r => now - ts(r) < DAY)
      const empty = new Set(w.emptyRuns ?? [])
      return { w, lastDay: lastDay.length, emptyDay: lastDay.filter(r => empty.has(r)).length, waste: workflowWaste(w, now) }
    })
    .filter(({ lastDay }) => lastDay >= 6)
    .map(({ w, lastDay, emptyDay, waste }): RawInsight => ({
      rule: 'noisy-workflow',
      key: `noisy-workflow:${w.id}`,
      category: 'Noise',
      tone: 'muted',
      title: `${w.name} fired ${lastDay} times today`,
      description: emptyDay > 0
        ? `${lastDay} interruptions in 24 hours, ${emptyDay} of them changed nothing. About ${dollars(waste.perMonth)} a month in API credits.`
        : `${lastDay} interruptions in 24 hours from one automation.`,
      evidence: [`${lastDay} runs / 24h`, ...(emptyDay > 0 ? [`${emptyDay} did nothing`] : [])],
      confidence: clamp(60 + lastDay * 3 + emptyDay * 2, 60, 92),
      action: { kind: 'pause-workflow', label: 'Pause workflow', payload: { workflowId: w.id } },
    }))
}

function waitingPulls(external: GithubData | null, now: number): RawInsight[] {
  if (!external) return []
  const pulls = external.pulls.filter(p => now - ts(p.openedAt) > 3 * DAY)
  return [...groupBy<GithubPull>(pulls, p => p.repo)]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 2)
    .map(([repo, list]): RawInsight => {
      const oldest = list.reduce((m, p) => Math.max(m, now - ts(p.openedAt)), 0)
      const days = Math.floor(oldest / DAY)
      const bots = list.every(p => p.bot)
      return {
        rule: 'waiting-pr',
        key: `waiting-pr:${repo}`,
        category: 'GitHub',
        tone: 'muted',
        title: `${list.length} pull ${list.length === 1 ? 'request' : 'requests'} waiting on ${repo}`,
        description: `${bots ? 'All from Dependabot. ' : ''}The oldest has been open ${days} days. Live from github.com/${external.user}.`,
        evidence: [`${list.length} open`, `oldest ${days}d`, bots ? 'dependabot' : 'human'],
        confidence: clamp(50 + Math.min(days, 60) / 2 + list.length * 3, 50, 90),
        action: { kind: 'open-link', label: 'Review on GitHub', payload: { url: list[0]?.url, target: `${list.length} PRs on ${repo}` } },
      }
    })
}

/**
 * What each rule has to look at to fire. A signal that joins several tools is
 * one no single tool can show its team, so it leads the brief whatever its
 * confidence; within the same reach, the more confident signal goes first.
 */
export const SOURCES: Record<RuleId, readonly string[]> = {
  'stalled-review': ['tasks'],
  overload: ['tasks'],
  batchable: ['tasks'],
  'deadline-risk': ['tasks'],
  'hidden-dependency': ['tasks', 'code', 'calendar'],
  'duplicate-workflow': ['automations'],
  'noisy-workflow': ['automations'],
  'waiting-pr': ['code'],
}

export function deriveInsights(state: Workspace, now: number = Date.now(), external: GithubData | null = null): Insight[] {
  const all = [
    ...stalledReviews(state, now),
    ...overload(state),
    ...batchable(state),
    ...deadlineRisk(state, now),
    ...hiddenDependencies(state, now),
    ...duplicateWorkflows(state, now),
    ...noisyWorkflows(state, now),
    ...waitingPulls(external, now),
  ]
  return all
    .filter(i => {
      const dismissedAt = state.insights.dismissed[i.key]
      return !dismissedAt || now - ts(dismissedAt) > DISMISS_FOR
    })
    // Confidence is shown as a whole percent; rounding here covers every rule.
    .map((i): Insight => ({ ...i, id: i.key, confidence: Math.round(i.confidence) }))
    .sort((a, b) => SOURCES[b.rule].length - SOURCES[a.rule].length || b.confidence - a.confidence)
}

export const RULES: { id: RuleId; name: string; description: string }[] = [
  { id: 'stalled-review', name: 'Stalled review', description: 'A task has sat in review for more than 3 days.' },
  { id: 'overload', name: 'Overloaded owner', description: 'One person holds 35%+ of all open tasks.' },
  { id: 'batchable', name: 'Batchable work', description: '3+ small unstarted tasks share a tag and an owner.' },
  { id: 'deadline-risk', name: 'Deadline risk', description: 'An open task is due within 48 hours or overdue.' },
  { id: 'hidden-dependency', name: 'Hidden dependency', description: 'Waits on a PR whose reviewer is out.' },
  { id: 'duplicate-workflow', name: 'Duplicate automation', description: 'Two automations doing the same job.' },
  { id: 'noisy-workflow', name: 'Noisy automation', description: 'An automation fired 6+ times in 24 hours.' },
  { id: 'waiting-pr', name: 'Waiting pull request', description: 'A GitHub PR has waited 3+ days. Live.' },
]
export const RULE_COUNT = RULES.length
