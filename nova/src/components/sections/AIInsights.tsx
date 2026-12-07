import { useState, useEffect } from 'react'
import SectionHeader from '../ui/SectionHeader'
import { useWorkspace } from '../../store/useWorkspace'
import { weeklySummary, dailySeries } from '../../store/selectors'
import { formatDateRange, numberWord } from '../../lib/format'
import { RULES, RULE_COUNT } from '../../insights/rules'
import type { RuleId } from '../../types'

function TrendLine({ data, width = 520, height = 140 }: { data: number[]; width?: number; height?: number }) {
  const [drawn, setDrawn] = useState(false)
  const max = Math.max(1, ...data)
  const padY = 6
  const pts = data.map((v, i): [number, number] => [(i / (data.length - 1)) * width, height - padY - (v / max) * (height - padY * 2)])
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height}Z`
  const [lastX, lastY] = pts[pts.length - 1] ?? [0, 0]

  // Wipe in from the left once, after the first paint.
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)))
    return () => cancelAnimationFrame(frame)
  }, [])

  // The box stretches to its container's height per breakpoint; strokes and the end dot keep their size.
  return (
    <div className="relative h-[100px] sm:h-[170px] lg:h-[304px]"
      style={{ clipPath: drawn ? 'inset(-4px)' : 'inset(-4px 100% -4px -4px)', transition: 'clip-path 1.6s cubic-bezier(0.4,0,0.2,1)' }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" fill="none" style={{ display: 'block' }} aria-hidden="true">
        <path d={area} fill="var(--accent-fg)" fillOpacity="0.08" />
        <path d={line} stroke="var(--accent-fg)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden="true" className="absolute w-1.5 h-1.5 rounded-full bg-accent-fg -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${(lastX / width) * 100}%`, top: `${(lastY / height) * 100}%` }} />
    </div>
  )
}

export default function AIInsights() {
  const { state, now, insights } = useWorkspace()
  const [openRule, setOpenRule] = useState<RuleId | null>(null)
  const w = weeklySummary(state, now)
  const completed = state.tasks.filter(t => t.status === 'done').map(t => t.completedAt)
  const series = dailySeries(completed, now, 7, { cumulative: true })
  const days = Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * 86_400_000).toLocaleDateString('en-US', { weekday: 'narrow' }))
  const firedByRule = Object.fromEntries(RULES.map(r => [r.id, insights.filter(i => i.rule === r.id).length]))
  const sign = w.change >= 0 ? '+' : ''

  return (
    <section id="signals" className="py-7 sm:py-24 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto">
        {/* Desktop: two columns from the top. The heading belongs to the left block; the count heads the rules it counts. */}
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-x-16 gap-y-10 lg:gap-y-14">
          <div>
            <SectionHeader
              title="How Nova decides"
              lede={<>
                No model. {numberWord(RULE_COUNT)} rules, each showing its evidence.
                <span className="hidden sm:inline"> I chose rules over an LLM because they are testable, cost nothing to run, and every signal can explain itself.</span>
              </>}
              meta={<span className="lg:hidden">{insights.length} firing now</span>}
            />
            <p className="font-mono text-[12px] text-fg-subtle">{formatDateRange(w.from, w.to)}</p>
            <p className="voice text-[30px] sm:text-[36px] leading-[1.15] text-fg mt-3 max-w-lg">
              {w.doneThisWeek} {w.doneThisWeek === 1 ? 'task' : 'tasks'} closed this week, {sign}{w.change}% on last.
              {w.topProject ? ` ${w.topProject.name} moved the most.` : ''}
            </p>
            <p className="font-mono text-[12px] text-fg-muted mt-4">
              {w.activeWorkflows} active {w.activeWorkflows === 1 ? 'automation' : 'automations'} · {w.runsThisWeek} runs · {w.hoursThisWeek.toFixed(1)}h back · {w.applied} applied
            </p>
            <div className="mt-6 sm:mt-10">
              <TrendLine data={series} />
              <div className="flex justify-between mt-2 font-mono text-[12px] text-fg-subtle">
                {days.map((d, i) => <span key={i}>{d}</span>)}
              </div>
            </div>
          </div>

          <div className="self-start">
            <p className="hidden lg:flex justify-between px-4 pb-3 font-mono text-[12px] text-fg-subtle">
              <span>{numberWord(RULE_COUNT).toLowerCase()} rules</span>
              <span className={insights.length > 0 ? 'text-accent-fg' : ''}>{insights.length} firing now</span>
            </p>
            <ol className="bg-surface-2 rounded-[28px] p-2 space-y-1.5">
              {RULES.map((r, i) => {
                const n = firedByRule[r.id] ?? 0
                const open = openRule === r.id
                return (
                  <li key={r.id} className="rounded-[20px] bg-surface/55 dark:bg-surface/70 transition-colors duration-200 hover:bg-surface">
                    {/* Mobile: tap a rule to read how it decides. Desktop: always open. */}
                    <button
                      type="button"
                      onClick={() => setOpenRule(open ? null : r.id)}
                      aria-expanded={open}
                      className="w-full text-left grid grid-cols-[36px_1fr_auto] sm:grid-cols-[44px_1fr_auto] gap-x-3 px-4 pt-3.5 sm:pt-4 pb-3.5 lg:pb-0 lg:pointer-events-none"
                    >
                      <span className="num text-[22px] sm:text-[26px] text-fg-subtle/60">0{i + 1}</span>
                      <span className="text-[15px] font-medium text-fg flex items-center gap-2 min-w-0">
                        <span className="truncate">{r.name}</span>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`lg:hidden shrink-0 text-fg-subtle transition-transform duration-200 ${open ? 'rotate-90' : ''}`}>
                          <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className={`font-mono text-[12px] tabular-nums pt-1 ${n > 0 ? 'text-accent-fg' : 'text-fg-subtle'}`}>
                        {n > 0 ? `${n} firing` : 'quiet'}
                      </span>
                    </button>
                    <div className="expand" data-open={open ? 'true' : 'lg'}>
                      <div>
                        <p className="text-[14px] text-fg-muted leading-relaxed pl-[64px] sm:pl-[72px] pr-4 pb-4 lg:-mt-0.5">{r.description}</p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
