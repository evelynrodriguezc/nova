import Button from '../ui/Button'
import Star from '../ui/Star'
import BriefPanel from '../brief/BriefPanel'
import { useWorkspace } from '../../store/useWorkspace'
import { openTasks, stats } from '../../store/selectors'

export default function Hero() {
  const { state, now, insights } = useWorkspace()
  const open = openTasks(state).length
  const s = stats(state, now)

  const figures = [
    [open, 'open tasks'],
    [insights.length, insights.length === 1 ? 'signal' : 'signals'],
    [`${s.hoursSaved.thisWeek.toFixed(1)}h`, 'saved this week'],
  ]

  return (
    <section id="brief" className="relative pt-28 sm:pt-36 pb-14 sm:pb-20 px-5 sm:px-6 border-b border-line overflow-hidden">
      <div className="hero-grid absolute inset-0 pointer-events-none" aria-hidden="true" />

      <div className="max-w-6xl mx-auto relative grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-start">
        <div className="pt-2">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] text-fg-subtle mb-6">
            <Star size={11} className="text-accent-fg" />
            workspace intelligence · live demo
          </p>

          <h1 className="font-display text-[44px] sm:text-[60px] lg:text-[68px] font-semibold tracking-[-0.025em] leading-[0.98] text-fg">
            Your team's work,
            <br />organized before
            <br />you ask.
          </h1>

          <p className="text-fg-muted text-[16px] sm:text-[17px] leading-relaxed max-w-md mt-6">
            Nova reads your projects, tasks and automations and says what will slip before it does.
            Everything on this page is real state: apply a suggestion, finish a task, pause an automation, and the brief changes.
          </p>

          <div className="flex flex-wrap items-center gap-4 mt-8">
            <a href="#projects">
              <Button variant="accent" size="lg">
                Try it on the projects below
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M7 2V12M3 8L7 12L11 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Button>
            </a>
            <span className="font-mono text-[11px] text-fg-subtle">no account · no server · data stays in this tab</span>
          </div>

          <dl className="grid grid-cols-3 border-t border-line mt-10 pt-5 max-w-md">
            {figures.map(([v, l]) => (
              <div key={l} className="pr-4">
                <dd className="font-display text-[26px] font-semibold tabular-nums leading-none text-fg">{v}</dd>
                <dt className="font-mono text-[11px] text-fg-subtle mt-1.5">{l}</dt>
              </div>
            ))}
          </dl>
        </div>

        <BriefPanel />
      </div>
    </section>
  )
}
