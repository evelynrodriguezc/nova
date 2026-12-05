import { describe, it, expect } from 'vitest'
import { createSeed } from '../store/seed.js'
import { deriveInsights, RULES } from '../insights/rules.js'
import { reducer } from '../store/reducer.js'
import { DAY } from '../lib/format.js'

const NOW = Date.parse('2026-12-04T16:40:00Z')

describe('rules on the seed', () => {
  const state = createSeed(NOW)
  const insights = deriveInsights(state, NOW)

  it('fires exactly the five planted signals', () => {
    expect(insights.map(i => i.rule).sort()).toEqual(
      ['batchable', 'deadline-risk', 'noisy-workflow', 'overload', 'stalled-review'],
    )
  })

  it('every signal carries evidence, a confidence in range and an applicable action', () => {
    for (const i of insights) {
      expect(i.evidence.length).toBeGreaterThan(0)
      expect(i.confidence).toBeGreaterThanOrEqual(50)
      expect(i.confidence).toBeLessThanOrEqual(96)
      expect(i.action).toBeTruthy()
    }
  })

  it('sorts by confidence, highest first', () => {
    const c = insights.map(i => i.confidence)
    expect(c).toEqual([...c].sort((a, b) => b - a))
  })

  it('applying every signal clears the brief', () => {
    let s = state
    for (const i of insights) s = reducer(s, { type: 'insight/apply', insight: i })
    expect(deriveInsights(s, NOW)).toHaveLength(0)
    expect(s.insights.applied).toHaveLength(insights.length)
  })

  it('dismissed signals stay quiet for seven days, then return', () => {
    const [first] = insights
    const s = reducer(state, { type: 'insight/dismiss', key: first.key })
    expect(deriveInsights(s, NOW).find(i => i.key === first.key)).toBeUndefined()
    expect(deriveInsights(s, NOW + 8 * DAY).find(i => i.key === first.key)).toBeDefined()
  })
})

describe('time changes what fires', () => {
  const state = createSeed(NOW)

  it('a stalled review gets more confident as days pass', () => {
    const today = deriveInsights(state, NOW).find(i => i.rule === 'stalled-review')
    const later = deriveInsights(state, NOW + 3 * DAY).find(i => i.rule === 'stalled-review')
    expect(later.confidence).toBeGreaterThan(today.confidence)
  })

  it('a noisy automation goes quiet once its runs are older than a day', () => {
    expect(deriveInsights(state, NOW).some(i => i.rule === 'noisy-workflow')).toBe(true)
    expect(deriveInsights(state, NOW + 2 * DAY).some(i => i.rule === 'noisy-workflow')).toBe(false)
  })

  it('a due task becomes overdue', () => {
    const later = deriveInsights(state, NOW + 2 * DAY).find(i => i.key === 'deadline-risk:t13')
    expect(later.title).toMatch(/overdue/)
  })
})

describe('waiting pull requests (external data)', () => {
  it('groups open PRs per repo and skips fresh ones', () => {
    const external = {
      user: 'someone',
      pulls: [
        { id: 'a', repo: 'nova', number: 1, openedAt: new Date(NOW - 10 * DAY).toISOString(), url: 'u1', bot: true },
        { id: 'b', repo: 'nova', number: 2, openedAt: new Date(NOW - 5 * DAY).toISOString(), url: 'u2', bot: true },
        { id: 'c', repo: 'site', number: 3, openedAt: new Date(NOW - 1 * DAY).toISOString(), url: 'u3', bot: false },
      ],
    }
    const out = deriveInsights(createSeed(NOW), NOW, external).filter(i => i.rule === 'waiting-pr')
    expect(out).toHaveLength(1)
    expect(out[0].title).toBe('2 pull requests waiting on nova')
    expect(out[0].evidence).toContain('dependabot')
    expect(out[0].action.kind).toBe('open-link')
  })

  it('is listed in RULES', () => {
    expect(RULES.map(r => r.id)).toContain('waiting-pr')
    expect(RULES).toHaveLength(6)
  })
})
