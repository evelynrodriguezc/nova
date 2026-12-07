import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { WorkspaceContext, type GithubStatus, type WorkspaceValue } from './WorkspaceContext'
import type { Action, GithubData, Workspace } from '../types'
import { reducer } from './reducer'
import { createSeed } from './seed'
import { loadWorkspace, saveWorkspace } from './storage'
import { useNow } from '../lib/useNow'
import { deriveInsights } from '../insights/rules'
import { snapshot, describeDiff } from './receipt'
import { useToast } from '../components/ui/toast/useToast'
import { fetchGithub, savedUser, saveUser, reflectUserInUrl, GithubError } from '../github/client'
import { cachedBoard, fetchBoard } from '../linear/client'

function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

function init(): Workspace {
  const saved = loadWorkspace()
  // A visitor who never acted gets a fresh replay; one who did gets their workspace back.
  if (!saved || !saved.touched) return createSeed(Date.now(), cachedBoard() ?? undefined)
  return saved
}

const FIRST_TICK = 3200
const TICK = 6500
const MAX_AUTO_DAYS = 3

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, init)
  const offset = state.clock?.offsetMs ?? 0
  const now = useNow(60_000, offset)
  const toast = useToast()
  const [lastRun, setLastRun] = useState(() => Date.now())
  // Autopilot moves the page on its own, so it waits for visitors who asked for less motion.
  const [autopilot, setAutopilot] = useState(() => !(loadWorkspace()?.touched) && !prefersReducedMotion())
  const [autoLeaving, setAutoLeaving] = useState<string | null>(null)
  const [github, setGithub] = useState<GithubData | null>(null)
  const [githubUser, setGithubUserState] = useState(savedUser)
  const [githubForce, setGithubForce] = useState(0)
  const [githubStatus, setGithubStatus] = useState<GithubStatus>('loading')

  useEffect(() => {
    let alive = true
    fetchGithub(githubUser, { force: githubForce > 0 })
      .then(d => { if (!alive) return; setGithub(d); setGithubStatus('ok') })
      .catch(err => {
        if (!alive) return
        setGithubStatus(err instanceof GithubError && err.status === 404 ? 'not-found' : err instanceof GithubError && err.status === 403 ? 'rate-limited' : 'error')
        if (githubUser !== savedUser()) return
      })
    return () => { alive = false }
  }, [githubUser, githubForce])

  // A visitor's explicit request always re-reads, even for the same account.
  const setGithubUser = useCallback((user: string) => {
    saveUser(user)
    reflectUserInUrl(user)
    setGithubStatus('loading')
    setGithubUserState(user)
    setGithubForce(n => n + 1)
  }, [])
  const firstTick = useRef(true)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
    saveWorkspace(state)
  }, [state])

  // Tasks come from the demo Linear workspace when it answers; the sample board stands in until then.
  useEffect(() => {
    let alive = true
    fetchBoard().then(board => {
      if (!alive || !board) return
      if (JSON.stringify(board) === JSON.stringify(stateRef.current.board)) return
      dispatch({ type: 'board/load', board })
    })
    return () => { alive = false }
  }, [])

  const insights = useMemo(() => deriveInsights(state, now, github), [state, now, github])

  // The rules re-run on every action and on the minute tick: the star turns, "checked Ns ago" resets.
  useEffect(() => {
    const id = setInterval(() => setLastRun(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  /** Dispatch and show a receipt of what changed, computed from the same selectors the page renders. */
  const act = useCallback<WorkspaceValue['act']>((action, label, { auto = false } = {}) => {
    const before = stateRef.current
    const full: Action = { ...action, auto }
    const after = reducer(before, full)
    const t = Date.now() + (after.clock?.offsetMs ?? 0)
    const diff = describeDiff(snapshot(before, Date.now() + offset, github), snapshot(after, t, github))
    dispatch(full)
    setLastRun(Date.now())
    if (!auto) setAutopilot(false)
    if (label) toast(diff ? `${auto ? 'Nova · ' : ''}${label} · ${diff}` : label)
  }, [offset, toast, github])

  // Any input hands control to the visitor.
  useEffect(() => {
    if (!autopilot) return
    const stop = () => setAutopilot(false)
    window.addEventListener('pointerdown', stop)
    window.addEventListener('keydown', stop)
    return () => { window.removeEventListener('pointerdown', stop); window.removeEventListener('keydown', stop) }
  }, [autopilot])

  // Autopilot: apply the strongest signal; when the brief is clear, let a day pass; stop after a few days.
  const autoDays = Math.round(offset / 86_400_000)
  const top = insights.find(i => i.action && i.action.kind !== 'open-link')
  const hasWork = Boolean(top) || autoDays < MAX_AUTO_DAYS
  const running = autopilot && hasWork
  useEffect(() => {
    if (!running) return
    const action: Action = top ? { type: 'insight/apply', insight: top } : { type: 'clock/advance', ms: 86_400_000 }
    const label = top?.action ? top.action.label : 'A day passes'
    const delay = firstTick.current ? FIRST_TICK : TICK
    // Mark the row as leaving first so the brief collapses it, then apply.
    let apply: ReturnType<typeof setTimeout> | undefined
    const id = setTimeout(() => {
      firstTick.current = false
      if (top) setAutoLeaving(top.id)
      apply = setTimeout(() => { setAutoLeaving(null); act(action, label, { auto: true }) }, top ? 360 : 0)
    }, delay)
    return () => { clearTimeout(id); clearTimeout(apply) }
  }, [running, top, act])

  const value = useMemo<WorkspaceValue>(
    () => ({ state, dispatch, act, now, insights, lastRun, simulated: offset !== 0, autopilot: running, setAutopilot, autoLeaving, github, githubUser, githubStatus, setGithubUser }),
    [state, act, now, insights, lastRun, offset, running, autoLeaving, github, githubUser, githubStatus, setGithubUser],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
