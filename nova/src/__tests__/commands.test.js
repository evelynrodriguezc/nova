import { describe, it, expect } from 'vitest'
import { createSeed } from '../store/seed.js'
import { deriveInsights } from '../insights/rules.js'
import { reducer } from '../store/reducer.js'
import { buildCommands, filterCommands, githubQuery, resultsFor } from '../command/commands.js'

const NOW = Date.parse('2026-12-04T16:40:00Z')
const state = createSeed(NOW)
const insights = deriveInsights(state, NOW)
const commands = buildCommands({ state, insights, isDark: true, simulated: false, githubUser: 'evelynrodriguezc' })

describe('command palette', () => {
  it('offers one apply command per signal, built from the signal itself', () => {
    const apply = commands.filter(c => c.run.kind === 'apply')
    expect(apply).toHaveLength(insights.length)
    expect(apply.map(c => c.label)).toContain('Pause Escalation Alerts')
  })

  it('only offers to complete open tasks', () => {
    const complete = commands.filter(c => c.id.startsWith('complete:')).map(c => c.run.action.id)
    const open = state.tasks.filter(t => t.status !== 'done').map(t => t.id)
    expect(complete).toEqual(open)
  })

  it('every act command runs through the reducer and changes the workspace', () => {
    for (const c of commands.filter(c => c.run.kind === 'act' && c.run.action.type !== 'reset')) {
      expect(reducer(state, c.run.action), c.label).not.toBe(state)
    }
  })

  it('names the theme it switches to and only offers "back to today" when time moved', () => {
    expect(commands.find(c => c.id === 'theme').label).toBe('Switch to light theme')
    expect(commands.some(c => c.id === 'clock:reset')).toBe(false)
    const later = buildCommands({ state, insights, isDark: false, simulated: true, githubUser: 'x' })
    expect(later.find(c => c.id === 'theme').label).toBe('Switch to dark theme')
    expect(later.some(c => c.id === 'clock:reset')).toBe(true)
  })

  it('matches every word, ranking label hits above keyword hits', () => {
    const r = filterCommands(commands, 'pause esc')
    expect(r[0].label).toBe('Pause Escalation Alerts')
    expect(filterCommands(commands, 'day')[0].label).toBe('Let a day pass')
    expect(filterCommands(commands, 'zzzz')).toEqual([])
    const empty = filterCommands(commands, '   ')
    expect(empty.some(c => c.searchOnly)).toBe(false)
    expect(empty.length).toBeLessThan(commands.length)
    expect(filterCommands(commands, 'complete icon')[0].label).toBe('Complete Icon set v2')
  })

  it('reads "gh <user>" as a GitHub account and rejects anything that is not a username', () => {
    expect(githubQuery('gh vercel')).toBe('vercel')
    expect(githubQuery('github https://github.com/torvalds')).toBe('torvalds')
    expect(githubQuery('gh ../orgs')).toBeNull()
    expect(githubQuery('gh a b')).toBeNull()
    expect(resultsFor(commands, 'gh vercel')).toEqual([expect.objectContaining({ run: { kind: 'github', user: 'vercel' } })])
  })
})
