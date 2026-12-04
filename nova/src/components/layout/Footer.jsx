import { REPO_URL } from './Navbar'
import { useWorkspace } from '../../store/useWorkspace'
import { useToast } from '../ui/toast/useToast'
import { formatRelative } from '../../lib/format'

export default function Footer() {
  const { state, dispatch, now } = useWorkspace()
  const toast = useToast()

  return (
    <footer className="border-t border-line py-8 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 font-mono text-[12px] text-fg-subtle">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="w-5 h-5" />
          <span className="text-fg font-sans text-sm font-semibold">Nova</span>
          <span>· the workspace that sees what your team misses</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span>demo seeded {formatRelative(state.seededAt, now)}</span>
          <button onClick={() => { dispatch({ type: 'reset' }); toast('Demo data reset') }} className="hover:text-fg-muted">reset demo</button>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-fg-muted">github ↗</a>
          <span>© {new Date(now).getFullYear()} evelynrodriguezc</span>
        </div>
      </div>
    </footer>
  )
}
