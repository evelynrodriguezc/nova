import { useState, useEffect, useRef } from 'react'
import Panel, { PanelHeader } from '../ui/Panel'
import SectionHeader from '../ui/SectionHeader'
import Star from '../ui/Star'
import { useWorkspace } from '../../store/useWorkspace'
import { weeklySummary, dailySeries } from '../../store/selectors'
import { formatDateRange } from '../../lib/format'
import { RULES } from '../../insights/rules'

function TrendLine({ data, width = 320, height = 120 }) {
  const lineRef = useRef(null)
  const [pathLength, setPathLength] = useState(0)
  const [drawn, setDrawn] = useState(false)

  const max = Math.max(1, ...data)
  const padY = 6
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * width,
    height - padY - (v / max) * (height - padY * 2),
  ])
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height}Z`
  const [lastX, lastY] = pts[pts.length - 1]

  useEffect(() => {
    const el = lineRef.current
    if (!el) return
    const frame = requestAnimationFrame(() => {
      setPathLength(el.getTotalLength())
      requestAnimationFrame(() => setDrawn(true))
    })
    return () => cancelAnimationFrame(frame)
  }, [line])

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} fill="none" style={{ display: 'block' }} aria-hidden="true">
      <path d={area} fill="var(--accent-fg)" fillOpacity="0.12" />
      <path
        ref={lineRef}
        d={line}
        stroke="var(--accent-fg)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={pathLength || undefined}
        strokeDashoffset={drawn ? 0 : pathLength}
        style={{ transition: 'stroke-dashoffset 1.6s cubic-bezier(0.4,0,0.2,1)' }}
      />
      <circle cx={lastX.toFixed(1)} cy={lastY.toFixed(1)} r="2.5" fill="var(--accent-fg)" />
    </svg>
  )
}

export default function AIInsights() {
  const { state, now, insights } = useWorkspace()
  const w = weeklySummary(state, now)
  const completed = state.tasks.filter(t => t.status === 'done').map(t => t.completedAt)
  const series = dailySeries(completed, now, 7, { cumulative: true })
  const days = Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * 86_400_000).toLocaleDateString('en-US', { weekday: 'narrow' }))
  const firedByRule = Object.fromEntries(RULES.map(r => [r.id, insights.filter(i => i.rule === r.id).length]))

  const sign = w.change >= 0 ? '+' : ''

  return (
    <section id="signals" className="py-16 sm:py-20 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="02"
          label="Signals"
          title="How Nova decides"
          lede="No model. Five deterministic rules run over the workspace in your browser, each with the evidence it fired on. Honest, testable, and explainable on every card."
          meta={`${insights.length} firing now`}
        />

        <div className="grid lg:grid-cols-[1fr_1fr] gap-4">
          <Panel>
            <PanelHeader>
              <span className="inline-flex items-center gap-2 text-sm font-medium text-fg">
                <Star size={12} className="text-accent-fg" /> Weekly summary
              </span>
              <span className="font-mono text-[11px] text-fg-subtle">{formatDateRange(w.from, w.to)}</span>
            </PanelHeader>
            <div className="px-4 sm:px-5 py-5">
              <p className="font-display text-[20px] sm:text-[22px] font-semibold leading-snug text-fg max-w-md">
                {w.doneThisWeek} {w.doneThisWeek === 1 ? 'task' : 'tasks'} closed this week, {sign}{w.change}% on last week.
                {w.topProject ? ` ${w.topProject.name} moved the most.` : ''}
              </p>
              <p className="text-[13px] text-fg-muted leading-relaxed mt-3 max-w-md">
                {w.activeWorkflows} active {w.activeWorkflows === 1 ? 'automation' : 'automations'} ran {w.runsThisWeek} times and gave back {w.hoursThisWeek.toFixed(1)}h.
                {' '}{w.applied === 0 ? 'No suggestions applied yet — the brief above has some.' : `${w.applied} ${w.applied === 1 ? 'suggestion' : 'suggestions'} applied so far.`}
              </p>
              <div className="mt-6">
                <p className="font-mono text-[10px] text-fg-subtle mb-2">completed · cumulative · 7 days</p>
                <TrendLine data={series} />
                <div className="flex justify-between mt-1.5 font-mono text-[10px] text-fg-subtle">
                  {days.map((d, i) => <span key={i}>{d}</span>)}
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader>
              <span className="text-sm font-medium text-fg">Rules</span>
              <span className="font-mono text-[11px] text-fg-subtle">src/insights/rules.js</span>
            </PanelHeader>
            <ul className="divide-y divide-line-soft">
              {RULES.map((r, i) => {
                const n = firedByRule[r.id]
                return (
                  <li key={r.id} className="flex items-start gap-4 px-4 sm:px-5 py-3.5">
                    <span className="font-mono text-[11px] text-fg-subtle pt-0.5 w-5">0{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-fg">{r.name}</p>
                      <p className="text-[13px] text-fg-muted mt-0.5">{r.description}</p>
                    </div>
                    <span className={`font-mono text-[11px] tabular-nums pt-0.5 ${n > 0 ? 'text-accent-fg' : 'text-fg-subtle'}`}>
                      {n > 0 ? `${n} firing` : 'quiet'}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div className="px-4 sm:px-5 py-2.5 border-t border-line-soft font-mono text-[10px] text-fg-subtle">
              confidence = rule weight × evidence strength · dismissed signals stay quiet for 7 days
            </div>
          </Panel>
        </div>
      </div>
    </section>
  )
}
