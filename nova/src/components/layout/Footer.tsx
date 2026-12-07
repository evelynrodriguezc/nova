import { REPO_URL } from './Navbar'
import GithubMark from '../ui/GithubMark'
import { useWorkspace } from '../../store/useWorkspace'

export default function Footer() {
  const { act } = useWorkspace()
  return (
    <footer className="bg-surface-2 pt-7 pb-[calc(1.75rem+env(safe-area-inset-bottom))] px-5 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[13px] text-fg-subtle">
        <p><span className="text-fg font-medium">Nova</span> · by <a href="https://evelynr.dev" target="_blank" rel="noreferrer" className="link-draw text-fg-muted hover:text-fg">Evelyn R.</a></p>
        <div className="flex items-center gap-5">
          <button onClick={() => act({ type: 'reset' }, 'Demo reset')} className="link-draw hover:text-fg-muted">reset</button>
          <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Source on GitHub" title="Source on GitHub" className="inline-flex p-1 -m-1 rounded-md text-fg-subtle hover:text-accent-fg transition-colors duration-200">
            <GithubMark size={16} />
          </a>
        </div>
      </div>
    </footer>
  )
}
