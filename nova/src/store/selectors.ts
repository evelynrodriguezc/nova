import { DAY, formatPercentChange } from '../lib/format'
import type { GithubData, ISODate, Member, Project, Task, Workflow, Workspace, WorkspaceEvent } from '../types'

const ts = (iso: ISODate) => new Date(iso).getTime()

/** Anyone who can appear in the feed: a member, Nova, the visitor or a GitHub login. */
export type Person = Pick<Member, 'id' | 'name' | 'initials' | 'tone'>
export type ProjectStatus = 'done' | 'at-risk' | 'on-track'
export interface ProjectView extends Project { progress: number; status: ProjectStatus; openCount: number }
export interface Load { member: Member; open: Task[] }

export function memberById(state: Workspace, id: string): Person {
  if (id === 'nova') return { id: 'nova', name: 'Nova AI', initials: 'AI', tone: 'nova' }
  if (id === 'you') return { id: 'you', name: 'You', initials: 'YO', tone: 'accent' }
  if (id.startsWith('gh:')) {
    const login = id.slice(3)
    return { id, name: login, initials: login.slice(0, 2).toUpperCase(), tone: 'team' }
  }
  return state.members.find(m => m.id === id) ?? { id, name: id, initials: '?', tone: 'neutral' }
}

export function openTasks(state: Workspace): Task[] {
  return state.tasks.filter(t => t.status !== 'done')
}

export function projectProgress(state: Workspace, projectId: string): number {
  const tasks = state.tasks.filter(t => t.projectId === projectId)
  if (tasks.length === 0) return 0
  const done = tasks.filter(t => t.status === 'done').length
  return Math.round((done / tasks.length) * 100)
}

/** 'done' | 'at-risk' | 'on-track' derived from tasks, not stored. */
export function projectStatus(state: Workspace, projectId: string, now: number): ProjectStatus {
  const tasks = state.tasks.filter(t => t.projectId === projectId)
  if (tasks.length > 0 && tasks.every(t => t.status === 'done')) return 'done'
  const soon = now + 2 * DAY
  const atRisk = tasks.some(t => t.status !== 'done' && (t.flagged || (t.dueAt && ts(t.dueAt) < soon)))
  return atRisk ? 'at-risk' : 'on-track'
}

export function projectsWithProgress(state: Workspace, now: number): ProjectView[] {
  return state.projects.map(p => ({
    ...p,
    progress: projectProgress(state, p.id),
    status: projectStatus(state, p.id, now),
    openCount: state.tasks.filter(t => t.projectId === p.id && t.status !== 'done').length,
  }))
}

/** Count per day for the last `days` days (oldest first), cumulative when asked. */
export function dailySeries(timestamps: (ISODate | null)[], now: number, days = 7, { cumulative = false } = {}): number[] {
  const buckets: number[] = Array(days).fill(0)
  for (const iso of timestamps) {
    if (!iso) continue
    const age = Math.max(0, (now - ts(iso)) / DAY)
    if (age >= days) continue
    const i = days - 1 - Math.floor(age)
    buckets[i] = (buckets[i] ?? 0) + 1
  }
  if (!cumulative) return buckets
  let run = 0
  return buckets.map(v => (run += v))
}

function inWindow(iso: ISODate | null, now: number, fromDaysAgo: number, toDaysAgo = 0): boolean {
  if (!iso) return false
  const t = ts(iso)
  // No upper bound for the current window: `now` is sampled once a minute, so
  // an event created a second ago can sit slightly "in the future".
  const upper = toDaysAgo === 0 ? Infinity : now - toDaysAgo * DAY
  return t <= upper && t > now - fromDaysAgo * DAY
}

export function stats(state: Workspace, now: number) {
  const done = state.tasks.filter(t => t.status === 'done')
  const doneThisWeek = done.filter(t => inWindow(t.completedAt, now, 7))
  const doneLastWeek = done.filter(t => inWindow(t.completedAt, now, 14, 7))

  const points = (list: Task[]) => list.reduce((s, t) => s + t.points, 0)

  // A run that changed nothing saved nothing.
  const runs = state.workflows.flatMap(w => usefulRuns(w).map(r => ({ at: r, minutes: w.minutesPerRun })))
  const hours = (list: { minutes: number }[]) => list.reduce((s, r) => s + r.minutes, 0) / 60
  const runsThisWeek = runs.filter(r => inWindow(r.at, now, 7))
  const runsLastWeek = runs.filter(r => inWindow(r.at, now, 14, 7))

  const applied = state.insights.applied
  const appliedThisWeek = applied.filter(a => inWindow(a.at, now, 7))
  const appliedLastWeek = applied.filter(a => inWindow(a.at, now, 14, 7))

  return {
    tasksCompleted: {
      value: done.length,
      change: formatPercentChange(doneThisWeek.length, doneLastWeek.length),
      period: 'this week',
      spark: dailySeries(done.map(t => t.completedAt), now, 7, { cumulative: true }),
    },
    velocity: {
      value: points(doneThisWeek),
      change: formatPercentChange(points(doneThisWeek), points(doneLastWeek)),
      period: 'vs last week',
      spark: dailySeries(done.map(t => t.completedAt), now, 7, { cumulative: true }),
    },
    suggestionsApplied: {
      value: applied.length,
      change: formatPercentChange(appliedThisWeek.length, appliedLastWeek.length),
      period: 'this week',
      spark: dailySeries(applied.map(a => a.at), now, 7, { cumulative: true }),
    },
    hoursSaved: {
      value: hours(runs),
      thisWeek: hours(runsThisWeek),
      change: formatPercentChange(hours(runsThisWeek), hours(runsLastWeek)),
      period: 'this week',
      spark: dailySeries(runs.map(r => r.at), now, 7, { cumulative: true }),
    },
    activeWorkflows: state.workflows.filter(w => w.active).length,
  }
}

