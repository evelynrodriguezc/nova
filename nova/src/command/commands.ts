import { DAY } from '../lib/format'
import { normalizeUser } from '../github/client'
import { workflowStats } from '../store/selectors'
import { LIMITS } from '../lib/limits'
import type { Action, Insight, Workspace } from '../types'

export type CommandRun =
  | { kind: 'act'; action: Action; label: string }
  | { kind: 'apply'; insight: Insight }
  | { kind: 'theme' }
  | { kind: 'scroll'; href: string }
  | { kind: 'github'; user: string }
  | { kind: 'prefill'; text: string }

export interface Command {
  id: string
  group: string
  label: string
  detail?: string
  keywords?: string[]
  /** Only listed once the visitor types: long lists stay out of the empty palette. */
  searchOnly?: boolean
  run: CommandRun
}

export interface CommandContext {
  state: Workspace
  insights: Insight[]
  isDark: boolean
  simulated: boolean
  githubUser: string
  now: number
}

/** How many of the strongest signals an empty palette shows; the brief leads with the same ones. */
export const TOP_SIGNALS = 3

/**
 * Everything the command palette can do, built from the same state the page
 * renders. Pure: each command carries a descriptor (`run`) that the palette
 * hands to the same `act()` the buttons use, so receipts and the activity feed
 * behave exactly as they do with the mouse.
 *
 * run kinds:
 *   { kind: 'act', action, label }   dispatch through act()
 *   { kind: 'apply', insight }       apply a brief signal (may open a GitHub link)
 *   { kind: 'theme' }                toggle light/dark
 *   { kind: 'scroll', href }         jump to a section
 *   { kind: 'github', user }         read another public GitHub account
 *   { kind: 'prefill', text }        keep the palette open and type for the visitor
 */

export const SECTIONS = [
  { label: 'Brief', href: '#brief' },
  { label: 'Projects', href: '#projects' },
  { label: 'Signals', href: '#signals' },
  { label: 'Automations', href: '#automations' },
  { label: 'Activity', href: '#activity' },
]

export function buildCommands({ state, insights, isDark, simulated, githubUser, now }: CommandContext): Command[] {
  const commands: Command[] = []

  insights.filter(i => i.action).forEach((i, rank) => {
    if (!i.action) return
    commands.push({
      id: `apply:${i.key}`,
      group: 'Signals',
      label: i.action.label,
      detail: i.title,
      keywords: [i.category, i.rule],
      searchOnly: rank >= TOP_SIGNALS,
      run: { kind: 'apply', insight: i },
    })
  })
  for (const i of insights) {
    commands.push({
      id: `dismiss:${i.key}`,
      group: 'Signals',
      label: `Dismiss: ${i.title}`,
      detail: 'quiet for 7 days',
      searchOnly: true,
      keywords: [i.category],
      run: { kind: 'act', action: { type: 'insight/dismiss', key: i.key }, label: 'Dismissed for 7 days' },
    })
  }

  const projectName = (id: string) => state.projects.find(p => p.id === id)?.name ?? ''
  for (const t of state.tasks.filter(t => t.status !== 'done')) {
    commands.push({
      id: `complete:${t.id}`,
      group: 'Tasks',
      label: `Complete ${t.title}`,
      detail: projectName(t.projectId),
      searchOnly: true,
      keywords: ['done', 'finish', ...t.tags],
      run: { kind: 'act', action: { type: 'task/complete', id: t.id }, label: `Completed ${t.title}` },
    })
  }

  for (const w of state.workflows) {
    const verb = w.active ? 'Pause' : 'Enable'
    commands.push({
      id: `workflow:${w.id}`,
      group: 'Automations',
      label: `${verb} ${w.name}`,
      detail: w.active ? `on · ${workflowStats(w, now).runsLastDay} runs today` : 'off',
      searchOnly: true,
      keywords: ['workflow', 'automation', w.active ? 'stop' : 'start'],
      run: { kind: 'act', action: { type: 'workflow/toggle', id: w.id }, label: `${w.name} ${w.active ? 'paused' : 'enabled'}` },
    })
  }

  commands.push({
    id: 'clock:advance',
    group: 'Time',
    label: 'Let a day pass',
    detail: 'shortcut d',
    keywords: ['+1 day', 'advance', 'tomorrow', 'time'],
    run: { kind: 'act', action: { type: 'clock/advance', ms: DAY }, label: 'Advanced one day' },
  })
  if (simulated) {
    commands.push({
      id: 'clock:reset',
      group: 'Time',
      label: 'Back to today',
      keywords: ['reset', 'time', 'now'],
      run: { kind: 'act', action: { type: 'clock/reset' }, label: 'Back to today' },
    })
  }

  commands.push({
    id: 'github:prompt',
    group: 'GitHub',
    label: 'Read another GitHub account',
    detail: `now ${githubUser} · type gh <username>`,
    keywords: ['github', 'gh', 'user', 'account'],
    run: { kind: 'prefill', text: 'gh ' },
  })

  commands.push({
    id: 'theme',
    group: 'View',
    label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
    keywords: ['theme', 'dark', 'light', 'mode', 'appearance'],
    run: { kind: 'theme' },
  })
  for (const s of SECTIONS) {
    commands.push({
      id: `go:${s.href}`,
      group: 'View',
      label: `Go to ${s.label}`,
      keywords: ['jump', 'section', 'scroll'],
      searchOnly: true,
      run: { kind: 'scroll', href: s.href },
    })
  }
  commands.push({
    id: 'reset',
    group: 'View',
    label: 'Reset the demo',
    detail: 'fresh workspace',
    keywords: ['restart', 'seed', 'clear'],
    searchOnly: true,
    run: { kind: 'act', action: { type: 'reset' }, label: 'Demo reset' },
  })

  return commands
}

/** "gh vercel", "github @vercel", "gh https://github.com/vercel" → "vercel" */
export function githubQuery(query: string): string | null {
  const m = /^\s*(gh|github)\s+(\S+)\s*$/i.exec(query)
  return m ? normalizeUser(m[2]) : null
}

const norm = (s: string | undefined) => String(s ?? '').toLowerCase()

/**
 * Every word of the query must appear in the label, detail or keywords.
 * Label matches rank above the rest, and a match at a word start ranks above one mid-word.
 * Ties keep the original order, so groups stay together.
 */
export function filterCommands(commands: Command[], query: string): Command[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  // An empty palette shows what matters; long lists (dismiss, complete) wait for a query.
  if (words.length === 0) return commands.filter(c => !c.searchOnly)

  const scored: { c: Command; score: number; index: number }[] = []
  commands.forEach((c, index) => {
    const label = norm(c.label)
    const rest = norm([c.detail, ...(c.keywords ?? [])].join(' '))
    let score = 0
    for (const w of words) {
      const at = label.indexOf(w)
      if (at === 0) score += 4
      else if (at > 0) score += label[at - 1] === ' ' ? 3 : 2
      else if (rest.includes(w)) score += 1
      else return
    }
    scored.push({ c, score, index })
  })
  return scored.sort((a, b) => b.score - a.score || a.index - b.index).map(s => s.c).slice(0, LIMITS.paletteResults)
}

/** The result list for a query: a GitHub command when the query names an account, then matches. */
export function resultsFor(commands: Command[], query: string): Command[] {
  const user = githubQuery(query)
  if (user) {
    return [{ id: `github:${user}`, group: 'GitHub', label: `Read ${user} on GitHub`, detail: 'public data, read-only', run: { kind: 'github', user } }]
  }
  return filterCommands(commands, query)
}
