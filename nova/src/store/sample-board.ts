import type { Board, BoardTask, TaskStatus } from '../types'

/**
 * The demo board: four projects, 31 tasks, one pull request. Nova seeds from
 * it when Linear is not reachable, and `scripts/seed-linear.ts` writes this
 * same board into the demo Linear workspace, so both sources plant the same
 * problems:
 *
 * - a design review stalled for 4 days on an overloaded reviewer
 * - three writing tasks ready to batch
 * - a migration task due tomorrow
 * - a task that looks on track but waits on a pull request whose only
 *   reviewer is about to be out
 *
 * No runtime imports: the seed script runs this file with plain Node.
 */

/** [project, title, assignee, status, points, tags, dueInDays, ageDays] */
type Row = [string, string, string, TaskStatus, number, string[], number | null, number]

const rows: Row[] = [
  // Aurora Rebrand: 78% done, one stalled review on Marcus
  ['aurora', 'Audit current brand usage', 'marcus', 'done', 3, ['design'], null, 12],
  ['aurora', 'Define new color system', 'marcus', 'done', 5, ['design'], null, 10],
  ['aurora', 'Typography exploration', 'marcus', 'done', 3, ['design'], null, 9],
  ['aurora', 'Logo refinement round 2', 'marcus', 'done', 5, ['design'], null, 6],
  ['aurora', 'Marketing site hero concepts', 'marcus', 'done', 5, ['design'], null, 5],
  ['aurora', 'Pricing page copy audit', 'sarah', 'done', 2, ['writing'], null, 0.05],
  ['aurora', 'Component library tokens', 'priya', 'done', 8, ['code'], null, 3],
  ['aurora', 'Design review: dashboard screens', 'marcus', 'review', 3, ['design'], 3, 4],
  ['aurora', 'Email template refresh', 'marcus', 'in-progress', 3, ['design'], 5, 1],
  // Confluence → Notion: 52%, migration due tomorrow
  ['notion', 'Inventory Confluence spaces', 'tom', 'done', 2, ['ops'], null, 15],
  ['notion', 'Map page hierarchy', 'tom', 'done', 3, ['ops'], null, 4],
  ['notion', 'Export engineering wiki', 'priya', 'done', 5, ['ops', 'code'], null, 6],
  ['notion', 'Migrate engineering wiki', 'priya', 'in-progress', 8, ['ops', 'code'], 0.7, 0.5],
  ['notion', 'Migrate design docs', 'marcus', 'todo', 5, ['ops'], 6, 2],
  ['notion', 'Redirect old links', 'ana', 'todo', 3, ['code'], 8, 3],
  // API Rate Limiting: 34%
  ['ratelimit', 'Spike: token bucket vs sliding window', 'ana', 'done', 3, ['code'], null, 5],
  ['ratelimit', 'Rate limit middleware', 'ana', 'done', 8, ['code'], null, 0.2],
  ['ratelimit', 'Per-tenant quota config', 'ana', 'in-progress', 5, ['code'], 4, 0.2],
  ['ratelimit', 'Dashboard: usage graphs', 'priya', 'todo', 5, ['code'], 9, 4],
  ['ratelimit', 'Alerting on 429 spikes', 'priya', 'todo', 3, ['code', 'ops'], 10, 4],
  ['ratelimit', 'Rate limiting docs', 'tom', 'todo', 2, ['writing'], 12, 4],
  // Q1 Investor Deck: done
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

/** The task that waits on the board's pull request. */
export const BLOCKED_TASK = 'Per-tenant quota config'

const tasks: BoardTask[] = rows.map(([projectId, title, assigneeId, status, points, tags, dueInDays, ageDays]) => ({
  projectId, title, assigneeId, status, points, tags, dueInDays, ageDays,
  ...(title === BLOCKED_TASK ? { blockedBy: 'pr-418' } : {}),
}))

export const SAMPLE_BOARD: Board = {
  source: 'sample',
  projects: [
    { id: 'aurora', name: 'Aurora Rebrand', tone: 'accent' },
    { id: 'notion', name: 'Confluence → Notion', tone: 'warn' },
    { id: 'ratelimit', name: 'API Rate Limiting', tone: 'ok' },
    { id: 'deck', name: 'Q1 Investor Deck', tone: 'accent' },
  ],
  tasks,
  pulls: [{ id: 'pr-418', number: 418, repo: 'api', title: 'per-tenant quota store', openedDaysAgo: 1, done: false }],
}

/** People are sample data on every board; Linear says who owns what through an "Owner" label group. */
export const OWNERS = ['sarah', 'marcus', 'priya', 'tom', 'ana'] as const
/** Who wrote and who reviews the board's pull request. Their calendars are sample data too. */
export const PULL_AUTHOR = 'ana'
export const PULL_REVIEWER = 'priya'
