/** ISO 8601 timestamp, e.g. "2026-12-05T08:00:00.000Z". */
export type ISODate = string

// ── Workspace ────────────────────────────────────────────────────────────────

export interface Away {
  from: ISODate
  to: ISODate
  reason?: string
}

export interface Member {
  id: string
  name: string
  initials: string
  role: string
  tone: string
  status: 'online' | 'away' | 'offline'
  away?: Away[]
}

export interface Project {
  id: string
  name: string
  tone: string
  createdAt: ISODate
}

export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done'

export interface Task {
  id: string
  projectId: string
  title: string
  assigneeId: string
  status: TaskStatus
  points: number
  tags: string[]
  dueAt: ISODate | null
  updatedAt: ISODate
  completedAt: ISODate | null
  createdAt: ISODate
  flagged: boolean
  batchedAt?: ISODate
  /** Id of a sample pull request this task cannot ship without. */
  blockedBy?: string
  /** Set on review tasks: approving finishes the pull request with this id. */
  reviewOf?: string
}

export interface WorkflowStep {
  label: string
  tone: string
}

export interface Workflow {
  id: string
  name: string
  desc: string
  steps: WorkflowStep[]
  /** Automations on the same trigger react to the same event. */
  trigger?: string
  active: boolean
  minutesPerRun: number
  /** API credits per run, in dollars. */
  costPerRun?: number
  runs: ISODate[]
  /** The subset of `runs` that changed nothing. */
  emptyRuns?: ISODate[]
}

/** A pull request in the team's own (sample) repo. Live GitHub data is `GithubPull`. */
export interface Pull {
  id: string
  number: number
  repo: string
  title: string
  authorId: string
  reviewerId: string
  openedAt: ISODate
  approved: boolean
  reviewTaskId?: string
}

export interface WorkspaceEvent {
  id: string
  at: ISODate
  actorId: string
  type: string
  action: string
  target: string
  url?: string
  count?: number
  /** Created during this visit rather than seeded. */
  session?: boolean
}

export interface AppliedInsight {
  id: string
  rule: RuleId
  at: ISODate
}

export interface Workspace {
  seededAt: ISODate
  members: Member[]
  projects: Project[]
  tasks: Task[]
  workflows: Workflow[]
  pulls: Pull[]
  events: WorkspaceEvent[]
  insights: { dismissed: Record<string, ISODate>; applied: AppliedInsight[] }
  clock: { offsetMs: number }
  /** True once the visitor has acted; an untouched workspace replays fresh. */
  touched?: boolean
}

// ── Live GitHub ──────────────────────────────────────────────────────────────

export interface GithubPull {
  id: string
  repo: string
  number: number
  title: string
  openedAt: ISODate
  url: string | undefined
  draft: boolean
  bot: boolean
}

export interface GithubRepo {
  name: string
  pushedAt: ISODate
  url: string | undefined
  language: string | null
}

export interface GithubData {
  user: string
  fetchedAt: number
  events: WorkspaceEvent[]
  pulls: GithubPull[]
  repos: GithubRepo[]
}

// ── Insights ─────────────────────────────────────────────────────────────────

export type RuleId =
  | 'stalled-review'
  | 'overload'
  | 'batchable'
  | 'deadline-risk'
  | 'hidden-dependency'
  | 'duplicate-workflow'
  | 'noisy-workflow'
  | 'waiting-pr'

export type InsightAction =
  | { kind: 'reassign'; label: string; payload: { taskId: string; toId: string } }
  | { kind: 'rebalance'; label: string; payload: { fromId: string; moves: { taskId: string; toId: string }[] } }
  | { kind: 'batch'; label: string; payload: { tag: string; taskIds: string[] } }
  | { kind: 'flag'; label: string; payload: { taskId: string } | { taskIds: string[] } }
  | { kind: 'open-link'; label: string; payload: { url: string | undefined; target: string } }
  | { kind: 'pause-workflow'; label: string; payload: { workflowId: string; reason?: 'duplicate' } }
  | { kind: 'request-review'; label: string; payload: { pullId: string; taskId: string; dueAt: ISODate } }

export interface Insight {
  rule: RuleId
  key: string
  id: string
  category: string
  tone: 'muted' | 'warn' | 'accent'
  title: string
  description: string
  evidence: string[]
  /** Whole percent. */
  confidence: number
  action: InsightAction | null
}

/** What a rule returns before deriveInsights stamps the id and rounds confidence. */
export type RawInsight = Omit<Insight, 'id'>

// ── Reducer ──────────────────────────────────────────────────────────────────

export type Action = (
  | { type: 'reset' }
  | { type: 'clock/advance'; ms: number }
  | { type: 'clock/reset' }
  | { type: 'workflow/toggle'; id: string }
  | { type: 'task/complete'; id: string }
  | { type: 'insight/dismiss'; key: string }
  | { type: 'insight/apply'; insight: Insight }
) & { auto?: boolean }
