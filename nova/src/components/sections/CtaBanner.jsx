import Button from '../ui/Button'
import { useInView } from '../../lib/useInView'
import { useCountUp } from '../../lib/useCountUp'

export default function CtaBanner() {
  const [sectionRef, animStarted] = useInView({ rootMargin: '0px 0px -220px 0px', delay: 250 })
  const count = useCountUp(12.4, animStarted, { duration: 900, decimals: 1, from: 0 })

  return (
    <section ref={sectionRef} className="relative overflow-hidden px-5 sm:px-6 py-20 sm:py-32 bg-canvas transition-colors duration-300">
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[600px] h-[400px] rounded-full blur-[120px] bg-accent-fg/8 dark:bg-accent-fg/12" />
      </div>

      <div className="max-w-3xl mx-auto relative text-center">
        <p className="text-xs font-semibold uppercase tracking-widest mb-8 text-fg-muted">
          Get started today
        </p>

        <div className="mb-4">
          <span className="font-display text-[80px] sm:text-[110px] font-bold leading-none tabular-nums text-accent-fg">
            {count.toFixed(1)}h
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug mb-3 text-fg">
          lost every week to work about work.
        </h2>

        <p className="text-2xl sm:text-3xl font-bold tracking-tight mb-10 text-fg-muted">
          Nova gives it back.
        </p>

        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
          style={{ opacity: animStarted ? 1 : 0, transform: animStarted ? 'none' : 'translateY(6px)', transition: 'opacity 0.5s ease 0.7s, transform 0.5s ease 0.7s' }}
        >
          <Button variant="accent" size="lg">
            Start free — no credit card
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M2 7H12M8 3L12 7L8 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Button>
          <Button variant="secondary" size="lg">Talk to sales</Button>
        </div>

        <p className="mt-6 text-xs text-fg-muted">
          Free 14-day trial · No setup required · Cancel anytime
        </p>
      </div>
    </section>
  )
}
