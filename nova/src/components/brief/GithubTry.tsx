import { useState } from 'react'
import { useWorkspace } from '../../store/useWorkspace'
import { normalizeUser, shareUrl, DEFAULT_USER } from '../../github/client'
import { useToast } from '../ui/toast/useToast'
import PullRequestIcon from '../ui/PullRequestIcon'
import LinearMark from '../ui/LinearMark'

/** Point Nova at any public GitHub account. Under the hero copy on desktop, under the brief on phones. */
export default function GithubTry() {
  const { state, github, githubUser, githubStatus, setGithubUser } = useWorkspace()
  const toast = useToast()
  const [value, setValue] = useState('')

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(githubUser))
      toast(`Link copied · nova.evelynr.dev?gh=${githubUser}`)
    } catch {
      toast(shareUrl(githubUser))
    }
  }
  const [invalid, setInvalid] = useState(false)

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const user = normalizeUser(value)
    if (!user) { setInvalid(true); return }
    setGithubUser(user)
    setValue('')
  }

  const waiting = github?.pulls.length ?? 0
  const status =
    githubStatus === 'loading' ? 'reading…'
    : githubStatus === 'not-found' ? 'no such user'
    : githubStatus === 'rate-limited' ? 'rate limited'
    : githubStatus === 'error' ? 'offline'
    : waiting === 0 ? 'nothing waiting'
    : `${waiting} ${waiting === 1 ? 'PR' : 'PRs'} waiting`

  return (
    <form onSubmit={submit} className="mt-3 lg:mt-0">
      <span className="flex items-center gap-1.5 bg-surface-2 rounded-full p-1.5">
        <input
          value={value}
          onChange={e => { setValue(e.target.value); setInvalid(false) }}
          placeholder="any GitHub username"
          aria-label="GitHub username"
          aria-invalid={invalid}
          aria-describedby="gh-status"
          className={`bg-surface rounded-full px-4 py-2 flex-1 min-w-0 text-[14px] text-fg placeholder:text-fg-subtle outline-none ring-1 transition-shadow ${invalid ? 'ring-accent-fg' : 'ring-line focus:ring-accent-fg'}`}
        />
        <button type="submit" className="press px-4 py-2 rounded-full bg-accent text-white text-[14px] font-semibold hover:bg-accent-hover shrink-0">Try yours</button>
      </span>
      <span className="flex items-center gap-2 text-[13px] text-fg-muted min-w-0 mt-2.5 px-2">
        <span className="text-fg-subtle shrink-0">Live from</span>
        <a href={`https://github.com/${githubUser}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 min-w-0">
          <span className="text-fg-subtle shrink-0"><PullRequestIcon size={14} /></span>
          <span className="link-draw text-fg font-medium truncate">{githubUser}</span>
        </a>
        {/* Announced: a bad name, a missing user or a rate limit is said, not only coloured. */}
        <span id="gh-status" role="status" className={`shrink-0 ${invalid ? 'text-accent-fg' : 'text-fg-subtle'}`}>· {invalid ? 'not a valid username' : status}</span>
        {/* The other live source, named once and only when it actually answered. Desktop only: phones keep one line. */}
        {state.board?.source === 'linear' && (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-fg-subtle shrink-0">· tasks from <LinearMark size={12} /> Linear</span>
        )}
        {githubUser !== DEFAULT_USER && githubStatus === 'ok' && (
          <button type="button" onClick={copyLink} className="hit link-draw text-accent-fg shrink-0">copy link</button>
        )}
        {githubUser !== DEFAULT_USER && (
          <button type="button" onClick={() => setGithubUser(DEFAULT_USER)} className="hit link-draw text-fg-subtle hover:text-fg-muted shrink-0">reset</button>
        )}
      </span>
    </form>
  )
}
