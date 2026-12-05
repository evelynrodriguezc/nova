import Button from '../ui/Button'
import Star from '../ui/Star'
import RollingNumber from '../ui/RollingNumber'
import { REPO_URL } from '../layout/Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { formatRelative, DAY } from '../../lib/format'

/** Closing section: what the visitor changed in this tab, nothing more. */
export default function CtaBanner() {
  const { state, act, now } = useWorkspace()
  const mine = state.events.filter(e => e.session)
  const youActed = state.touched
  const applied = state.insights.applied.length
  const completed = state.events.filter(e => e.actorId === 'you' && e.type === 'task').length
  const days = Math.round((state.clock?.offsetMs ?? 0) / DAY)
  const shown = mine.slice(0, 6)

  return (
    <section className="px-5 sm:px-6 py-12 sm:py-24">
      <div className="max-w-6xl mx-auto">
        <div className="bg-surface-2 rounded-[28px] p-6 sm:p-10 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-x-16 gap-y-8 lg:gap-y-10">
          <div>
            <p className="inline-flex items-center gap-2 text-[13px] text-fg-subtle mb-4">
              <Star size={11} className="text-accent-fg" /> this tab, this session
            </p>
            <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.05] text-fg">
              {shown.length === 0 ? 'Nothing has happened yet.' : youActed ? 'What changed in this tab.' : 'What Nova did while you read.'}
            </h2>
            {shown.length === 0 ? (
              <p className="text-fg-muted text-[15px] mt-3 max-w-md leading-relaxed">
                Give it a few seconds, or go up and change something yourself.
              </p>
            ) : (
              <ul className="mt-6 space-y-2">
                {shown.map((e, i) => (
                  <li key={e.id} className="rise flex items-baseline gap-3 text-[14px]" style={{ '--i': i }}>
                    <span className="font-mono text-[12px] text-fg-subtle tabular-nums w-16 shrink-0 text-right">{formatRelative(e.at, now)}</span>
                    <span className="text-fg">
                      <span className="text-fg-muted">{e.actorId === 'nova' ? 'Nova' : 'You'} {e.action}</span> {e.target}
                    </span>
                  </li>
                ))}
                {mine.length > shown.length && <li className="pl-[76px] font-mono text-[12px] text-fg-subtle">+{mine.length - shown.length} more in the log</li>}
              </ul>
            )}
          </div>

          <div className="flex flex-col justify-between gap-8">
            <dl className="grid grid-cols-3 gap-4">
              {([
                [applied, 'suggestions applied'],
                [completed, 'tasks completed'],
                [days, days === 1 ? 'day simulated' : 'days simulated'],
              ] as const).map(([v, l]) => (
                <div key={l} className="bg-surface rounded-2xl px-4 py-4">
                  <dd className="num text-[30px] text-fg"><RollingNumber value={v} /></dd>
                  <dt className="text-[12px] text-fg-subtle mt-1.5 leading-snug">{l}</dt>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <a href={REPO_URL} target="_blank" rel="noreferrer"><Button variant="accent" size="lg">Read the source ↗</Button></a>
              <Button variant="secondary" size="lg" onClick={() => { act({ type: 'reset' }, 'Demo reset'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                Start over
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
