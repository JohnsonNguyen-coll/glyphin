'use client'

import { animate, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { locale, t } from '@/lib/i18n'
import { Badge, type Tone } from './primitives'

type ToastMessage = { title: string; detail?: string }
const ToastContext = createContext<(message: ToastMessage) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage>()
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(undefined), 7000)
    return () => window.clearTimeout(timer)
  }, [message])

  return <ToastContext.Provider value={setMessage}>{children}
    <div className="toast-region" role="status" aria-live="polite">{message && <motion.div className="toast" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div><strong>{message.title}</strong>{message.detail && <p>{message.detail}</p>}</div>
      <button className="icon-button" aria-label={t.common.close} onClick={() => setMessage(undefined)}><X size={16} aria-hidden="true" /></button>
    </motion.div>}</div>
  </ToastContext.Provider>
}

export function MetricStat({ value, label, delta, tone = 'neutral' }: { value?: number; label: string; delta?: string; tone?: Tone }) {
  const reduced = useReducedMotion()
  const [formatted, setFormatted] = useState(value)
  useEffect(() => {
    if (reduced || !value) { setFormatted(value); return }
    const animation = animate(0, value, { duration: .55, onUpdate: setFormatted })
    return () => animation.stop()
  }, [reduced, value])

  return <div className="metric"><span>{label}</span><div><strong aria-hidden="true">{formatted === undefined ? '—' : Math.round(formatted).toLocaleString(locale)}</strong>
    <span className="sr-only">{value === undefined ? t.home.unavailable : value.toLocaleString(locale)}</span>{delta && <Badge tone={tone}>{delta}</Badge>}</div></div>
}
