import { useState } from 'react'
import { useWorkspace } from '../../store/useWorkspace'
import { normalizeUser, shareUrl, DEFAULT_USER } from '../../github/client'
import { useToast } from '../ui/toast/useToast'
import GithubMark from '../ui/GithubMark'

/** Point Nova at any public GitHub account. Always visible under the brief. */
export default function GithubTry() {
  const { github, githubUser, githubStatus, setGithubUser } = useWorkspace()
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
    <form onSubmit={submit} className="mt-3 bg-surface-2 rounded-[22px] sm:rounded-full pl-4 pr-1.5 py-1.5 grid sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
      <span className="flex items-center gap-2 text-[13px] text-fg-muted min-w-0">
        <GithubMark size={15} />
        <span className="text-fg-subtle shrink-0">Live from</span>
        <a href={`https://github.com/${githubUser}`} target="_blank" rel="noreferrer" className="link-draw text-fg font-medium shrink-0">{githubUser}</a>
        <span className="text-fg-subtle truncate">· {status}</span>
        {githubUser !== DEFAULT_USER && githubStatus === 'ok' && (
          <button type="button" onClick={copyLink} className="link-draw text-accent-fg shrink-0">copy link</button>
        )}
        {githubUser !== DEFAULT_USER && (
          <button type="button" onClick={() => setGithubUser(DEFAULT_USER)} className="link-draw text-fg-subtle hover:text-fg-muted shrink-0">reset</button>
        )}
      </span>
      <span className="flex items-center gap-1.5 justify-end">
        <input
          value={value}
          onChange={e => { setValue(e.target.value); setInvalid(false) }}
          placeholder="any username"
          aria-label="GitHub username"
          aria-invalid={invalid}
          className={`bg-surface rounded-full px-3.5 py-1.5 w-full sm:w-32 text-[13px] text-fg placeholder:text-fg-subtle outline-none ring-1 transition-shadow ${invalid ? 'ring-accent-fg' : 'ring-line focus:ring-accent-fg'}`}
        />
        <button type="submit" className="press px-3.5 py-1.5 rounded-full bg-accent text-white text-[13px] font-semibold hover:bg-accent-hover shrink-0">Try yours</button>
      </span>
    </form>
  )
}
