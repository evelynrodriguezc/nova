import Button from '../ui/Button'
import Star from '../ui/Star'
import { REPO_URL } from '../layout/Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { useToast } from '../ui/toast/useToast'
import { weeklySummary } from '../../store/selectors'

export default function CtaBanner() {
  const { state, dispatch, now } = useWorkspace()
  const toast = useToast()
  const w = weeklySummary(state, now)

  return (
    <section className="px-5 sm:px-6 py-20 sm:py-28">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_auto] gap-10 items-end">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] text-fg-subtle mb-5">
            <Star size={11} className="text-accent-fg" /> this week, in this tab
          </p>
          <p className="font-display text-[72px] sm:text-[110px] font-semibold leading-[0.9] tracking-[-0.03em] tabular-nums text-accent-fg">
            {w.hoursThisWeek.toFixed(1)}h
          </p>
          <p className="font-display text-[22px] sm:text-[28px] font-semibold tracking-tight text-fg mt-4 max-w-lg leading-snug">
            given back by {w.activeWorkflows} {w.activeWorkflows === 1 ? 'automation' : 'automations'}, {w.applied} {w.applied === 1 ? 'suggestion' : 'suggestions'} applied.
          </p>
          <p className="text-fg-muted text-[15px] mt-3 max-w-md leading-relaxed">
            Nova is a portfolio build: React, a reducer, localStorage and five rules. Read the code, or wipe the tab and start again.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            <Button variant="accent" size="lg" className="w-full">Read the source ↗</Button>
          </a>
          <Button variant="secondary" size="lg" onClick={() => { dispatch({ type: 'reset' }); toast('Demo data reset'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            Reset demo data
          </Button>
        </div>
      </div>
    </section>
  )
}
