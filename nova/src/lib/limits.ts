/**
 * Every list on the page has a ceiling, so no amount of data, time passing or
 * clicking can make one run on forever. Anything past a ceiling is counted,
 * never silently dropped from view.
 */
export const LIMITS = {
  /** Signals in the brief when expanded ("+N more"). */
  briefExpanded: 8,
  /** Commands shown for one query in the palette; typing more narrows it. */
  paletteResults: 12,
  /** Open tasks listed under an expanded project. */
  projectTasks: 6,
  /** Activity events kept in saved state (the feed shows far fewer). */
  eventsKept: 150,
  /** Applied-signal records kept in saved state. */
  appliedKept: 150,
} as const
