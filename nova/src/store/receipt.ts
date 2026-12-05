import { deriveInsights } from '../insights/rules'
import { projectsWithProgress, memberLoad, weeklySummary, totalWaste } from './selectors'
import type { GithubData, Workspace } from '../types'

export interface Snapshot {
  signals: number
  projects: Record<string, { progress: number; status: string }>
  members: Record<string, number>
  hours: number
  waste: number
  events: number
}

/** A compact picture of the numbers a visitor can see, for diffing before/after an action. */
export function snapshot(state: Workspace, now: number, external: GithubData | null = null): Snapshot {
  return {
    signals: deriveInsights(state, now, external).length,
    projects: Object.fromEntries(projectsWithProgress(state, now).map(p => [p.name, { progress: p.progress, status: p.status }])),
    members: Object.fromEntries(memberLoad(state).map(l => [l.member.name.split(' ')[0] ?? l.member.name, l.open.length])),
    hours: Number(weeklySummary(state, now).hoursThisWeek.toFixed(1)),
    waste: Math.round(totalWaste(state, now)),
    events: state.events.length,
  }
}

/** "signals 5→4 · Marcus 6→5 · Aurora Rebrand 54→62%" */
export function describeDiff(a: Snapshot, b: Snapshot): string {
  const parts = []
  if (a.signals !== b.signals) parts.push(`signals ${a.signals}→${b.signals}`)
  if (a.waste !== b.waste) parts.push(`wasted $${a.waste}→$${b.waste}/mo`)
  for (const name of Object.keys(b.projects)) {
    const x = a.projects[name], y = b.projects[name]
    if (!x || !y) continue
    if (x.progress !== y.progress) parts.push(`${name} ${x.progress}→${y.progress}%`)
    else if (x.status !== y.status) parts.push(`${name} ${x.status.replace('-', ' ')}→${y.status.replace('-', ' ')}`)
  }
  for (const name of Object.keys(b.members)) {
    if (a.members[name] !== b.members[name]) parts.push(`${name} ${a.members[name]}→${b.members[name]}`)
  }
  if (a.hours !== b.hours) parts.push(`${a.hours}h→${b.hours}h`)
  const ev = b.events - a.events
  if (ev > 0) parts.push(`${ev} ${ev === 1 ? 'event' : 'events'}`)
  return parts.slice(0, 4).join(' · ')
}
