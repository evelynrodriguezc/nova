import { useCallback, useRef, useState } from 'react'
import { ToastContext, type Toast } from './ToastContext'
import type { ReactNode } from 'react'

interface ToastItem { id: number; message: string; duration: number; leaving?: boolean }

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const remove = useCallback((id: number) => {
    setToasts(list => list.filter(t => t.id !== id))
    timers.current.delete(id)
  }, [])

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id))
    setToasts(list => list.map(t => (t.id === id ? { ...t, leaving: true } : t)))
    timers.current.set(id, setTimeout(() => remove(id), 160))
  }, [remove])

  const toast = useCallback<Toast>((message, { duration = 4200 } = {}) => {
    const id = ++nextId
    setToasts(list => [...list.slice(-2), { id, message, duration }])
    timers.current.set(id, setTimeout(() => dismiss(id), duration))
  }, [dismiss])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 left-5 right-5 sm:left-auto z-[60] flex flex-col gap-2 items-end pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            data-state={t.leaving ? 'leaving' : 'in'}
            className="toast pointer-events-auto relative overflow-hidden flex items-center gap-3 bg-fg text-canvas font-mono text-[12px] px-4 py-2.5 rounded-xl shadow-lg max-w-md"
          >
            <span aria-hidden="true" className="toast-bar absolute left-0 bottom-0 h-[2px] w-full bg-accent-fg/70" style={{ '--life': `${t.duration}ms` }} />
            <span className="w-1.5 h-1.5 rounded-full bg-accent-fg shrink-0" />
            <span>{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="ml-1 opacity-60 hover:opacity-100">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
