import { describe, it, expect } from 'vitest'
import { openSignal } from '../components/brief/openSignal'

describe('which brief row is open', () => {
  const ids = ['a', 'b', 'c']

  it('opens the first until the visitor chooses', () => {
    expect(openSignal(null, ids)).toBe('a')
  })

  it('lets the visitor close the first row', () => {
    expect(openSignal('', ids)).toBeUndefined()
  })

  it('keeps the chosen row, and falls back to the first once it leaves the list', () => {
    expect(openSignal('b', ids)).toBe('b')
    expect(openSignal('gone', ids)).toBe('a')
  })
})
