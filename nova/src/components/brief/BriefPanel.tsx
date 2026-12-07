import { useEffect, useRef, useState } from 'react'
import Star from '../ui/Star'
import RollingNumber from '../ui/RollingNumber'
import { useWorkspace } from '../../store/useWorkspace'
import { RULE_COUNT, RULES } from '../../insights/rules'
import { memberById, sessionTally } from '../../store/selectors'
import { formatClock, formatRelative, DAY } from '../../lib/format'
import { isGithubUrl } from '../../github/client'
import type { Action, Insight } from '../../types'
import { LIMITS } from '../../lib/limits'
import { openSignal } from './openSignal'

function CheckedAgo({ since }: { since: number }) {
  const [t, setT] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const s = Math.max(0, Math.round((Math.max(t, since) - since) / 1000))
  return <span className="tabular-nums">checked {s < 2 ? 'just now' : `${s}s ago`}</span>
}

/** Fires once: small stars fly out from the mark. */
function Burst() {
  const stars = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    const r = 34 + (i % 3) * 10
    return { dx: `${Math.cos(a) * r}px`, dy: `${Math.sin(a) * r}px`, delay: `${(i % 4) * 30}ms` }
  })
  return (
    <span aria-hidden="true" className="absolute inset-0 pointer-events-none">
      {stars.map((s, i) => (
        <span key={i} className="burst absolute left-1/2 top-1/2 -ml-[5px] -mt-[5px] text-accent-fg" style={{ '--dx': s.dx, '--dy': s.dy, animationDelay: s.delay }}>
          <Star size={10} />
        </span>
      ))}
    </span>
  )
}

interface InsightRowProps {
  insight: Insight
  index: number
  open: boolean
  onOpen: () => void
  leaving: boolean
  nudge: boolean
  onApply: (insight: Insight) => void
  onDismiss: (insight: Insight) => void
}

