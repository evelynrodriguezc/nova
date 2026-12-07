/**
 * The slice of Linear's GraphQL API that Nova reads, plus the GitHub pull
 * requests its issues link to. The proxy (api/linear.ts) trims upstream
 * responses to exactly these shapes and the client maps them, so both sides
 * share one contract.
 */

export interface RawIssue {
  identifier: string
  url: string
  title: string
  createdAt: string
  completedAt: string | null
  /** Calendar date, "YYYY-MM-DD". */
  dueDate: string | null
  estimate: number | null
  state: { name: string; type: string }
  project: { id: string; name: string; sortOrder: number } | null
  labels: { name: string; parent: string | null }[]
  /** Linked URLs; only github.com pull requests are kept. */
  links: string[]
}

export interface RawLinkedPull {
  url: string
  repo: string
  number: number
  title: string
  createdAt: string
  state: 'open' | 'closed' | 'merged'
}

/** What GET /api/linear returns. */
export interface LinearPayload {
  issues: RawIssue[]
  pulls: RawLinkedPull[]
}

/** https://github.com/owner/repo/pull/12, nothing else. */
export const PULL_URL_RE = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/pull\/(\d{1,7})$/
