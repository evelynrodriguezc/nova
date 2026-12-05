import 'react'

declare module 'react' {
  /** CSS custom properties in inline styles, e.g. style={{ '--i': 2 }}. */
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined
  }
}
