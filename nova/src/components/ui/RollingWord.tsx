import { useEffect, useRef, useState } from 'react'

/** A word that rolls vertically when it changes; width follows the wider of the two during the swap. */
export default function RollingWord({ value, className = '' }: { value: string; className?: string }) {
  const [prev, setPrev] = useState<string | null>(null)
  const last = useRef(value)

  useEffect(() => {
    if (last.current === value) return
    const old = last.current
    last.current = value
    setPrev(old)
    const id = setTimeout(() => setPrev(null), 520)
    return () => clearTimeout(id)
  }, [value])

  return (
    <span className={`inline-grid align-baseline overflow-hidden ${className}`}>
      {prev != null && <span key={`out-${prev}`} className="word-out col-start-1 row-start-1" aria-hidden="true">{prev}</span>}
      <span key={`in-${value}`} className={`col-start-1 row-start-1 ${prev != null ? 'word-in' : ''}`}>{value}</span>
    </span>
  )
}
