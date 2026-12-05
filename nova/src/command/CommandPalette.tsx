import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspace } from '../store/useWorkspace'
import { useTheme } from '../theme/useTheme'
import { isGithubUrl } from '../github/client'
import { buildCommands, resultsFor, type Command } from './commands'
import { OPEN_EVENT } from './open'

/**
 * ⌘K. A native <dialog> gives focus trapping, Escape and an inert page for free;
 * the list is an ARIA combobox: focus stays in the input, arrows move the
 * active option, Enter runs it.
 */
export default function CommandPalette() {
  const { state, act, now, insights, simulated, githubUser, setGithubUser } = useWorkspace()
  const { isDark, toggle } = useTheme()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const commands = useMemo(
    () => (open ? buildCommands({ state, insights, isDark, simulated, githubUser, now }) : []),
    [open, state, insights, isDark, simulated, githubUser, now],
  )
  const results = useMemo(() => resultsFor(commands, query), [commands, query])
  const current = Math.min(active, Math.max(0, results.length - 1))

  const show = useCallback(() => {
    const d = dialogRef.current
    if (!d || d.open) return
    setQuery('')
    setActive(0)
    setOpen(true)
    d.showModal()
  }, [])
  const hide = useCallback(() => dialogRef.current?.close(), [])

  // ⌘K / Ctrl+K anywhere, plus a custom event for the navbar button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (dialogRef.current?.open) hide()
        else show()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_EVENT, show)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_EVENT, show) }
  }, [show, hide])

  // Keep the active option in view while moving with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [current, results])

  const run = (cmd: Command | undefined) => {
    if (!cmd) return
    const r = cmd.run
    if (r.kind === 'prefill') {
      setQuery(r.text)
      setActive(0)
      inputRef.current?.focus()
      return
    }
    hide()
    if (r.kind === 'act') act(r.action, r.label)
    else if (r.kind === 'apply') {
      const a = r.insight.action
      if (!a) return
      if (a.kind === 'open-link' && isGithubUrl(a.payload.url)) window.open(a.payload.url, '_blank', 'noopener,noreferrer')
      act({ type: 'insight/apply', insight: r.insight }, a.label)
    } else if (r.kind === 'theme') toggle()
    else if (r.kind === 'scroll') {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document.querySelector(r.href)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
    } else if (r.kind === 'github') setGithubUser(r.user)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const n = results.length
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(n ? (current + 1) % n : 0) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(n ? (current - 1 + n) % n : 0) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(0, n - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[current]) }
  }

  const optionId = (i: number) => `cmd-option-${i}`

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === dialogRef.current) hide() }}
      className="command-palette border-0 w-[min(640px,calc(100vw-32px))] max-h-[min(560px,calc(100dvh-120px))] mt-[12vh] mx-auto p-0 rounded-[22px] bg-surface text-fg shadow-2xl overflow-hidden"
    >
      {open && (
        <div className="flex flex-col max-h-[inherit]">
          <div className="flex items-center gap-3 px-5 border-b border-line-soft">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-fg-subtle shrink-0" aria-hidden="true">
              <circle cx="7" cy="7" r="4.75" /><line x1="10.5" y1="10.5" x2="14" y2="14" />
            </svg>
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActive(0) }}
              onKeyDown={onKeyDown}
              placeholder="Type a command or gh username…"
              role="combobox"
              aria-expanded="true"
              aria-controls="cmd-list"
              aria-activedescendant={results.length ? optionId(current) : undefined}
              aria-autocomplete="list"
              spellCheck={false}
              autoComplete="off"
              className="flex-1 min-w-0 h-14 bg-transparent text-[17px] text-fg placeholder:text-fg-subtle outline-none"
            />
            <kbd className="hidden sm:block font-mono text-[12px] text-fg-subtle">esc</kbd>
          </div>

          <ul ref={listRef} id="cmd-list" role="listbox" aria-label="Commands" className="overflow-y-auto overscroll-contain py-2">
            {results.map((cmd, i) => {
              const heading = i === 0 || results[i - 1]?.group !== cmd.group ? cmd.group : null
              const selected = i === current
              return (
                <li key={cmd.id} role="presentation">
                  {heading && <div role="presentation" className="px-5 pt-3 pb-1.5 font-mono text-[12px] uppercase tracking-[0.06em] text-fg-subtle">{heading}</div>}
                  <div
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    onMouseMove={() => { if (!selected) setActive(i) }}
                    onClick={() => run(cmd)}
                    className={`mx-2 px-3 py-2.5 rounded-[14px] cursor-pointer flex items-baseline justify-between gap-4 transition-colors duration-100 ${selected ? 'bg-surface-2' : ''}`}
                  >
                    <span className={`text-[15px] truncate ${selected ? 'text-fg' : 'text-fg-muted'}`}>{cmd.label}</span>
                    {cmd.detail && <span className="hidden sm:block text-[13px] text-fg-subtle truncate max-w-[45%] text-right">{cmd.detail}</span>}
                  </div>
                </li>
              )
            })}
            {results.length === 0 && (
              <li role="presentation" className="px-5 py-8 text-[15px] text-fg-muted">
                Nothing matches. Try <span className="font-mono text-fg">gh</span> and a username to read another GitHub account.
              </li>
            )}
          </ul>
          <p className="sr-only" aria-live="polite">{results.length} {results.length === 1 ? 'command' : 'commands'}</p>
        </div>
      )}
    </dialog>
  )
}
