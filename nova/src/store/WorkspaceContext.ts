import { createContext, type Dispatch, type SetStateAction } from 'react'
import type { Action, GithubData, Insight, Workspace } from '../types'

export type GithubStatus = 'loading' | 'ok' | 'not-found' | 'rate-limited' | 'error'

export interface WorkspaceValue {
  state: Workspace
  dispatch: Dispatch<Action>
  /** Dispatch and toast a receipt of what changed. */
  act: (action: Action, label?: string, options?: { auto?: boolean }) => void
  /** Workspace time: real time plus the simulated offset. */
  now: number
  insights: Insight[]
  lastRun: number
  simulated: boolean
  autopilot: boolean
  setAutopilot: Dispatch<SetStateAction<boolean>>
  autoLeaving: string | null
  github: GithubData | null
  githubUser: string
  githubStatus: GithubStatus
  setGithubUser: (user: string) => void
}

export const WorkspaceContext = createContext<WorkspaceValue | null>(null)
