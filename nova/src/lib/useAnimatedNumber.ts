import { useEffect, useRef, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Eases a number from its previous value to `value` when it changes. Renders static on mount. */
export function useAnimatedNumber(value: number, { duration = 700, decimals = 0 }: { duration?: number; decimals?: number } = {}): number {
  const [shown, setShown] = useState(value)
  const [still] = useState(reduced)
  const from = useRef(value)

  useEffect(() => {
    if (still || from.current === value) return
    const a = from.current
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      setShown(parseFloat((a + (value - a) * e).toFixed(decimals)))
      if (p < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, decimals, still])

  return still ? value : shown
}

/** Returns 'tick' for 700ms after `value` changes (not on mount). */
export function useFlash<T>(value: T): 'tick' | '' {
  const [on, setOn] = useState(false)
  const prev = useRef(value)
  useEffect(() => {
    if (prev.current === value) return
    prev.current = value
    setOn(true)
    const id = setTimeout(() => setOn(false), 700)
    return () => clearTimeout(id)
  }, [value])
  return on ? 'tick' : ''
}
