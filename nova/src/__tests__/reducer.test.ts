import { describe, it, expect } from 'vitest'
import { createSeed } from '../store/seed'
import { reducer } from '../store/reducer'
import { deriveInsights } from '../insights/rules'
import { DAY } from '../lib/format'
import { actionOf, must } from './helpers'

const NOW = Date.parse('2026-12-04T16:40:00Z')

describe('reducer', () => {
  const state = createSeed(NOW)
  const open = must(state.tasks.find(t => t.status !== 'done'), 'an open task')

  it('completing a task marks it done, stamps it, and logs an event', () => {
    const s = reducer(state, { type: 'task/complete', id: open.id })
    const t = must(s.tasks.find(t => t.id === open.id))
    expect(t.status).toBe('done')
    expect(t.completedAt).toBeTruthy()
    expect(s.events[0]).toMatchObject({ actorId: 'you', type: 'task', target: open.title, session: true })
  })

  it('completing a done task is a no-op', () => {
    const done = must(state.tasks.find(t => t.status === 'done'), 'a done task')
    expect(reducer(state, { type: 'task/complete', id: done.id })).toBe(state)
  })

  it('toggling a workflow flips it and logs who did it', () => {
    const wf = must(state.workflows[0])
    const s = reducer(state, { type: 'workflow/toggle', id: wf.id })
    expect(s.workflows[0]?.active).toBe(!wf.active)
    expect(s.events[0]?.actorId).toBe('you')
    const auto = reducer(state, { type: 'workflow/toggle', id: wf.id, auto: true })
    expect(auto.events[0]?.actorId).toBe('nova')
  })

  it('reassign moves the task and records the application', () => {
    const insight = must(deriveInsights(state, NOW).find(i => i.rule === 'stalled-review'))
    const { payload } = actionOf(insight, 'reassign')
    const s = reducer(state, { type: 'insight/apply', insight })
    expect(must(s.tasks.find(t => t.id === payload.taskId)).assigneeId).toBe(payload.toId)
    expect(s.insights.applied[0]?.rule).toBe('stalled-review')
    expect(s.insights.dismissed[insight.key]).toBeTruthy()
  })

  it('clock advances and resets; actions are stamped with the simulated clock', () => {
    const s = reducer(state, { type: 'clock/advance', ms: DAY })
    expect(s.clock.offsetMs).toBe(DAY)
    const done = reducer(s, { type: 'task/complete', id: open.id })
    const stamped = new Date(must(done.events[0]).at).getTime()
    expect(stamped - Date.now()).toBeGreaterThan(DAY - 5000)
    expect(reducer(done, { type: 'clock/reset' }).clock.offsetMs).toBe(0)
  })

  it('a visitor action pins the workspace; autopilot does not', () => {
    expect(state.touched).toBeUndefined()
    expect(reducer(state, { type: 'task/complete', id: open.id }).touched).toBe(true)
    expect(reducer(state, { type: 'task/complete', id: open.id, auto: true }).touched).toBeUndefined()
  })

  it('reset returns a fresh seed', () => {
    const s = reducer(reducer(state, { type: 'clock/advance', ms: DAY }), { type: 'reset' })
    expect(s.clock.offsetMs).toBe(0)
    expect(s.insights.applied).toHaveLength(0)
  })
})
