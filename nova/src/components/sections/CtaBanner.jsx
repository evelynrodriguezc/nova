import Button from '../ui/Button'
import { REPO_URL } from '../layout/Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { weeklySummary } from '../../store/selectors'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'

export default function CtaBanner() {
  const { state, act, now } = useWorkspace()
  const w = weeklySummary(state, now)
  const hours = useAnimatedNumber(Number(w.hoursThisWeek.toFixed(1)), { decimals: 1 })

  return (
    <section className="px-5 sm:px-6 py-20 sm:py-28">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-[auto_1fr] gap-x-12 gap-y-8 items-end">
        <p className="num text-[120px] sm:text-[180px] text-accent-fg leading-[0.8]">
          {hours.toFixed(1)}<span className="text-[48px] sm:text-[64px]">h</span>
        </p>
        <div className="pb-2">
          <p className="voice text-[26px] sm:text-[32px] leading-[1.15] text-fg max-w-lg">
            given back this week by {w.activeWorkflows} {w.activeWorkflows === 1 ? 'automation' : 'automations'}, with {w.applied} {w.applied === 1 ? 'suggestion' : 'suggestions'} applied.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-7">
            <a href={REPO_URL} target="_blank" rel="noreferrer"><Button variant="accent" size="lg">Read the source ↗</Button></a>
            <Button variant="secondary" size="lg" onClick={() => { act({ type: 'reset' }, 'Demo reset'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              Reset demo data
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
