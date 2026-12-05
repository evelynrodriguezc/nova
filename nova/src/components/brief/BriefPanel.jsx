import { useEffect, useRef, useState } from 'react'
import Star from '../ui/Star'
import RollingNumber from '../ui/RollingNumber'
import { useWorkspace } from '../../store/useWorkspace'
import { RULE_COUNT } from '../../insights/rules'
import { memberById } from '../../store/selectors'
import { formatClock, formatRelative, DAY } from '../../lib/format'

function CheckedAgo({ since }) {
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

function InsightRow({ insight, index, open, onOpen, leaving, nudge, onApply, onDismiss }) {
  return (
    <li className="row-wrap" data-leaving={leaving ? 'true' : undefined}>
      <div>
        <div className="rise" style={{ '--i': index + 1 }}>
          <button
            onClick={onOpen}
            aria-expanded={open}
            className="w-full text-left grid grid-cols-[1fr_auto] gap-x-5 items-start px-4 sm:px-5 pt-4 pb-3 group rounded-2xl transition-colors duration-200 hover:bg-surface-2 aria-expanded:bg-surface-2"
          >
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-fg-subtle uppercase tracking-[0.08em]">{insight.category}</p>
              <p className="voice text-[19px] sm:text-[21px] leading-[1.2] text-fg mt-0.5 transition-colors duration-200 group-hover:text-accent-fg">{insight.title}</p>
            </div>
            <span className="num text-[30px] text-fg-subtle pt-2" title="confidence">
              <RollingNumber value={insight.confidence} /><span className="text-[14px]">%</span>
            </span>
          </button>
          <div className="expand" data-open={open ? 'true' : 'false'} inert={!open}>
            <div>
              <div className="px-4 sm:px-5 pb-5 pt-1">
                <p className="text-[14px] text-fg-muted leading-relaxed">{insight.description}</p>
                <p className="font-mono text-[12px] text-fg-subtle mt-2">{insight.evidence.join(' · ')}</p>
                <div className="flex items-center gap-2.5 mt-4">
                  {insight.action && (
                    <button onClick={() => onApply(insight)} data-on={nudge ? 'true' : 'false'}
                      className="press px-4 py-1.5 rounded-full bg-accent text-white text-[13px] font-semibold shadow-[0_8px_24px_-10px_var(--glow)] hover:bg-accent-hover transition-colors">
                      {insight.action.label}
                    </button>
                  )}
                  <button onClick={() => onDismiss(insight)} className="press px-4 py-1.5 rounded-full text-[13px] text-fg-muted hover:bg-surface-2 transition-colors">Dismiss</button>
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
  const [leaving, setLeaving] = useState(null)
  const [open, setOpen] = useState(null)
  const [burst, setBurst] = useState(0)
  const wasCleared = useRef(false)

  const shown = insights.slice(0, limit)
  const hidden = insights.length - shown.length
  const cleared = insights.length === 0 && state.insights.applied.length > 0
  const openId = open && shown.some(i => i.id === open) ? open : shown[0]?.id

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

  const leaveThen = (insight, action, label) => {
    setLeaving(insight.id)
    setTimeout(() => { setLeaving(null); act(action, label) }, 340)
  }
  const apply = (i) => leaveThen(i, { type: 'insight/apply', insight: i }, i.action.label)
  const dismiss = (i) => leaveThen(i, { type: 'insight/dismiss', key: i.key }, 'Dismissed for 7 days')

  const latest = state.events[0]
  const actor = latest ? memberById(state, latest.actorId) : null

  // When a new event lands, a small star flies from the mark to the event line.
  const rootRef = useRef(null)
  const starRef = useRef(null)
  const lineRef = useRef(null)
  const firstEvent = useRef(true)
  useEffect(() => {
    if (firstEvent.current) { firstEvent.current = false; return }
    const root = rootRef.current, a = starRef.current, b = lineRef.current
    if (!root || !a || !b || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = root.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    const el = document.createElement('span')
    el.className = 'absolute pointer-events-none text-accent-fg z-20'
    el.style.left = `${ra.left - r.left}px`
    el.style.top = `${ra.top - r.top}px`
    el.innerHTML = '<svg width="14" height="14" viewBox="0 0 32 32" fill="currentColor"><path d="M16 1.5C16.6 10.2 21.8 15.4 30.5 16C21.8 16.6 16.6 21.8 16 30.5C15.4 21.8 10.2 16.6 1.5 16C10.2 15.4 15.4 10.2 16 1.5Z"/></svg>'
    root.appendChild(el)
    const dx = rb.left - ra.left - 2, dy = rb.top - ra.top + 1
    const anim = el.animate(
      [
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.35}px) rotate(180deg) scale(1.4)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) rotate(360deg) scale(0.6)`, opacity: 0 },
      ],
      { duration: 760, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' },
    )
    anim.onfinish = () => el.remove()
    return () => { anim.cancel(); el.remove() }
  }, [latest?.id])

  return (
    <div className="object overflow-hidden relative" ref={rootRef}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 sm:px-6 pt-5 pb-2">
        <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-fg relative">
          <span className="relative inline-flex" ref={starRef}>
            <Star size={15} idle pulse={lastRun} className="text-accent-fg" />
            {burst > 0 && <Burst key={burst} />}
          </span>
          Today's brief
          <span className="num text-[16px] text-fg-subtle"><RollingNumber value={insights.length} /></span>
          <button
            onClick={() => setAutopilot(a => !a)}
            className={`press ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors ${autopilot ? 'bg-accent-soft text-accent-fg' : 'bg-surface-2 text-fg-muted hover:text-fg'}`}
            aria-pressed={autopilot}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autopilot ? 'bg-accent-fg animate-pulse' : 'bg-fg-subtle'}`} />
            {autopilot ? 'Nova is working' : 'paused · you drive'}
          </button>
        </span>
        <span className="text-[13px] text-fg-subtle flex items-center gap-2 tabular-nums">
          <span>{formatClock(now)}{simulated ? ' · simulated' : ''}</span>
          <button onClick={() => act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')} className="press px-2.5 py-1 rounded-full bg-surface-2 text-[12px] text-fg-muted hover:text-fg" title="Age the workspace by one day (d)">+1 day</button>
          {simulated && <button onClick={() => act({ type: 'clock/reset' }, 'Back to today')} className="press px-2.5 py-1 rounded-full bg-surface-2 text-[12px] text-fg-muted hover:text-fg">today</button>}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="px-5 sm:px-6 py-12">
          <p className="voice text-[26px] text-fg leading-tight max-w-sm">
            {cleared ? 'You cleared the week. The migration ships.' : 'Nothing is going to slip. Nova checked.'}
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
        {latest ? (
          <span key={latest.id} className="rise min-w-0 truncate" ref={lineRef}>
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
