import type { GithubData, GithubPull, Insight, InsightAction } from '../types'

/** The value, or a failed test that says what was missing. */
export function must<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`expected ${what} to exist`)
  return value
}

/** Narrow an insight's action to one kind, failing the test if it is another. */
export function actionOf<K extends InsightAction['kind']>(insight: Insight | undefined, kind: K): Extract<InsightAction, { kind: K }> {
  const action = must(insight, 'insight').action
  if (!action || action.kind !== kind) throw new Error(`expected a ${kind} action, got ${action?.kind ?? 'none'}`)
  return action as Extract<InsightAction, { kind: K }>
}

/** Live GitHub data with only pull requests, for rule tests. */
export function githubWith(pulls: Partial<GithubPull>[], user = 'someone'): GithubData {
  return {
    user,
    fetchedAt: 0,
    events: [],
    repos: [],
    pulls: pulls.map((p, i) => ({ id: `p${i}`, repo: 'repo', number: i + 1, title: '', openedAt: '', url: undefined, draft: false, bot: false, ...p })),
  }
}
