import { useEffect, useMemo, useReducer } from 'react'
import { WorkspaceContext } from './WorkspaceContext'
import { reducer } from './reducer'
import { createSeed } from './seed'
import { loadWorkspace, saveWorkspace } from './storage'
import { useNow } from '../lib/useNow'
import { deriveInsights } from '../insights/rules'

function init() {
  return loadWorkspace() ?? createSeed()
}

export function WorkspaceProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init)
  const now = useNow(60_000)

  useEffect(() => {
    saveWorkspace(state)
  }, [state])

  const insights = useMemo(() => deriveInsights(state, now), [state, now])

  const value = useMemo(() => ({ state, dispatch, now, insights }), [state, now, insights])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
