'use client'
import { useState } from 'react'
import type { Citation } from '@/components/ui/research-primitives'

export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; citations?: Citation[]; at?: string }
export function useResearchChat(key: string, source: string, citation: Citation | undefined) {
  const storageKey = 'glyphin.chat.' + key
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === 'undefined') return []
    try { const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]'); return Array.isArray(saved) ? saved : [] }
    catch { return [] }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function send(input: string, regenerate = false) {
    const prompt = input.trim()
    if (!prompt || busy) return
    setBusy(true); setError(undefined)
    const history = regenerate ? messages.slice(0, messages.map(message => message.role).lastIndexOf('user')) : messages
    const user: ChatMessage = { id: crypto.randomUUID(), role: 'user', text: prompt }
    const base = [...history, user]
    const id = crypto.randomUUID()
    setMessages(base)
    try {
      const response = await fetch('/api/research-answer', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, messages: base.slice(-8).map(({ role, text }) => ({ role, text })) }) })
      if (!response.ok || !response.body) throw new Error('Agent unavailable')
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let content = ''
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        content += value
        setMessages([...base, { id, role: 'assistant', text: content, citations: citation ? [citation] : undefined }])
      }
      if (!content.trim()) throw new Error('Empty response')
      const final = [...base, { id, role: 'assistant' as const, text: content, citations: citation ? [citation] : undefined }]
      try { localStorage.setItem(storageKey, JSON.stringify(final.slice(-50))) } catch { /* Keep the answer in this view. */ }
    } catch { setError(prompt) }
    finally { setBusy(false) }
  }
  return { messages, busy, error, send }
}
