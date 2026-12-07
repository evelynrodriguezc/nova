import { useCallback, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { ThemeContext, type Theme, type ThemeValue } from './ThemeContext'
import type { ReactNode } from 'react'

const STORAGE_KEY = 'nova:theme'

function readInitialTheme(): Theme {
  // index.html already set data-theme before paint; trust it so React and DOM agree.
  const fromDom = document.documentElement.dataset.theme
  return fromDom === 'light' ? 'light' : 'dark'
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  // iPhone Safari paints the notch/status bar with theme-color; keep it on the canvas.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#fcf7f9' : '#141017')
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* storage unavailable (private mode, quota) — theme still applies for this session */
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readInitialTheme)

  const toggle = useCallback(() => {
    const swap = () => {
      flushSync(() => {
        setTheme(prev => {
          const next: Theme = prev === 'dark' ? 'light' : 'dark'
          applyTheme(next)
          return next
        })
      })
    }
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(swap)
    } else {
      swap()
    }
  }, [])

  const value = useMemo<ThemeValue>(() => ({ theme, isDark: theme === 'dark', toggle }), [theme, toggle])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
