import BriefPanel from '../brief/BriefPanel'
import { REPO_URL } from '../layout/Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { numberWord } from '../../lib/format'
import { useFlash } from '../../lib/useAnimatedNumber'

export default function Hero() {
  const { insights } = useWorkspace()
  const n = insights.length
  const flash = useFlash(n)

  return (
    <section id="brief" className="pt-28 sm:pt-36 pb-16 sm:pb-24 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-start relative">
        <div aria-hidden="true" className="absolute -top-20 right-0 w-[520px] h-[420px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(closest-side, var(--glow), transparent)', opacity: 0.6 }} />
        <div className="pt-2 lg:sticky lg:top-24">
          <h1 className="font-display text-[44px] sm:text-[58px] lg:text-[64px] font-semibold tracking-[-0.025em] leading-[0.98] text-fg">
            {n === 0 ? (
              <span className="rise inline-block" key="zero">Nothing is going to slip this week.</span>
            ) : (
              <>
                <span className={`rise inline-block ${flash}`} key={n}>{numberWord(n)}</span>{' '}
                {n === 1 ? 'thing is' : 'things are'} going to slip this week.
              </>
            )}
          </h1>

          <p className="text-[20px] sm:text-[22px] leading-snug text-fg-muted max-w-md mt-6">
            Nova counted. Fix them here, in this tab.
          </p>

          <p className="text-[15px] text-fg-muted leading-relaxed max-w-md mt-8">
            A workspace that reads your projects and says what will slip before it does.
            No model, on purpose: five rules you can read, running in your browser.
          </p>

          <p className="font-mono text-[12px] text-fg-subtle mt-8">
            built by <a href={REPO_URL} target="_blank" rel="noreferrer" className="link-draw text-fg-muted">Evelyn Rodríguez</a> · react, a reducer, localStorage · <a href="#signals" className="link-draw text-fg-muted">why no model →</a>
          </p>
        </div>

        <BriefPanel />
      </div>
    </section>
  )
}
