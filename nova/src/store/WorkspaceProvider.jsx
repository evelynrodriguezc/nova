import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { WorkspaceContext } from './WorkspaceContext'
import { reducer } from './reducer'
import { createSeed } from './seed'
import { loadWorkspace, saveWorkspace } from './storage'
import { useNow } from '../lib/useNow'
import { deriveInsights } from '../insights/rules'
import { snapshot, describeDiff } from './receipt'
import { useToast } from '../components/ui/toast/useToast'

function init() {
  return loadWorkspace() ?? createSeed()
}

export function WorkspaceProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init)
  const offset = state.clock?.offsetMs ?? 0
  const now = useNow(60_000, offset)
  const toast = useToast()
  const [lastRun, setLastRun] = useState(() => Date.now())
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
    saveWorkspace(state)
  }, [state])

  const insights = useMemo(() => deriveInsights(state, now), [state, now])

  // The rules re-run on every action and on the minute tick: the star turns, "checked Ns ago" resets.
  useEffect(() => {
    const id = setInterval(() => setLastRun(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  /** Dispatch and show a receipt of what changed, computed from the same selectors the page renders. */
  const act = useCallback((action, label) => {
    const before = stateRef.current
    const after = reducer(before, action)
    const t = Date.now() + (after.clock?.offsetMs ?? 0)
    const diff = describeDiff(snapshot(before, Date.now() + offset), snapshot(after, t))
    dispatch(action)
    setLastRun(Date.now())
    if (label) toast(diff ? `${label} · ${diff}` : label)
  }, [offset, toast])

  const value = useMemo(
    () => ({ state, dispatch, act, now, insights, lastRun, simulated: offset !== 0 }),
    [state, act, now, insights, lastRun, offset],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
