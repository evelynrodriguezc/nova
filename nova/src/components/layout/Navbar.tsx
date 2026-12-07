import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../../theme/useTheme'
import Button from '../ui/Button'
import Star from '../ui/Star'
import { openCommandPalette, shortcutLabel } from '../../command/open'

function CommandButton() {
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      aria-label="Open command palette"
      aria-keyshortcuts="Meta+K Control+K"
      className="press hit flex items-center justify-center gap-2 min-w-9 h-9 px-2.5 rounded-full text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors"
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <circle cx="7" cy="7" r="4.75" /><line x1="10.5" y1="10.5" x2="14" y2="14" />
      </svg>
      <kbd className="hidden md:inline font-mono text-[12px]">{shortcutLabel()}</kbd>
    </button>
  )
}

export const REPO_URL = 'https://github.com/evelynrodriguezc/nova'

const NAV_LINKS = [
  { label: 'Brief', href: '#brief' },
  { label: 'Projects', href: '#projects' },
  { label: 'Signals', href: '#signals' },
  { label: 'Automations', href: '#automations' },
  { label: 'Activity', href: '#activity' },
]

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="3" />
      <line x1="8" y1="1" x2="8" y2="2.5" /><line x1="8" y1="13.5" x2="8" y2="15" />
      <line x1="1" y1="8" x2="2.5" y2="8" /><line x1="13.5" y1="8" x2="15" y2="8" />
      <line x1="3.05" y1="3.05" x2="4.1" y2="4.1" /><line x1="11.9" y1="11.9" x2="12.95" y2="12.95" />
      <line x1="3.05" y1="12.95" x2="4.1" y2="11.9" /><line x1="11.9" y1="4.1" x2="12.95" y2="3.05" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12.5 9.5A5.5 5.5 0 0 1 5.5 2.5a5.5 5.5 0 1 0 7 7z" />
    </svg>
  )
}

function ThemeToggle({ className = '' }) {
  const { isDark, toggle } = useTheme()
  return (
    <button
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`press hit w-9 h-9 flex items-center justify-center rounded-full text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors duration-150 ${className}`}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

const linkClass = 'text-fg-muted hover:text-fg hover:bg-surface-2'

/** Desktop links with a pill that slides to the section currently in view. */
function SectionLinks() {
  const [active, setActive] = useState('#brief')
  const refs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false })

  useEffect(() => {
    const sections = NAV_LINKS.map(l => document.querySelector(l.href)).filter((el): el is Element => el !== null)
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible) setActive(`#${visible.target.id}`)
      },
      { rootMargin: '-40% 0px -50% 0px', threshold: [0, 0.2, 0.5] },
    )
    sections.forEach(s => io.observe(s))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const el = refs.current[active]
    if (!el) return
    const update = () => setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [active])

  return (
    <nav className="hidden md:flex relative items-center gap-0.5" aria-label="Sections">
      <span
        aria-hidden="true"
        className="absolute top-0 bottom-0 rounded-full bg-surface-2 transition-[left,width] duration-500"
        style={{ left: pill.left, width: pill.width, opacity: pill.ready ? 1 : 0, transitionTimingFunction: 'var(--spring)' }}
      />
      {NAV_LINKS.map(link => (
        <a
          key={link.href}
          href={link.href}
          ref={el => { refs.current[link.href] = el }}
          aria-current={active === link.href ? 'location' : undefined}
          className={`relative z-10 px-3 py-1.5 text-[13px] rounded-full transition-colors duration-200 ${active === link.href ? 'text-fg' : 'text-fg-muted hover:text-fg'}`}
        >
          {link.label}
        </a>
      ))}
    </nav>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/75 backdrop-blur-xl pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 h-[56px] flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] md:gap-8">

        <a href="#top" className="flex items-center gap-2.5">
          <Star size={18} idle className="text-accent-fg" />
          <span className="text-[15px] font-semibold tracking-tight text-fg">Nova</span>
        </a>

        <SectionLinks />

        <div className="flex items-center justify-end gap-2">
          <CommandButton />
          <ThemeToggle />
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hidden md:block">
            <Button variant="secondary" size="sm">Source ↗</Button>
          </a>
          <button
            className="md:hidden press w-9 h-9 -mr-1.5 flex items-center justify-center rounded-full text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              {open ? (<><line x1="4" y1="4" x2="14" y2="14" /><line x1="14" y1="4" x2="4" y2="14" /></>)
                    : (<><line x1="2" y1="6" x2="16" y2="6" /><line x1="2" y1="12" x2="16" y2="12" /></>)}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="md:hidden bg-canvas px-5 py-4">
          <div className="space-y-0.5 mb-3">
            {NAV_LINKS.map(link => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className={`block px-3 py-2.5 text-sm rounded-lg transition-colors ${linkClass}`}>
                {link.label}
              </a>
            ))}
          </div>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="block pt-3">
            <Button variant="secondary" size="sm" className="w-full justify-center">Source on GitHub ↗</Button>
          </a>
        </div>
      )}
    </header>
  )
}
