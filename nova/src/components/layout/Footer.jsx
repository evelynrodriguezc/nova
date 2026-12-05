import { REPO_URL } from './Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { formatRelative } from '../../lib/format'

export default function Footer() {
  const { state, act, now } = useWorkspace()
  return (
    <footer className="border-t border-line py-8 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 font-mono text-[12px] text-fg-subtle">
        <p>
          <span className="text-fg">Nova</span> · a portfolio build by Evelyn Rodríguez · Dec 2026 · swapped a fake LLM call for five rules on Dec 4
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span>seeded {formatRelative(state.seededAt, now)}</span>
          <span>keys: <kbd className="text-fg-muted">a</kbd> apply · <kbd className="text-fg-muted">d</kbd> +1 day</span>
          <button onClick={() => act({ type: 'reset' }, 'Demo reset')} className="link-draw hover:text-fg-muted">reset</button>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="link-draw hover:text-fg-muted">github ↗</a>
        </div>
      </div>
    </footer>
  )
}
