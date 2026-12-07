import { HOUR, DAY } from '../lib/format'
import type { Board, Member, Project, Pull, Task, Workflow, Workspace, WorkspaceEvent } from '../types'
import { PULL_AUTHOR, PULL_REVIEWER, SAMPLE_BOARD } from './sample-board'

/**
 * Deterministic demo workspace. Tasks come from a board (the sample one, or the
 * demo Linear workspace); people, automations and calendars are sample data.
 * Board times are relative, so the data reads as recent on first load and ages
 * honestly afterwards. The problems planted on the board are listed in
 * sample-board.ts; the automations add two that answer the same trigger, one
 * of them mostly wasted.
 */
export const SEED_VERSION = 3

export function createSeed(now: number = Date.now(), board: Board = SAMPLE_BOARD): Workspace {
  const ago = (hours: number) => new Date(now - hours * HOUR).toISOString()
  const daysAgo = (d: number) => ago(d * 24)
  const inDays = (d: number) => new Date(now + d * DAY).toISOString()

  const members: Member[] = [
    { id: 'sarah', name: 'Sarah Kim', initials: 'SK', role: 'Product Lead', tone: 'accent', status: 'online' },
    { id: 'marcus', name: 'Marcus Reid', initials: 'MR', role: 'Design Lead', tone: 'neutral', status: 'online' },
    // planted: out at a conference from the day after tomorrow, before the quota work is due
    { id: 'priya', name: 'Priya Shetty', initials: 'PS', role: 'Engineering', tone: 'ok', status: 'online', away: [{ from: inDays(2.5), to: inDays(7.5), reason: 'conference' }] },
    { id: 'tom', name: 'Tom Liu', initials: 'TL', role: 'Marketing', tone: 'warn', status: 'away' },
    { id: 'ana', name: 'Ana Costa', initials: 'AC', role: 'Engineering', tone: 'danger', status: 'offline' },
  ]

  // Projects are as old as their oldest task, plus a little setup time.
  const projects: Project[] = board.projects.map(p => {
    const oldest = Math.max(0, ...board.tasks.filter(t => t.projectId === p.id).map(t => t.ageDays))
    return { ...p, createdAt: daysAgo(oldest + 3) }
  })

  const tasks: Task[] = board.tasks.map((t, i) => ({
    id: t.ref ?? `t${i + 1}`,
    ...(t.ref ? { ref: t.ref } : {}),
    ...(t.url ? { url: t.url } : {}),
    projectId: t.projectId,
    title: t.title,
    assigneeId: t.assigneeId,
    status: t.status,
    points: t.points,
    tags: t.tags,
    dueAt: t.dueInDays == null ? null : inDays(t.dueInDays),
    updatedAt: daysAgo(t.ageDays),
    completedAt: t.status === 'done' ? daysAgo(t.ageDays) : null,
    createdAt: daysAgo(t.ageDays + 2),
    flagged: false,
    ...(t.blockedBy ? { blockedBy: t.blockedBy } : {}),
  }))

  // A merged or closed pull request has nothing left to wait for, so it counts as approved.
  const pulls: Pull[] = board.pulls.map(p => ({
    id: p.id,
    number: p.number,
    repo: p.repo,
    title: p.title,
    authorId: PULL_AUTHOR,
    reviewerId: PULL_REVIEWER,
    openedAt: daysAgo(p.openedDaysAgo),
    approved: p.done,
    ...(p.url ? { url: p.url } : {}),
  }))

  const runsEvery = (hoursApart: number, count: number, startHoursAgo: number) =>
    Array.from({ length: count }, (_, i) => ago(startHoursAgo + i * hoursApart))

  const workflows: Workflow[] = [
    {
      id: 'sprint-summary',
      name: 'Sprint Summary',
      desc: 'Auto-generate sprint summaries and send to Slack every Friday at 5pm.',
      steps: [
        { label: 'Schedule', tone: 'neutral' },
        { label: 'Generate summary', tone: 'accent' },
        { label: 'Post to #dev-team', tone: 'ok' },
      ],
      trigger: 'schedule:friday-17',
      active: true,
      minutesPerRun: 25,
      costPerRun: 0.08,
      runs: runsEvery(24 * 7, 12, 30),
      emptyRuns: [],
    },
    {
      id: 'task-triage',
      name: 'Task Triage',
      desc: 'When a high-priority issue is created in Linear, assign it and notify the team lead.',
      steps: [
        { label: 'Issue created', tone: 'warn' },
        { label: 'AI classify', tone: 'neutral' },
        { label: 'Assign + notify', tone: 'accent' },
      ],
      trigger: 'linear:issue.created:high',
      active: true,
      minutesPerRun: 6,
      costPerRun: 0.12,
      runs: [...runsEvery(6, 4, 1), ...runsEvery(18, 40, 30)],
      emptyRuns: [],
    },
    {
      // planted: duplicate of Task Triage, created three days ago. Task Triage
      // assigns first, so most of these runs find nothing left to do.
      id: 'escalation-alerts',
      name: 'Escalation Alerts',
      desc: 'When a high-priority issue lands in Linear, enrich it with AI and ping the team lead.',
      steps: [
        { label: 'Issue created', tone: 'warn' },
        { label: 'AI enrich', tone: 'neutral' },
        { label: 'Ping lead', tone: 'accent' },
      ],
      trigger: 'linear:issue.created:high',
      active: true,
      minutesPerRun: 4,
      costPerRun: 0.35,
      runs: runsEvery(6, 12, 1.2),
      emptyRuns: runsEvery(6, 12, 1.2).filter((_, i) => i % 6 !== 0),
    },
    {
      id: 'meeting-prep',
      name: 'Meeting Prep',
      desc: 'Before every meeting, compile relevant docs, action items, and attendee context.',
      steps: [
        { label: 'Calendar event', tone: 'danger' },
        { label: 'Gather context', tone: 'neutral' },
        { label: 'Create brief', tone: 'accent' },
      ],
      trigger: 'calendar:event.upcoming',
      active: false,
      minutesPerRun: 15,
      costPerRun: 0.1,
      runs: runsEvery(30, 7, 24 * 9),
      emptyRuns: [],
    },
  ]

  // The week before a ship. Specific on purpose: a quoted comment, a merged PR number, one human mistake.
  const events: WorkspaceEvent[] = [
    { id: 'e-pr', at: ago(0.3), actorId: 'priya', type: 'code', action: 'merged', target: '#412 fix/redirect-map into main' },
    { id: 'e-comment', at: ago(0.4), actorId: 'marcus', type: 'comment', action: 'commented on Design review:', target: '"can\u2019t get to this until the icon set is out, sorry"' },
    { id: 'e-ai-flag', at: ago(0.6), actorId: 'nova', type: 'ai', action: 'flagged', target: 'Icon set v2 as blocking the design review' },
    { id: 'e-tom', at: ago(1.5), actorId: 'tom', type: 'task', action: 'moved back to todo', target: 'Rate limiting docs, scope changed' },
    { id: 'e-wf', at: ago(70), actorId: 'tom', type: 'workflow', action: 'created workflow', target: 'Escalation Alerts' },
    { id: 'e-sprint', at: ago(3), actorId: 'sarah', type: 'project', action: 'set ship date', target: 'Confluence → Notion · tomorrow 9am' },
    { id: 'e-ship', at: ago(5), actorId: 'ana', type: 'code', action: 'deployed', target: 'rate limit middleware to staging' },
  ]

  for (const t of tasks) {
    if (t.status === 'done' && t.completedAt) {
      events.push({ id: `e-${t.id}`, at: t.completedAt, actorId: t.assigneeId, type: 'task', action: 'completed', target: t.title })
    }
  }

  return {
    seededAt: new Date(now).toISOString(),
    members,
    projects,
    tasks,
    workflows,
    pulls,
    events,
    insights: { dismissed: {}, applied: [] },
    clock: { offsetMs: 0 },
    ...(board.source === 'sample' ? {} : { board }),
  }
}
