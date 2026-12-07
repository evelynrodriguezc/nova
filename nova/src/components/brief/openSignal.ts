/**
 * Which brief row is open. `null`: the visitor hasn't chosen, so the first opens.
 * `''`: they closed it, so none is open. An id no longer listed falls back to the first.
 */
export function openSignal(chosen: string | null, shownIds: string[]): string | undefined {
  if (chosen === '') return undefined
  if (chosen === null || !shownIds.includes(chosen)) return shownIds[0]
  return chosen
}
