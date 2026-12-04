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
      <div className="max-w-6xl mx-auto">
        <p className="inline-flex items-center gap-2 font-mono text-[12px] text-fg-subtle mb-5">
          <Star size={11} className="text-accent-fg" /> this week, in this tab
        </p>
        <p className="font-display text-[88px] sm:text-[140px] font-semibold leading-[0.85] tracking-[-0.04em] tabular-nums text-accent-fg">
          {w.hoursThisWeek.toFixed(1)}h
        </p>
        <p className="font-display text-[24px] sm:text-[30px] font-semibold tracking-[-0.015em] text-fg mt-6 max-w-xl leading-[1.2]">
          given back by {w.activeWorkflows} {w.activeWorkflows === 1 ? 'automation' : 'automations'}, {w.applied} {w.applied === 1 ? 'suggestion' : 'suggestions'} applied.
        </p>
        <div className="flex flex-wrap items-center gap-3 mt-8">
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            <Button variant="accent" size="lg">Read the source ↗</Button>
          </a>
          <Button variant="secondary" size="lg" onClick={() => { dispatch({ type: 'reset' }); toast('Demo data reset'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            Reset demo data
          </Button>
          <span className="font-mono text-[12px] text-fg-subtle sm:ml-2">react · reducer · localStorage · five rules</span>
        </div>
      </div>
    </section>
  )
}
