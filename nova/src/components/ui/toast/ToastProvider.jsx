import { useCallback, useRef, useState } from 'react'
import { ToastContext } from './ToastContext'

let nextId = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setToasts(list => list.filter(t => t.id !== id))
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
  }, [])

  const toast = useCallback((message, { duration = 3200 } = {}) => {
    const id = ++nextId
    setToasts(list => [...list.slice(-2), { id, message }])
    timers.current.set(id, setTimeout(() => dismiss(id), duration))
  }, [dismiss])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 items-end pointer-events-none"
      >
        {toasts.map(t => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 bg-fg text-canvas text-sm font-medium px-4 py-2.5 rounded-md shadow-lg max-w-sm"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-fg shrink-0" />
            <span>{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="ml-1 opacity-60 hover:opacity-100">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
