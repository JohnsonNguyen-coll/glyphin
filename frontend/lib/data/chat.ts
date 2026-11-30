'use client'

import { useEffect, useRef, useState } from 'react'
import type { Citation } from './types'
import { readChat, resolveChatTurn, saveChat, saveChatDraft, type ChatMessage, type StoredChat } from './research-chat-store'

const empty: StoredChat = { messages: [], draft: '' }

export function useResearchChat(key: string, source: string, citation: Citation | undefined, enabled: boolean) {
  const [record, setRecord] = useState<StoredChat>(empty)
  const current = useRef<StoredChat>(empty)
  const [streaming, setStreaming] = useState<ChatMessage>()
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string>()
  const [storageError, setStorageError] = useState(false)
  const storageBroken = useRef(false)
  const running = useRef<AbortController | null>(null)

  useEffect(() => {
    function restore() {
      if (!enabled) return
      try {
        current.current = readChat(key)
        setRecord(current.current)
      } catch { storageBroken.current = true; setStorageError(true) }
    }
    function changed(event: StorageEvent) {
      if (!storageBroken.current && (event.key === key || event.key === key + ':draft')) restore()
    }
    current.current = empty
    setRecord(empty)
    setStreaming(undefined)
    setFailed(undefined)
    setBusy(false)
    storageBroken.current = false
    setStorageError(false)
    restore()
    setReady(true)
    window.addEventListener('storage', changed)
    return () => {
      running.current?.abort()
      running.current = null
      window.removeEventListener('storage', changed)
    }
  }, [key, enabled])

  function sync() {
    if (storageBroken.current) return current.current
    try { return readChat(key) } catch { return current.current }
  }

  function persist(next: StoredChat) {
    current.current = next
    setRecord(next)
    try { saveChat(key, next) } catch { storageBroken.current = true; setStorageError(true) }
  }

  function setDraft(draft: string) {
    const next = { ...current.current, draft }
    current.current = next
    setRecord(next)
    try { saveChatDraft(key, draft) } catch { storageBroken.current = true; setStorageError(true) }
  }

  async function run(question: ChatMessage, base: ChatMessage[]) {
    if (!enabled || !source || running.current) return
    const controller = new AbortController()
    running.current = controller
    setBusy(true)
    setFailed(undefined)
    const answer: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', text: '',
      at: new Date().toISOString(), citations: citation ? [citation] : undefined }
    try {
      const response = await fetch('/api/research-answer', { method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, messages: base.slice(-8).map(({ role, text }) => ({ role, text })) }) })
      if (!response.ok || !response.body) throw new Error('Agent unavailable')
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      while (true) {
        const { value, done } = await reader.read()
        if (done || controller.signal.aborted) break
        answer.text += value
        setStreaming({ ...answer })
      }
      if (!answer.text.trim()) throw new Error('Empty response')
      if (!controller.signal.aborted) {
        const latest = sync()
        const messages = latest.messages.some(item => item.id === question.id) ? latest.messages : current.current.messages
        persist({ ...latest, messages: resolveChatTurn(messages, question.id, answer) })
      }
    } catch {
      if (!controller.signal.aborted) setFailed(question.id)
    } finally {
      if (running.current === controller) {
        running.current = null
        setStreaming(undefined)
        setBusy(false)
      }
    }
  }

  function send() {
    if (!ready || !enabled || !source || running.current) return
    const next = sync()
    const prompt = current.current.draft.trim()
    if (!prompt) return
    const message: ChatMessage = { id: crypto.randomUUID(), role: 'user', text: prompt,
      at: new Date().toISOString(), awaiting: true }
    const messages = [...next.messages, message]
    setDraft('')
    persist({ messages, draft: '' })
    void run(message, messages)
  }

  function retry(id: string) {
    const messages = sync().messages
    const index = messages.findIndex(item => item.id === id && item.role === 'user')
    if (index >= 0) void run(messages[index], messages.slice(0, index + 1))
  }

  return { ...record, streaming, ready, busy, failed, storageError, setDraft, send, retry,
    stop: () => running.current?.abort() }
}
