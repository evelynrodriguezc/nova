import { useCallback, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { ThemeContext } from './ThemeContext'

const STORAGE_KEY = 'nova:theme'

function readInitialTheme() {
  // index.html already set data-theme before paint; trust it so React and DOM agree.
  const fromDom = document.documentElement.dataset.theme
  return fromDom === 'light' ? 'light' : 'dark'
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* storage unavailable (private mode, quota) — theme still applies for this session */
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme)

  const toggle = useCallback(() => {
    const swap = () => {
      flushSync(() => {
        setTheme(prev => {
          const next = prev === 'dark' ? 'light' : 'dark'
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

  const value = useMemo(() => ({ theme, isDark: theme === 'dark', toggle }), [theme, toggle])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