const emptySet = (workflow: Workflow) => new Set(workflow.emptyRuns ?? [])
function usefulRuns(workflow: Workflow): ISODate[] {
  const empty = emptySet(workflow)
  return workflow.runs.filter(r => !empty.has(r))
}

/**
 * What an automation wasted over the last week: runs that changed nothing,
 * and the API credits they burned, projected to a month at the observed rate.
 */
export function workflowWaste(workflow: Workflow, now: number) {
  const empty = emptySet(workflow)
  const week = workflow.runs.filter(r => inWindow(r, now, 7))
  const emptyWeek = week.filter(r => empty.has(r)).length
  if (week.length === 0) return { runsWeek: 0, emptyWeek: 0, emptyShare: 0, perMonth: 0 }
  // Rate over the days the workflow actually ran, so a new automation is not diluted over 7.
  const oldest = Math.min(...week.map(ts))
  const days = Math.min(7, Math.max(1, (now - oldest) / DAY))
  const perMonth = (emptyWeek / days) * 30 * (workflow.costPerRun ?? 0)
  return { runsWeek: week.length, emptyWeek, emptyShare: emptyWeek / week.length, perMonth }
}

/** Monthly credits wasted by the automations that are still switched on. */
export function totalWaste(state: Workspace, now: number): number {
  return state.workflows.filter(w => w.active).reduce((s, w) => s + workflowWaste(w, now).perMonth, 0)
}

export function workflowStats(workflow: Workflow, now: number) {
  const runsThisWeek = workflow.runs.filter(r => inWindow(r, now, 7)).length
  const runsLastDay = workflow.runs.filter(r => inWindow(r, now, 1)).length
  const waste = workflowWaste(workflow, now)
  return {
    runs: workflow.runs.length,
    runsThisWeek,
    runsLastDay,
    emptyWeek: waste.emptyWeek,
    wastePerMonth: workflow.active ? waste.perMonth : 0,
    hoursSaved: (usefulRuns(workflow).length * workflow.minutesPerRun) / 60,
  }
}

/** Plain-language summary of the week, derived from the same data as everything else. */
export function weeklySummary(state: Workspace, now: number) {
  const s = stats(state, now)
  const done = state.tasks.filter(t => t.status === 'done' && inWindow(t.completedAt, now, 7))
  const byProject: Record<string, number> = {}
  for (const t of done) byProject[t.projectId] = (byProject[t.projectId] ?? 0) + 1
  const topId = Object.entries(byProject).sort((a, b) => b[1] - a[1])[0]?.[0]
  const top = state.projects.find(p => p.id === topId)
  const runsThisWeek = state.workflows.reduce((n, w) => n + usefulRuns(w).filter(r => inWindow(r, now, 7)).length, 0)
  const doneLastWeek = state.tasks.filter(t => t.status === 'done' && inWindow(t.completedAt, now, 14) && !inWindow(t.completedAt, now, 7)).length
  return {
    doneThisWeek: done.length,
    doneLastWeek,
    topProject: top ? { ...top, count: byProject[top.id] ?? 0 } : null,
    runsThisWeek,
    hoursThisWeek: s.hoursSaved.thisWeek,
    applied: s.suggestionsApplied.value,
    activeWorkflows: s.activeWorkflows,
    from: new Date(now - 7 * DAY).toISOString(),
    to: new Date(now).toISOString(),
  }
}

export function recentEvents(state: Workspace, limit?: number, external: GithubData | null = null): WorkspaceEvent[] {
  const sorted = [...state.events, ...(external?.events ?? [])].sort((a, b) => ts(b.at) - ts(a.at))
  return limit ? sorted.slice(0, limit) : sorted
}

export function memberLoad(state: Workspace): Load[] {
  const open = openTasks(state)
  return state.members
    .map(m => ({ member: m, open: open.filter(t => t.assigneeId === m.id) }))
    .sort((a, b) => b.open.length - a.open.length)
}

/** What changed since the visitor arrived: by them or by autopilot. Shown where they act, in the brief. */
export function sessionTally(state: Workspace) {
  return {
    applied: state.insights.applied.length,
    tasksClosed: state.events.filter(e => e.session && e.type === 'task' && e.action === 'completed').length,
    days: Math.round((state.clock?.offsetMs ?? 0) / DAY),
  }
}
