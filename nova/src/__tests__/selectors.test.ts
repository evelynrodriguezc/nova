import { describe, it, expect } from 'vitest'
import { createSeed } from '../store/seed'
import { reducer } from '../store/reducer'
import { projectsWithProgress, stats, dailySeries, memberLoad, weeklySummary, recentEvents, sessionTally } from '../store/selectors'
import { snapshot, describeDiff } from '../store/receipt'
import { formatRelative, numberWord } from '../lib/format'
import { memberById } from '../store/selectors'
import { normalizeUser, isGithubUrl } from '../github/client'
import { DAY, HOUR } from '../lib/format'
import type { GithubData } from '../types'
import { must } from './helpers'

const NOW = Date.parse('2026-12-04T16:40:00Z')

describe('selectors', () => {
  const state = createSeed(NOW)

  it('progress is counted from tasks and a finished project reads done', () => {
    const deck = must(projectsWithProgress(state, NOW).find(p => p.id === 'deck'))
    expect(deck.progress).toBe(100)
    expect(deck.status).toBe('done')
  })

  it('a project with a task due within two days is at risk', () => {
    const notion = must(projectsWithProgress(state, NOW).find(p => p.id === 'notion'))
    expect(notion.status).toBe('at-risk')
  })

  it('completing a task raises the project percentage', () => {
    const progress = (s: typeof state) => must(projectsWithProgress(s, NOW).find(p => p.id === 'aurora')).progress
    const open = must(state.tasks.find(t => t.projectId === 'aurora' && t.status !== 'done'))
    const before = progress(state)
    const after = progress(reducer(state, { type: 'task/complete', id: open.id }))
    expect(after).toBeGreaterThan(before)
  })

  it('daily series buckets the last seven days, cumulative when asked', () => {
    const stamps = [NOW - 1 * HOUR, NOW - 2 * DAY, NOW - 2 * DAY - HOUR, NOW - 10 * DAY].map(t => new Date(t).toISOString())
    expect(dailySeries(stamps, NOW, 7)).toEqual([0, 0, 0, 0, 2, 0, 1])
    expect(dailySeries(stamps, NOW, 7, { cumulative: true })).toEqual([0, 0, 0, 0, 2, 2, 3])
  })

  it('hours saved are summed from run logs, skipping runs that changed nothing', () => {
    const s = stats(state, NOW)
    const expected = state.workflows.reduce((h, w) => h + ((w.runs.length - (w.emptyRuns ?? []).length) * w.minutesPerRun) / 60, 0)
    expect(s.hoursSaved.value).toBeCloseTo(expected, 5)
  })

  it('member load is sorted heaviest first', () => {
    const load = memberLoad(state).map(l => l.open.length)
    expect(load).toEqual([...load].sort((a, b) => b - a))
  })

  it('weekly summary names the project that moved the most', () => {
    expect(weeklySummary(state, NOW).topProject).toBeTruthy()
  })

  it('weekly summary counts last week in tasks, not a percentage', () => {
    const w = weeklySummary(state, NOW)
    const day = 86_400_000
    const lastWeek = state.tasks.filter(t => t.completedAt && NOW - Date.parse(t.completedAt) > 7 * day && NOW - Date.parse(t.completedAt) <= 14 * day)
    expect(w.doneLastWeek).toBe(lastWeek.length)
  })

  it('merges external events into the feed, newest first', () => {
    const external: GithubData = { user: 'evelyn', fetchedAt: NOW, repos: [], pulls: [], events: [{ id: 'gh-1', at: new Date(NOW - 1000).toISOString(), actorId: 'evelyn', type: 'github', action: 'pushed to', target: 'nova' }] }
    const feed = recentEvents(state, 3, external)
    expect(feed[0]?.id).toBe('gh-1')
  })
})

describe('receipts', () => {
  const state = createSeed(NOW)

  it('describes what an action changed', () => {
    const open = must(state.tasks.find(t => t.projectId === 'aurora' && t.status !== 'done'))
    const after = reducer(state, { type: 'task/complete', id: open.id })
    const text = describeDiff(snapshot(state, NOW), snapshot(after, NOW))
    expect(text).toMatch(/Aurora Rebrand \d+→\d+%/)
    expect(text).toMatch(/1 event/)
  })

  it('is empty when nothing changed', () => {
    expect(describeDiff(snapshot(state, NOW), snapshot(state, NOW))).toBe('')
  })
})

describe('format', () => {
  it('relative times', () => {
    expect(formatRelative(new Date(NOW - 30_000).toISOString(), NOW)).toBe('just now')
    expect(formatRelative(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe('5m ago')
    expect(formatRelative(new Date(NOW - 3 * HOUR).toISOString(), NOW)).toBe('3h ago')
    expect(formatRelative(new Date(NOW - 2 * DAY).toISOString(), NOW)).toBe('2d ago')
  })

  it('number words', () => {
    expect(numberWord(0)).toBe('No')
    expect(numberWord(5)).toBe('Five')
    expect(numberWord(12)).toBe('12')
  })
})

describe('github', () => {
  it('normalizes user input', () => {
    expect(normalizeUser(' torvalds ')).toBe('torvalds')
    expect(normalizeUser('@torvalds')).toBe('torvalds')
    expect(normalizeUser('https://github.com/torvalds/linux')).toBe('torvalds')
    expect(normalizeUser('not a user!')).toBeNull()
    expect(normalizeUser('')).toBeNull()
  })

  it('only trusts github.com links', () => {
    expect(isGithubUrl('https://github.com/vercel/next.js/pull/1')).toBe(true)
    expect(isGithubUrl('https://github.com.evil.io/x')).toBe(false)
    expect(isGithubUrl('javascript:alert(1)')).toBe(false)
    expect(isGithubUrl('http://github.com/x')).toBe(false)
  })

  it('turns a gh: actor id into a member', () => {
    expect(memberById(createSeed(NOW), 'gh:torvalds')).toMatchObject({ name: 'torvalds', initials: 'TO', tone: 'team' })
  })
})

describe('session tally', () => {
  it('starts at zero and counts what the visitor changes', () => {
    const state = createSeed(NOW)
    expect(sessionTally(state)).toEqual({ applied: 0, tasksClosed: 0, days: 0 })
    const open = state.tasks.find(t => t.status === 'todo')
    if (!open) throw new Error('seed has no open task')
    let s = reducer(state, { type: 'task/complete', id: open.id })
    s = reducer(s, { type: 'clock/advance', ms: 86_400_000 })
    expect(sessionTally(s)).toEqual({ applied: 0, tasksClosed: 1, days: 1 })
  })
})
