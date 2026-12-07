/**
 * Writes Nova's demo board into the demo Linear workspace, so the live site
 * reads the same planted problems from real Linear data.
 *
 *   node scripts/seed-linear.ts
 *
 * Needs LINEAR_SEED_KEY (personal key with Write, Nova demo team) in
 * .env.local. Safe to re-run: it archives the team's issues and deletes the
 * board's projects first. Times are written relative to now, the way the
 * client replays them.
 */
import { readFileSync } from 'node:fs'
import { BLOCKED_TASK, OWNERS, SAMPLE_BOARD } from '../src/store/sample-board.ts'

const TEAM = 'NOV'
const PULL_URL = 'https://github.com/evelynrodriguezc/nova-demo-api/pull/1'
const PULL_TITLE = 'nova-demo-api #1: per-tenant quota store'
const HOUR = 3_600_000
const DAY = 24 * HOUR
const TAG_COLORS: Record<string, string> = { design: '#BE185D', code: '#4EA7FC', writing: '#F2C94C', ops: '#26B5CE' }
const PROJECT_COLORS = ['#BE185D', '#F2994A', '#4CB782', '#831843']
const STATE_NAMES = { todo: 'Todo', 'in-progress': 'In Progress', review: 'In Review', done: 'Done' } as const

function readKey(): string {
  const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  const key = /^LINEAR_SEED_KEY=(\S+)$/m.exec(env)?.[1]
  if (!key) throw new Error('LINEAR_SEED_KEY missing from .env.local')
  return key
}
const KEY = readKey()

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers: { Authorization: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] }
  if (json.errors?.length || !json.data) throw new Error(json.errors?.map(e => e.message).join('; ') ?? `HTTP ${res.status}`)
  return json.data
}

const capital = (s: string) => s[0]?.toUpperCase() + s.slice(1)

/** The calendar day whose 17:00 UTC is closest to `at`, which is how the client reads due dates. */
const dueDay = (at: number) => new Date(at - 5 * HOUR).toISOString().slice(0, 10)

interface Team {
  id: string
  states: { nodes: { id: string; name: string }[] }
  labels: { nodes: { id: string; name: string; parent: { id: string } | null }[] }
  projects: { nodes: { id: string; name: string }[] }
  issues: { nodes: { id: string }[] }
}

async function main(): Promise<void> {
  const { team } = await gql<{ team: Team }>(`query($t: String!) { team(id: $t) {
    id
    states { nodes { id name } }
    labels(first: 100) { nodes { id name parent { id } } }
    projects(first: 50) { nodes { id name } }
    issues(first: 250) { nodes { id } }
  } }`, { t: TEAM })

  // 1. Clean slate: archive every issue, delete the board's projects.
  for (const i of team.issues.nodes) await gql(`mutation($id: String!) { issueArchive(id: $id) { success } }`, { id: i.id })
  const names = new Set(SAMPLE_BOARD.projects.map(p => p.name))
  for (const p of team.projects.nodes.filter(p => names.has(p.name))) await gql(`mutation($id: String!) { projectDelete(id: $id) { success } }`, { id: p.id })
  console.log(`archived ${team.issues.nodes.length} issues`)

  // 2. Story points on a Fibonacci scale (the board uses 1, 2, 3, 5, 8).
  await gql(`mutation($id: String!) { teamUpdate(id: $id, input: { issueEstimationType: "fibonacci" }) { success } }`, { id: team.id })

  // 3. Labels: one per tag, and an "Owner" group naming the sample teammate.
  const labelId = async (name: string, extra: Record<string, unknown> = {}): Promise<string> => {
    const parentId = extra.parentId ?? null
    const found = team.labels.nodes.find(l => l.name.toLowerCase() === name.toLowerCase() && (l.parent?.id ?? null) === parentId)
    if (found) return found.id
    const { issueLabelCreate } = await gql<{ issueLabelCreate: { issueLabel: { id: string } } }>(
      `mutation($input: IssueLabelCreateInput!) { issueLabelCreate(input: $input) { issueLabel { id } } }`,
      { input: { name, teamId: team.id, ...extra } },
    )
    return issueLabelCreate.issueLabel.id
  }
  const tags = new Map<string, string>()
  for (const tag of new Set(SAMPLE_BOARD.tasks.flatMap(t => t.tags))) tags.set(tag, await labelId(tag, { color: TAG_COLORS[tag] }))
  const ownerGroup = await labelId('Owner', { isGroup: true, color: '#6B6F76' })
  const owners = new Map<string, string>()
  for (const o of OWNERS) owners.set(o, await labelId(capital(o), { parentId: ownerGroup }))

  // 4. Projects, in board order: the client sorts by Linear's sortOrder.
  const projects = new Map<string, string>()
  for (const [i, p] of SAMPLE_BOARD.projects.entries()) {
    const { projectCreate } = await gql<{ projectCreate: { project: { id: string } } }>(
      `mutation($input: ProjectCreateInput!) { projectCreate(input: $input) { project { id } } }`,
      { input: { name: p.name, teamIds: [team.id], color: PROJECT_COLORS[i % PROJECT_COLORS.length], sortOrder: i } },
    )
    projects.set(p.id, projectCreate.project.id)
  }

  // 5. Issues, oldest first, timed so the client's replay lands on the board's numbers.
  const state = (s: keyof typeof STATE_NAMES) => {
    const found = team.states.nodes.find(n => n.name === STATE_NAMES[s])
    if (!found) throw new Error(`no "${STATE_NAMES[s]}" state on ${TEAM}`)
    return found.id
  }
  const now = Date.now()
  const anchor = now - Math.min(...SAMPLE_BOARD.tasks.map(t => t.ageDays)) * DAY
  const ordered = [...SAMPLE_BOARD.tasks].sort((a, b) => b.ageDays - a.ageDays)
  let blockedIssue: string | null = null
  for (const t of ordered) {
    const at = now - t.ageDays * DAY
    const done = t.status === 'done'
    const input = {
      teamId: team.id,
      title: t.title,
      stateId: state(t.status),
      projectId: projects.get(t.projectId),
      estimate: t.points,
      labelIds: [...t.tags.map(tag => tags.get(tag)), owners.get(t.assigneeId)].filter(Boolean),
      createdAt: new Date(done ? at - 2 * DAY : at).toISOString(),
      ...(done ? { completedAt: new Date(at).toISOString() } : {}),
      ...(t.dueInDays == null ? {} : { dueDate: dueDay(anchor + t.dueInDays * DAY) }),
    }
    const { issueCreate } = await gql<{ issueCreate: { issue: { id: string; identifier: string } } }>(
      `mutation($input: IssueCreateInput!) { issueCreate(input: $input) { issue { id identifier } } }`,
      { input },
    )
    if (t.title === BLOCKED_TASK) blockedIssue = issueCreate.issue.id
    console.log(`${issueCreate.issue.identifier}  ${t.title}`)
  }

  // 6. The real pull request the quota task waits on.
  if (!blockedIssue) throw new Error(`"${BLOCKED_TASK}" was not created`)
  await gql(`mutation($input: AttachmentCreateInput!) { attachmentCreate(input: $input) { success } }`, {
    input: { issueId: blockedIssue, url: PULL_URL, title: PULL_TITLE, subtitle: 'Open, waiting on review' },
  })
  console.log(`linked ${PULL_URL}`)
}

await main()
