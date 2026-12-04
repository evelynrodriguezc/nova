import { useState, useEffect, useRef } from 'react'
import SectionHeader from '../ui/SectionHeader'
import { useWorkspace } from '../../store/useWorkspace'
import { weeklySummary, dailySeries } from '../../store/selectors'
import { formatDateRange } from '../../lib/format'
import { RULES } from '../../insights/rules'

function TrendLine({ data, width = 520, height = 140 }) {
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
      <line x1="0" y1={height - 0.5} x2={width} y2={height - 0.5} stroke="var(--line)" />
      <path d={area} fill="var(--accent-fg)" fillOpacity="0.08" />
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
      <circle cx={lastX.toFixed(1)} cy={lastY.toFixed(1)} r="3" fill="var(--accent-fg)" />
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
    <section id="signals" className="py-16 sm:py-24 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="02"
          label="Signals"
          title="How Nova decides"
          lede="No model. Five rules, run in your browser, each showing its evidence."
          meta={`${insights.length} firing now`}
        />

        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-x-16 gap-y-14 border-t border-line pt-8">
          <div>
            <p className="font-mono text-[12px] text-fg-subtle">{formatDateRange(w.from, w.to)}</p>
            <p className="font-display text-[26px] sm:text-[30px] font-semibold tracking-[-0.015em] leading-[1.15] text-fg mt-3 max-w-lg">
              {w.doneThisWeek} {w.doneThisWeek === 1 ? 'task' : 'tasks'} closed this week, {sign}{w.change}% on last week.
              {w.topProject ? ` ${w.topProject.name} moved the most.` : ''}
            </p>
            <p className="font-mono text-[12px] text-fg-muted mt-4">
              {w.activeWorkflows} active {w.activeWorkflows === 1 ? 'automation' : 'automations'} · {w.runsThisWeek} runs · {w.hoursThisWeek.toFixed(1)}h back · {w.applied} applied
            </p>
            <div className="mt-10">
              <TrendLine data={series} />
              <div className="flex justify-between mt-2 font-mono text-[11px] text-fg-subtle">
                {days.map((d, i) => <span key={i}>{d}</span>)}
              </div>
            </div>
          </div>

          <ol>
            {RULES.map((r, i) => {
              const n = firedByRule[r.id]
              return (
                <li key={r.id} className="grid grid-cols-[32px_1fr_auto] gap-x-3 py-4 border-b border-line-soft first:pt-0">
                  <span className="font-mono text-[12px] text-fg-subtle pt-1">0{i + 1}</span>
                  <div>
                    <p className="text-[15px] font-medium text-fg">{r.name}</p>
                    <p className="text-[14px] text-fg-muted mt-0.5 leading-relaxed">{r.description}</p>
                  </div>
                  <span className={`font-mono text-[12px] tabular-nums pt-1 ${n > 0 ? 'text-accent-fg' : 'text-fg-subtle'}`}>
                    {n > 0 ? `${n} firing` : 'quiet'}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
