import { HOUR, DAY } from '../lib/format'
import type { Member, Project, Pull, Task, TaskStatus, Workflow, Workspace, WorkspaceEvent } from '../types'

/** [project, title, assignee, status, points, tags, dueInDays, completedDaysAgo | updatedDaysAgo] */
type Row = [string, string, string, TaskStatus, number, string[], number | null, number]

/**
 * Deterministic demo workspace. Timestamps are relative to `now` so the data
 * reads as recent on first load and ages honestly afterwards.
 *
 * Two problems are planted on purpose so the insight rules have something to
 * find immediately: a design review stalled for 4 days on an overloaded
 * reviewer, three batchable writing tasks, a migration task due tomorrow, and
 * two automations that answer the same trigger (one of them mostly wasted),
 * and a task that looks on track but waits on a pull request whose only
 * reviewer is about to be out.
 */
export const SEED_VERSION = 3

export function createSeed(now: number = Date.now()): Workspace {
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

  const projects: Project[] = [
    { id: 'aurora', name: 'Aurora Rebrand', tone: 'accent', createdAt: daysAgo(30) },
    { id: 'notion', name: 'Confluence → Notion', tone: 'warn', createdAt: daysAgo(21) },
    { id: 'ratelimit', name: 'API Rate Limiting', tone: 'ok', createdAt: daysAgo(14) },
    { id: 'deck', name: 'Q1 Investor Deck', tone: 'accent', createdAt: daysAgo(40) },
  ]

  // [project, title, assignee, status, points, tags, dueInDays, completedDaysAgo | updatedDaysAgo]
  const rows: Row[] = [
    // Aurora Rebrand — 78% done, one stalled review on Marcus
    ['aurora', 'Audit current brand usage', 'marcus', 'done', 3, ['design'], null, 12],
    ['aurora', 'Define new color system', 'marcus', 'done', 5, ['design'], null, 10],
    ['aurora', 'Typography exploration', 'marcus', 'done', 3, ['design'], null, 9],
    ['aurora', 'Logo refinement round 2', 'marcus', 'done', 5, ['design'], null, 6],
    ['aurora', 'Marketing site hero concepts', 'marcus', 'done', 5, ['design'], null, 5],
    ['aurora', 'Pricing page copy audit', 'sarah', 'done', 2, ['writing'], null, 0.05],
    ['aurora', 'Component library tokens', 'priya', 'done', 8, ['code'], null, 3],
    ['aurora', 'Design review: dashboard screens', 'marcus', 'review', 3, ['design'], 3, 4],
    ['aurora', 'Email template refresh', 'marcus', 'in-progress', 3, ['design'], 5, 1],
    // Confluence → Notion — 52%, migration due tomorrow
    ['notion', 'Inventory Confluence spaces', 'tom', 'done', 2, ['ops'], null, 15],
    ['notion', 'Map page hierarchy', 'tom', 'done', 3, ['ops'], null, 4],
    ['notion', 'Export engineering wiki', 'priya', 'done', 5, ['ops', 'code'], null, 6],
    ['notion', 'Migrate engineering wiki', 'priya', 'in-progress', 8, ['ops', 'code'], 0.7, 0.5],
    ['notion', 'Migrate design docs', 'marcus', 'todo', 5, ['ops'], 6, 2],
    ['notion', 'Redirect old links', 'ana', 'todo', 3, ['code'], 8, 3],
    // API Rate Limiting — 34%
    ['ratelimit', 'Spike: token bucket vs sliding window', 'ana', 'done', 3, ['code'], null, 5],
    ['ratelimit', 'Rate limit middleware', 'ana', 'done', 8, ['code'], null, 0.2],
    ['ratelimit', 'Per-tenant quota config', 'ana', 'in-progress', 5, ['code'], 4, 0.2],
    ['ratelimit', 'Dashboard: usage graphs', 'priya', 'todo', 5, ['code'], 9, 4],
    ['ratelimit', 'Alerting on 429 spikes', 'priya', 'todo', 3, ['code', 'ops'], 10, 4],
    ['ratelimit', 'Rate limiting docs', 'tom', 'todo', 2, ['writing'], 12, 4],
    // Q1 Investor Deck — done
    ['deck', 'Narrative outline', 'sarah', 'done', 3, ['writing'], null, 20],
    ['deck', 'Metrics appendix', 'sarah', 'done', 5, ['writing'], null, 17],
    ['deck', 'Design pass', 'marcus', 'done', 5, ['design'], null, 15],
    ['deck', 'Board feedback round', 'sarah', 'done', 2, ['writing'], null, 13],
    // Writing tasks ready to batch (planted)
    ['aurora', 'Q2 brief', 'sarah', 'todo', 3, ['writing'], 4, 1],
    ['aurora', 'Release notes 2.4', 'sarah', 'todo', 2, ['writing'], 3, 1],
    ['notion', 'Team update: migration status', 'sarah', 'todo', 1, ['writing'], 2.5, 1],
    // Extra Marcus load (planted overload)
    ['aurora', 'Icon set v2', 'marcus', 'todo', 5, ['design'], 7, 2],
    ['aurora', 'Illustration style guide', 'marcus', 'todo', 3, ['design'], 9, 2],
    ['notion', 'Notion template designs', 'marcus', 'todo', 3, ['design'], 11, 3],
  ]

  const tasks: Task[] = rows.map(([projectId, title, assigneeId, status, points, tags, dueInDays, age], i) => ({
    id: `t${i + 1}`,
    projectId,
    title,
    assigneeId,
    status,
    points,
    tags,
    dueAt: dueInDays == null ? null : inDays(dueInDays),
    updatedAt: daysAgo(age),
    completedAt: status === 'done' ? daysAgo(age) : null,
    createdAt: daysAgo(age + 2),
    flagged: false,
  }))

  // Sample pull requests in the team's own (fictional) repo, so the workspace can
  // reason about code and calendar together. Live GitHub data is separate.
  const pulls: Pull[] = [
    { id: 'pr-418', number: 418, repo: 'api', title: 'per-tenant quota store', authorId: 'ana', reviewerId: 'priya', openedAt: daysAgo(1), approved: false },
  ]
  // planted: the quota config looks fine on the board, but cannot ship until #418 is approved
  const quota = tasks.find(t => t.title === 'Per-tenant quota config')
  if (quota) quota.blockedBy = 'pr-418'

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
    { id: 'e-tom', at: ago(1.5), actorId: 'tom', type: 'task', action: 'moved back to todo', target: 'Rate limiting docs — scope changed' },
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
  }
}
