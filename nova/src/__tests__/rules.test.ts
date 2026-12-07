import { describe, it, expect, vi } from 'vitest'
import { createSeed } from '../store/seed'
import { deriveInsights, RULES, SOURCES } from '../insights/rules'
import { reducer } from '../store/reducer'
import { DAY } from '../lib/format'
import { totalWaste } from '../store/selectors'
import type { Workspace } from '../types'
import { actionOf, githubWith, must } from './helpers'

const NOW = Date.parse('2026-12-04T16:40:00Z')

describe('rules on the seed', () => {
  const state = createSeed(NOW)
  const insights = deriveInsights(state, NOW)

  it('fires exactly the six planted signals', () => {
    expect(insights.map(i => i.rule).sort()).toEqual(
      ['batchable', 'deadline-risk', 'duplicate-workflow', 'hidden-dependency', 'overload', 'stalled-review'],
    )
  })

  it('every signal explains itself, with a confidence in range and an applicable action', () => {
    for (const i of insights) {
      expect(i.description.length).toBeGreaterThan(0)
      expect(i.confidence).toBeGreaterThanOrEqual(50)
      expect(i.confidence).toBeLessThanOrEqual(96)
      expect(i.action).toBeTruthy()
    }
  })

  it('leads with the signal that crosses the most tools, then sorts by confidence', () => {
    expect(insights[0]?.rule).toBe('hidden-dependency')
    const rest = insights.filter(i => SOURCES[i.rule].length === 1).map(i => i.confidence)
    expect(rest).toEqual([...rest].sort((a, b) => b - a))
  })

  it('applying every signal clears the brief', () => {
    let s = state
    for (const i of insights) s = reducer(s, { type: 'insight/apply', insight: i })
    expect(deriveInsights(s, NOW)).toHaveLength(0)
    expect(s.insights.applied).toHaveLength(insights.length)
  })

  it('dismissed signals stay quiet for seven days, then return', () => {
    // A stalled review only gets worse with time, so it is still there to come back.
    const first = must(insights.find(i => i.rule === 'stalled-review'))
    // The reducer stamps the dismissal with the real clock; pin it to the test's NOW.
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    const s = reducer(state, { type: 'insight/dismiss', key: first.key })
    vi.useRealTimers()
    expect(deriveInsights(s, NOW).find(i => i.key === first.key)).toBeUndefined()
    expect(deriveInsights(s, NOW + 8 * DAY).find(i => i.key === first.key)).toBeDefined()
  })
})

describe('time changes what fires', () => {
  const state = createSeed(NOW)

  it('a stalled review gets more confident as days pass', () => {
    const today = must(deriveInsights(state, NOW).find(i => i.rule === 'stalled-review'))
    const later = must(deriveInsights(state, NOW + 3 * DAY).find(i => i.rule === 'stalled-review'))
    expect(later.confidence).toBeGreaterThan(today.confidence)
  })

  it('a noisy automation goes quiet once its runs are older than a day', () => {
    const hourly = Array.from({ length: 8 }, (_, i) => new Date(NOW - (i + 0.5) * 3_600_000).toISOString())
    const noisy: Workspace = {
      ...state,
      workflows: state.workflows.map(w => (w.id === 'task-triage' ? { ...w, runs: [...hourly, ...w.runs], emptyRuns: hourly.slice(0, 5) } : w)),
    }
    const card = must(deriveInsights(noisy, NOW).find(i => i.rule === 'noisy-workflow'))
    expect(card.description).toContain('5 of them changed nothing')
    expect(deriveInsights(noisy, NOW + 2 * DAY).some(i => i.rule === 'noisy-workflow')).toBe(false)
  })

  it('a duplicate automation goes quiet once it has not run for a week', () => {
    expect(deriveInsights(state, NOW + 8 * DAY).some(i => i.rule === 'duplicate-workflow')).toBe(false)
  })

  it('a due task becomes overdue', () => {
    expect(must(deriveInsights(state, NOW).find(i => i.key === 'deadline-risk:t13')).title).toMatch(/due in/)
    const later = must(deriveInsights(state, NOW + 3 * DAY).find(i => i.key === 'deadline-risk:project:notion'))
    expect(later.title).toBe('2 tasks on Confluence → Notion are overdue')
  })

  it('several deadlines on one project become one card, and flagging it flags them all', () => {
    const later = NOW + 3 * DAY
    const cards = deriveInsights(state, later).filter(i => i.rule === 'deadline-risk')
    const keys = cards.map(i => i.key)
    expect(new Set(keys).size).toBe(keys.length)
    const grouped = must(cards.find(i => i.key.startsWith('deadline-risk:project:')))
    const { payload } = actionOf(grouped, 'flag')
    const taskIds = 'taskIds' in payload ? payload.taskIds : []
    expect(taskIds.length).toBeGreaterThan(1)
    const s = reducer(state, { type: 'insight/apply', insight: grouped })
    for (const id of taskIds) expect(must(s.tasks.find(t => t.id === id)).flagged).toBe(true)
    // Each project appears at most once among deadline cards.
    const projects = cards.map(i => i.key.startsWith('deadline-risk:project:') ? i.key.split(':')[2] : must(state.tasks.find(t => i.key.endsWith(`:${t.id}`))).projectId)
    expect(new Set(projects).size).toBe(projects.length)
  })

  it('every confidence is a whole percent, including live GitHub signals', () => {
    const external = githubWith([{ openedAt: new Date(NOW - 7 * DAY).toISOString() }])
    for (const t of [NOW, NOW + DAY, NOW + 3 * DAY]) {
      for (const i of deriveInsights(state, t, external)) expect(Number.isInteger(i.confidence), `${i.key} ${i.confidence}`).toBe(true)
    }
  })
})

