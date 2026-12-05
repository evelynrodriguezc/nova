import { describe, it, expect } from 'vitest'
import { createSeed } from '../store/seed'
import { deriveInsights } from '../insights/rules'
import { reducer } from '../store/reducer'
import { buildCommands, filterCommands, githubQuery, resultsFor } from '../command/commands'
import type { Action } from '../types'
import type { Command } from '../command/commands'
import { must } from './helpers'
import { LIMITS } from '../lib/limits'

/** The dispatched action of an 'act' command, or nothing. */
const actionOf = (c: Command): Action | null => (c.run.kind === 'act' ? c.run.action : null)

const NOW = Date.parse('2026-12-04T16:40:00Z')
const state = createSeed(NOW)
const insights = deriveInsights(state, NOW)
const commands = buildCommands({ state, insights, isDark: true, simulated: false, githubUser: 'evelynrodriguezc', now: NOW })

describe('command palette', () => {
  it('offers one apply command per signal, built from the signal itself', () => {
    const apply = commands.filter(c => c.run.kind === 'apply')
    expect(apply).toHaveLength(insights.length)
    expect(apply.map(c => c.label)).toContain('Pause Escalation Alerts')
  })

  it('only offers to complete open tasks', () => {
    const complete = commands.filter(c => c.id.startsWith('complete:')).map(c => { const a = actionOf(c); return a?.type === 'task/complete' ? a.id : null })
    const open = state.tasks.filter(t => t.status !== 'done').map(t => t.id)
    expect(complete).toEqual(open)
  })

  it('every act command runs through the reducer and changes the workspace', () => {
    for (const c of commands) {
      const action = actionOf(c)
      if (!action || action.type === 'reset') continue
      expect(reducer(state, action), c.label).not.toBe(state)
    }
  })

  it('names the theme it switches to and only offers "back to today" when time moved', () => {
    expect(must(commands.find(c => c.id === 'theme')).label).toBe('Switch to light theme')
    expect(commands.some(c => c.id === 'clock:reset')).toBe(false)
    const later = buildCommands({ state, insights, isDark: false, simulated: true, githubUser: 'x', now: NOW })
    expect(must(later.find(c => c.id === 'theme')).label).toBe('Switch to dark theme')
    expect(later.some(c => c.id === 'clock:reset')).toBe(true)
  })

  it('matches every word, ranking label hits above keyword hits', () => {
    const r = filterCommands(commands, 'pause esc')
    expect(r[0]?.label).toBe('Pause Escalation Alerts')
    expect(filterCommands(commands, 'day')[0]?.label).toBe('Let a day pass')
    expect(filterCommands(commands, 'zzzz')).toEqual([])
    const empty = filterCommands(commands, '   ')
    expect(empty.some(c => c.searchOnly)).toBe(false)
    // Empty palette: the three strongest signals, a day, GitHub, theme.
    expect(empty.map(c => c.id)).toEqual([...insights.slice(0, 3).map(i => `apply:${i.key}`), 'clock:advance', 'github:prompt', 'theme'])
    expect(filterCommands(commands, 'pause sprint')[0]?.detail).toMatch(/^on · \d+ runs today$/)
    expect(filterCommands(commands, 'complete icon')[0]?.label).toBe('Complete Icon set v2')
  })

  it('a broad query never lists more than the ceiling', () => {
    const broad = filterCommands(commands, 'e')
    expect(broad.length).toBeLessThanOrEqual(LIMITS.paletteResults)
    expect(filterCommands(commands, 'complete').length).toBeLessThanOrEqual(LIMITS.paletteResults)
  })

  it('reads "gh <user>" as a GitHub account and rejects anything that is not a username', () => {
    expect(githubQuery('gh vercel')).toBe('vercel')
    expect(githubQuery('github https://github.com/torvalds')).toBe('torvalds')
    expect(githubQuery('gh ../orgs')).toBeNull()
    expect(githubQuery('gh a b')).toBeNull()
    expect(resultsFor(commands, 'gh vercel')).toEqual([expect.objectContaining({ run: { kind: 'github', user: 'vercel' } })])
  })
})
