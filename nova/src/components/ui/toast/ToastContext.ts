import { createContext } from 'react'

export type Toast = (message: string, options?: { duration?: number }) => void

export const ToastContext = createContext<Toast>(() => {})
