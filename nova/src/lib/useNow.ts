import { useEffect, useState } from 'react'

/** Current time, re-read every `interval` ms so relative timestamps stay honest. */
export function useNow(interval = 60_000, offsetMs = 0): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now + offsetMs
}
