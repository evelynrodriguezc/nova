import { useState } from 'react'
import { useTheme } from '../../theme/useTheme'
import Button from '../ui/Button'

const logoSrc = '/favicon.svg'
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
      className={`p-1.5 rounded-md text-fg-subtle hover:text-fg transition-colors duration-150 ${className}`}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

const linkClass = 'text-fg-muted hover:text-fg hover:bg-surface-2'

export default function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 h-[56px] flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] md:gap-8">

        <a href="#top" className="flex items-center gap-2.5">
          <img src={logoSrc} alt="" className="w-6 h-6 shrink-0" />
          <span className="text-[15px] font-semibold tracking-tight text-fg">Nova</span>
        </a>

        <nav className="hidden md:flex items-center gap-0.5" aria-label="Sections">
          {NAV_LINKS.map(link => (
            <a key={link.href} href={link.href} className={`px-3 py-1.5 text-[13px] rounded-md transition-colors duration-150 ${linkClass}`}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-2">
          <ThemeToggle />
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hidden md:block">
            <Button variant="secondary" size="sm">Source ↗</Button>
          </a>
          <button
            className="md:hidden p-1.5 -mr-1 rounded-md text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors"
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
        <div id="mobile-menu" className="md:hidden border-t border-line bg-canvas px-5 py-4">
          <div className="space-y-0.5 mb-3">
            {NAV_LINKS.map(link => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className={`block px-3 py-2.5 text-sm rounded-lg transition-colors ${linkClass}`}>
                {link.label}
              </a>
            ))}
          </div>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="block pt-3 border-t border-line">
            <Button variant="secondary" size="sm" className="w-full justify-center">Source on GitHub ↗</Button>
          </a>
        </div>
      )}
    </header>
  )
}
