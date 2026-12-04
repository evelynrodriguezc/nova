import { useEffect, useRef, useState } from 'react'

/**
 * Reports once when the element scrolls into view.
 * `delay` (ms) lets sections stagger their reveal after intersection.
 */
export function useInView({ rootMargin = '0px 0px -160px 0px', threshold = 0, delay = 0 } = {}) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || inView) return

    let timer
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        timer = setTimeout(() => setInView(true), delay)
      },
      { threshold, rootMargin },
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [inView, rootMargin, threshold, delay])

  return [ref, inView]
}
