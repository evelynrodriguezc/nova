import { useEffect, useState } from 'react'
import Star from '../ui/Star'
import { useWorkspace } from '../../store/useWorkspace'
import { RULE_COUNT } from '../../insights/rules'
import { memberById } from '../../store/selectors'
import { formatClock, formatRelative, DAY } from '../../lib/format'
import { useFlash } from '../../lib/useAnimatedNumber'

function CheckedAgo({ since }) {
  const [t, setT] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const s = Math.max(0, Math.round((Math.max(t, since) - since) / 1000))
  return <span className="tabular-nums">checked {s < 2 ? 'just now' : `${s}s ago`}</span>
}

function InsightRow({ insight, index, leaving, onApply, onDismiss }) {
  return (
    <li className="row-wrap" data-leaving={leaving ? 'true' : undefined}>
      <div>
        <div className="rise grid grid-cols-[1fr_auto] gap-x-6 py-5" style={{ '--i': index + 1 }}>
          <div className="min-w-0">
            <p className="font-mono text-[12px] text-fg-subtle">{insight.category.toLowerCase()}</p>
            <p className="voice text-[22px] sm:text-[24px] leading-[1.15] text-fg mt-1">{insight.title}</p>
            <p className="font-mono text-[12px] text-fg-muted mt-2">{insight.evidence.join(' · ')}</p>
            <div className="flex items-center gap-5 mt-3 text-[14px]">
              {insight.action && (
                <button onClick={() => onApply(insight)} className="link-draw text-accent-fg font-medium">
                  {insight.action.label}
                </button>
              )}
              <button onClick={() => onDismiss(insight)} className="link-draw text-fg-subtle hover:text-fg-muted">Dismiss</button>
            </div>
          </div>
          <span className="num text-[34px] text-fg-subtle pt-1" title="confidence">{insight.confidence}<span className="text-[16px]">%</span></span>
        </div>
      </div>
    </li>
  )
}

export default function BriefPanel({ limit = 4 }) {
  const { state, act, insights, now, lastRun, simulated } = useWorkspace()
  const [leaving, setLeaving] = useState(null)
  const flash = useFlash(insights.length)

  const leaveThen = (insight, action, label) => {
    setLeaving(insight.id)
    setTimeout(() => { setLeaving(null); act(action, label) }, 300)
  }
  const apply = (i) => leaveThen(i, { type: 'insight/apply', insight: i }, i.action.label)
  const dismiss = (i) => leaveThen(i, { type: 'insight/dismiss', key: i.key }, 'Dismissed for 7 days')

  const shown = insights.slice(0, limit)
  const hidden = insights.length - shown.length
  const cleared = insights.length === 0 && state.insights.applied.length > 0
  const latest = state.events[0]
  const actor = latest ? memberById(state, latest.actorId) : null

  return (
    <div className="border-l border-line pl-6 sm:pl-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-4 border-b border-line">
        <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-fg">
          <Star size={14} idle pulse={lastRun} className="text-accent-fg" />
          Today's brief
          <span className={`num text-[15px] text-fg-subtle ${flash}`}>{insights.length}</span>
        </span>
        <span className="font-mono text-[12px] text-fg-subtle flex items-center gap-3">
          <span>{formatClock(now)}{simulated ? ' · simulated' : ''}</span>
          <button onClick={() => act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')} className="link-draw text-fg-muted hover:text-fg" title="Age the workspace by one day (d)">+1 day</button>
          {simulated && <button onClick={() => act({ type: 'clock/reset' }, 'Back to today')} className="link-draw text-fg-muted hover:text-fg">today</button>}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="py-12">
          <p className="voice text-[26px] text-fg leading-tight max-w-sm">
            {cleared ? 'You cleared the week. The migration ships.' : 'Nothing is going to slip. Nova checked.'}
          </p>
          <p className="font-mono text-[12px] text-fg-subtle mt-3">
            {RULE_COUNT} rules · {state.tasks.length} tasks · {state.workflows.length} automations ·{' '}
            <button onClick={() => act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')} className="link-draw text-fg-muted">+1 day</button>
            {' '}· <button onClick={() => act({ type: 'reset' }, 'Demo reset')} className="link-draw text-fg-muted">reset</button>
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {shown.map((i, idx) => (
            <InsightRow key={i.id} insight={i} index={idx} leaving={leaving === i.id} onApply={apply} onDismiss={dismiss} />
          ))}
        </ul>
      )}

      <div className="pt-4 border-t border-line font-mono text-[12px] text-fg-subtle flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {latest ? (
          <span key={latest.id} className="rise min-w-0 truncate">
            <span className="text-fg-muted">{actor.name}</span> {latest.action} {latest.target} · {formatRelative(latest.at, now)}
          </span>
        ) : <span />}
        <span className="flex items-center gap-3 shrink-0">
          {hidden > 0 && <span>+{hidden} more</span>}
          <CheckedAgo since={lastRun} />
        </span>
      </div>
    </div>
  )
}