function InsightRow({ insight, index, open, onOpen, leaving, nudge, onApply, onDismiss }: InsightRowProps) {
  return (
    <li className="row-wrap" data-leaving={leaving ? 'true' : undefined}>
      <div>
        {/* The open signal's surface wraps its text and actions, so it reads as one card. */}
        <div className={`rise rounded-2xl transition-colors duration-200 ${open ? 'bg-surface-2' : ''}`} style={{ '--i': index + 1 }}>
          <button
            onClick={onOpen}
            aria-expanded={open}
            className={`w-full text-left block px-4 sm:px-5 pt-3 pb-2.5 sm:pt-4 sm:pb-3 group rounded-2xl transition-colors duration-200 ${open ? '' : 'hover:bg-surface-2'}`}
          >
            {/* The rule's own name, as in "How Nova decides", with its confidence beside it. Phones show it on the open signal only; closed ones are just their title. */}
            <p className={`text-[12px] text-fg-subtle ${open ? '' : 'hidden sm:block'}`}>
              {RULES.find(r => r.id === insight.rule)?.name ?? insight.category}
              <span className="font-mono tabular-nums" title="How sure the rule is, from how strong its evidence is"> · {insight.confidence}% sure</span>
            </p>
            <p className={`leading-[1.25] text-fg mt-0.5 transition-colors duration-200 group-hover:text-accent-fg ${open ? 'voice text-[17px] sm:text-[21px]' : 'text-[15px] sm:text-[16px] font-medium'}`}>{insight.title}</p>
          </button>
          <div className="expand" data-open={open ? 'true' : 'false'} inert={!open}>
            <div>
              <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1">
                <p className="text-[14px] text-fg-muted leading-relaxed">{insight.description}</p>
                <div className="flex items-center gap-2.5 mt-4">
                  {insight.action && (
                    <button onClick={() => onApply(insight)} data-on={nudge ? 'true' : 'false'}
                      className="press hit px-4 py-1.5 rounded-full bg-accent text-white text-[13px] font-semibold shadow-[0_8px_24px_-10px_var(--glow)] hover:bg-accent-hover transition-colors">
                      {insight.action.label}
                    </button>
                  )}
                  <button onClick={() => onDismiss(insight)} className="press hit px-4 py-1.5 rounded-full text-[13px] text-fg-muted hover:bg-surface-2 transition-colors">Dismiss</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

export default function BriefPanel({ limit = 4 }) {
  const { state, act, insights, now, lastRun, simulated, autopilot, setAutopilot, autoLeaving } = useWorkspace()
  const [leaving, setLeaving] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [burst, setBurst] = useState(0)
  const wasCleared = useRef(false)
  const [showAll, setShowAll] = useState(false)

  // The strongest few by default; the rest one click away, never silently dropped.
  const shown = insights.slice(0, showAll ? LIMITS.briefExpanded : limit)
  const hidden = insights.length - Math.min(insights.length, limit)
  const cleared = insights.length === 0 && state.insights.applied.length > 0
  const openId = openSignal(open, shown.map(i => i.id))

  const nudge = autopilot

  // One burst the moment the brief empties.
  useEffect(() => {
    if (cleared && !wasCleared.current) {
      const id = setTimeout(() => setBurst(b => b + 1), 0)
      wasCleared.current = true
      return () => clearTimeout(id)
    }
    if (!cleared) wasCleared.current = false
  }, [cleared])

  const leaveThen = (insight: Insight, action: Action, label: string) => {
    setLeaving(insight.id)
    setTimeout(() => { setLeaving(null); act(action, label) }, 340)
  }
  const apply = (i: Insight) => {
    if (!i.action) return
    if (i.action.kind === 'open-link' && isGithubUrl(i.action.payload.url)) window.open(i.action.payload.url, '_blank', 'noopener,noreferrer')
    leaveThen(i, { type: 'insight/apply', insight: i }, i.action.label)
  }
  const dismiss = (i: Insight) => leaveThen(i, { type: 'insight/dismiss', key: i.key }, 'Dismissed for 7 days')

  const latest = state.events[0]
  const actor = latest ? memberById(state, latest.actorId) : null
  // Cause and effect where it happens: once anything changed, the footer counts it instead of echoing the feed.
  const tally = sessionTally(state)
  const changed = tally.applied + tally.tasksClosed + tally.days > 0


  return (
    <div className="object overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 sm:px-6 pt-5 pb-2">
        <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-fg relative">
          <span className="relative inline-flex">
            <Star size={15} idle pulse={lastRun} className="text-accent-fg" />
            {burst > 0 && <Burst key={burst} />}
          </span>
          Today's brief
          <span className="num text-[16px] text-fg-subtle"><RollingNumber value={insights.length} /></span>
          <button
            onClick={() => setAutopilot(a => !a)}
            aria-label={autopilot ? 'Pause autopilot' : 'Resume autopilot'}
            className={`press hit ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors ${autopilot ? 'bg-accent-soft text-accent-fg' : 'bg-surface-2 text-fg-muted hover:text-fg'}`}
            aria-pressed={autopilot}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autopilot ? 'bg-accent-fg animate-pulse' : 'bg-fg-subtle'}`} />
            <span className="sm:hidden">{autopilot ? 'auto' : 'paused'}</span>
            <span className="hidden sm:inline">{autopilot ? 'Nova is working' : 'paused · you drive'}</span>
          </button>
        </span>
        <span className="text-[13px] text-fg-subtle flex items-center gap-2 tabular-nums">
          {/* Phones keep the header to one row: the clock only appears once time is simulated. */}
          <span className={simulated ? '' : 'hidden sm:inline'}>{formatClock(now)}{simulated ? ' · simulated' : ''}</span>
          <button onClick={() => act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')} className="press hit px-2.5 py-1 rounded-full bg-surface-2 text-[12px] text-fg-muted hover:text-fg" title="Age the workspace by one day (d)">+1 day</button>
          {simulated && <button onClick={() => act({ type: 'clock/reset' }, 'Back to today')} className="press px-2.5 py-1 rounded-full bg-surface-2 text-[12px] text-fg-muted hover:text-fg">today</button>}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="px-5 sm:px-6 py-12">
          <p className="voice text-[26px] text-fg leading-tight max-w-sm">
            {cleared ? 'You cleared the week. The migration ships.' : 'Nothing your team has missed. Nova checked.'}
          </p>
          <div className="flex items-center gap-2.5 mt-5">
            <button onClick={() => act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')} className="press px-4 py-1.5 rounded-full bg-accent text-white text-[13px] font-semibold">Advance a day</button>
            <button onClick={() => act({ type: 'reset' }, 'Demo reset')} className="press px-4 py-1.5 rounded-full text-[13px] text-fg-muted hover:bg-surface-2">Reset demo</button>
          </div>
          <p className="font-mono text-[12px] text-fg-subtle mt-5">{RULE_COUNT} rules · {state.tasks.length} tasks · {state.workflows.length} automations</p>
        </div>
      ) : (
        <ul className="p-2 space-y-0.5">
          {shown.map((i, idx) => (
            <InsightRow key={i.id} insight={i} index={idx} open={openId === i.id} onOpen={() => setOpen(openId === i.id ? '' : i.id)}
              leaving={leaving === i.id || autoLeaving === i.id} nudge={nudge && idx === 0} onApply={apply} onDismiss={dismiss} />
          ))}
        </ul>
      )}

      <div className="px-5 sm:px-6 py-3.5 bg-surface-2/70 font-mono text-[12px] text-fg-subtle flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {changed ? (
          <span className="min-w-0 truncate tabular-nums" aria-live="polite">
            so far:{' '}
            <span className="text-fg-muted">
              {[
                tally.applied > 0 && `${tally.applied} applied`,
                tally.tasksClosed > 0 && `${tally.tasksClosed} ${tally.tasksClosed === 1 ? 'task' : 'tasks'} closed`,
                tally.days > 0 && `${tally.days} ${tally.days === 1 ? 'day' : 'days'} passed`,
              ].filter(Boolean).join(' · ')}
            </span>
          </span>
        ) : latest && actor ? (
          <span key={latest.id} className="rise min-w-0 truncate">
            <span className="text-fg-muted">{actor.name}</span> {latest.action} {latest.target} · {formatRelative(latest.at, now)}
          </span>
        ) : <span />}
        <span className="flex items-center gap-3 shrink-0">
          {hidden > 0 && (
            <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll} className="hit link-draw text-fg-muted hover:text-fg">
              {showAll ? 'show fewer' : `+${hidden} more`}
            </button>
          )}
          {showAll && insights.length > LIMITS.briefExpanded && (
            <span>+{insights.length - LIMITS.briefExpanded} in ⌘K</span>
          )}
          <CheckedAgo since={lastRun} />
        </span>
      </div>
    </div>
  )
}