describe('duplicate automations', () => {
  const state = createSeed(NOW)
  const card = must(deriveInsights(state, NOW).find(i => i.rule === 'duplicate-workflow'))

  it('names the wasted one as the duplicate and prices it', () => {
    expect(card.title).toBe('Escalation Alerts duplicates Task Triage')
    expect(card.description).toContain('10 of 12')
    expect(card.description).toContain('$38 a month')
    expect(actionOf(card, 'pause-workflow').payload).toEqual({ workflowId: 'escalation-alerts', reason: 'duplicate' })
  })

  it('pausing the duplicate stops the waste and says why in the feed', () => {
    const s = reducer(state, { type: 'insight/apply', insight: card })
    expect(must(s.workflows.find(w => w.id === 'escalation-alerts')).active).toBe(false)
    expect(s.events[0]?.action).toBe('paused duplicate workflow')
    expect(totalWaste(s, NOW)).toBe(0)
    expect(deriveInsights(s, NOW).some(i => i.rule === 'noisy-workflow')).toBe(false)
  })

  it('does not fire when the two automations listen to different triggers', () => {
    const s = { ...state, workflows: state.workflows.map(w => (w.id === 'escalation-alerts' ? { ...w, trigger: 'linear:issue.created:low' } : w)) }
    expect(deriveInsights(s, NOW).some(i => i.rule === 'duplicate-workflow')).toBe(false)
  })
})

describe('hidden dependencies', () => {
  const state = createSeed(NOW)
  const card = must(deriveInsights(state, NOW).find(i => i.rule === 'hidden-dependency'))
  const awayFrom = must(state.members.find(m => m.id === 'priya')?.away?.[0]).from

  it('fires on a task the board calls healthy, naming the PR and the absence', () => {
    expect(card.title).toBe('Per-tenant quota config looks on track, but waits on #418')
    expect(card.description).toMatch(/^It has no approval yet, and Priya, its only reviewer, is out /)
    expect(card.action?.label).toBe('Ask Priya to review')
    expect(card.action).toMatchObject({ kind: 'request-review', payload: { pullId: 'pr-418', dueAt: awayFrom } })
  })

  it('asking for the review creates a real task, and finishing it approves the PR', () => {
    let s = reducer(state, { type: 'insight/apply', insight: card })
    const review = must(s.tasks.find(t => t.reviewOf === 'pr-418'))
    expect(review).toMatchObject({ assigneeId: 'priya', dueAt: awayFrom, status: 'todo' })
    expect(s.events[0]?.action).toBe('asked for review')
    s = reducer(s, { type: 'task/complete', id: review.id })
    expect(must(s.pulls.find(p => p.id === 'pr-418')).approved).toBe(true)
    // Dismissal expired, PR approved: the signal stays gone for good.
    expect(deriveInsights(s, NOW + 8 * DAY).some(i => i.rule === 'hidden-dependency')).toBe(false)
  })

  it('stays quiet when the reviewer is around until after the due date', () => {
    const s = { ...state, members: state.members.map(m => (m.id === 'priya' ? { ...m, away: [] } : m)) }
    expect(deriveInsights(s, NOW).some(i => i.rule === 'hidden-dependency')).toBe(false)
  })

  it('once the reviewer has left, the only honest action is to flag the risk', () => {
    const due = new Date(NOW + 7 * DAY).toISOString()
    const s = { ...state, tasks: state.tasks.map(t => (t.blockedBy ? { ...t, dueAt: due } : t)) }
    const later = deriveInsights(s, NOW + 3 * DAY).find(i => i.rule === 'hidden-dependency')
    expect(actionOf(later, 'flag').kind).toBe('flag')
  })

  it('hands over to the deadline rule once the task is due within two days', () => {
    const id = must(state.tasks.find(t => t.blockedBy)).id
    const rules = deriveInsights(state, NOW + 3 * DAY).filter(i => i.key.endsWith(`:${id}`)).map(i => i.rule)
    expect(rules).toEqual(['deadline-risk'])
  })
})

describe('waiting pull requests (external data)', () => {
  it('groups open PRs per repo and skips fresh ones', () => {
    const external = githubWith([
      { repo: 'nova', openedAt: new Date(NOW - 10 * DAY).toISOString(), url: 'u1', bot: true },
      { repo: 'nova', openedAt: new Date(NOW - 5 * DAY).toISOString(), url: 'u2', bot: true },
      { repo: 'site', openedAt: new Date(NOW - 1 * DAY).toISOString(), url: 'u3', bot: false },
    ])
    const out = deriveInsights(createSeed(NOW), NOW, external).filter(i => i.rule === 'waiting-pr')
    expect(out).toHaveLength(1)
    expect(out[0]?.title).toBe('2 pull requests waiting on nova')
    expect(out[0]?.description).toContain('All from Dependabot')
    expect(actionOf(out[0], 'open-link').kind).toBe('open-link')
  })

  it('is listed in RULES', () => {
    expect(RULES.map(r => r.id)).toContain('waiting-pr')
    expect(RULES).toHaveLength(8)
  })
})
