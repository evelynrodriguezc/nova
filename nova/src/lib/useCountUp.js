import { useEffect, useState } from 'react'

function usePrefersReducedMotion() {
  const [reduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  return reduced
}

/**
 * Eases a number from `from` to `to` once `started` flips true.
 * Returns `from` before start, `to` immediately when reduced motion is preferred.
 */
export function useCountUp(to, started, { duration = 1400, decimals = 0, from = to * 0.88 } = {}) {
  const [progress, setProgress] = useState(0)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (!started || reduced) return
    let raf
    const startTime = performance.now()
    const tick = (now) => {
      const t = Math.min((now - startTime) / duration, 1)
      setProgress(1 - Math.pow(1 - t, 3))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [started, reduced, duration])

  if (!started) return from
  if (reduced) return to
  return parseFloat((from + progress * (to - from)).toFixed(decimals))
}
