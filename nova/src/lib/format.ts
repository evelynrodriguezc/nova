import type { ISODate } from '../types'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** "just now", "4m ago", "3h ago", "2d ago", "Jan 18" */
export function formatRelative(iso: ISODate, now: number = Date.now()): string {
  const diff = now - new Date(iso).getTime()
  if (diff < MIN) return 'just now'
  if (diff < HOUR) return `${Math.floor(diff / MIN)}m ago`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d ago`
  return formatDate(iso)
}

export function formatDate(iso: ISODate): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatDateRange(fromIso: ISODate, toIso: ISODate): string {
  return `${formatDate(fromIso)} – ${formatDate(toIso)}`
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(1)}h`
}

export function formatPercentChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100
  return Math.round(((current - previous) / previous) * 100)
}

export function daysBetween(aIso: ISODate, bIso: ISODate): number {
  return (new Date(bIso).getTime() - new Date(aIso).getTime()) / DAY
}

export { MIN, HOUR, DAY }

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'] as const
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n)
}

export function formatClock(now: number): string {
  const d = new Date(now)
  return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(',', ' ·')
}
