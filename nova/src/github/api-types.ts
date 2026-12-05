/**
 * The slice of GitHub's REST API that Nova reads. The proxy (api/github.ts)
 * trims upstream responses to exactly these shapes, and the client maps them,
 * so both sides share one contract. Every field is optional where GitHub may
 * omit it.
 */

export interface RawEvent {
  id: string
  type: string
  created_at: string
  actor: { login?: string }
  repo: { name?: string }
  payload: {
    action?: string
    number?: number
    ref_type?: string
    issue?: { number: number; html_url: string }
    pull_request?: { html_url: string }
  }
}

export interface RawRepo {
  name: string
  full_name: string
  pushed_at: string
  html_url: string
  language: string | null
}

export interface RawPull {
  id: number
  number: number
  title: string
  created_at: string
  html_url: string
  draft?: boolean
  user?: { login?: string; type?: string }
  base?: { repo?: { full_name?: string } }
}

/** What GET /api/github returns. */
export interface ProxyPayload {
  events: RawEvent[]
  repos: RawRepo[]
  pulls: RawPull[]
}
