import { createContext } from 'react'

export type Theme = 'dark' | 'light'

export interface ThemeValue {
  theme: Theme
  isDark: boolean
  toggle: () => void
}

export const ThemeContext = createContext<ThemeValue>({ theme: 'dark', isDark: true, toggle: () => {} })
