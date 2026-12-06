'use client'

import { useEffect, useRef, useState } from 'react'
import type { ResearchChatContext } from './research-chat-access'
import { ResearchReplyError, useResearchReply } from './research-reply'
import { readChat, researchRunStatus, resolveChatTurn, saveChat, saveChatDraft, type ChatMessage, type StoredChat } from './research-chat-store'

const empty: StoredChat = { messages: [], draft: '' }

export function useResearchChat(key: string, enabled: boolean, defaultContext?: ResearchChatContext) {
  const reply = useResearchReply()
  const [record, setRecord] = useState<StoredChat>(empty)
  const current = useRef<StoredChat>(empty)
  const [streaming, setStreaming] = useState<ChatMessage>()
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string>()
  const [failureReason, setFailureReason] = useState<ResearchReplyError['reason']>()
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
    setFailureReason(undefined)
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
    if (!enabled || running.current) return
    const context = question.context ?? defaultContext ?? { topic: question.text.slice(0, 1200) }
    const controller = new AbortController()
    running.current = controller
    setBusy(true)
    setFailed(undefined)
    setFailureReason(undefined)
    const answer: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', text: '',
      at: new Date().toISOString() }
    try {
      const { body, citations } = await reply(context, base, controller.signal)
      answer.citations = citations
      const reader = body.pipeThrough(new TextDecoderStream()).getReader()
      while (true) {
        const { value, done } = await reader.read()
        if (done || controller.signal.aborted) break
        answer.text += value
        setStreaming({ ...answer })
      }
      if (!answer.text.trim()) throw new Error('Empty response')
      if ('topic' in context) {
        const referenced = new Set([...answer.text.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1])))
        answer.citations = citations.map((citation, index) => ({ ...citation, number: index + 1 }))
          .filter(citation => citation.verified || referenced.has(citation.number))
      }
      if (!controller.signal.aborted) {
        const latest = sync()
        const messages = latest.messages.some(item => item.id === question.id) ? latest.messages : current.current.messages
        persist({ ...latest, messages: resolveChatTurn(messages, question.id, answer) })
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setFailed(question.id)
        setFailureReason(error instanceof ResearchReplyError ? error.reason : 'unavailable')
      }
    } finally {
      if (running.current === controller) {
        running.current = null
        setStreaming(undefined)
        setBusy(false)
      }
    }
  }

  function send(text = current.current.draft, context?: ResearchChatContext, options?: { onlyIfEmpty: boolean }) {
    if (!ready || !enabled || running.current) return false
    const next = sync()
    if (options?.onlyIfEmpty && next.messages.length) return false
    const prompt = text.trim()
    if (!prompt) return false
    const message: ChatMessage = { id: crypto.randomUUID(), role: 'user', text: prompt,
      at: new Date().toISOString(), awaiting: true, context }
    const messages = [...next.messages, message]
    setDraft('')
    persist({ messages, draft: '' })
    void run(message, messages)
    return true
  }

  function retry(id: string) {
    if (!enabled || running.current) return
    const latest = sync()
    const messages = [...latest.messages]
    const index = messages.findIndex(item => item.id === id && item.role === 'user')
    if (index < 0) return
    messages[index] = { ...messages[index], awaiting: true }
    persist({ ...latest, messages })
    void run(messages[index], messages.slice(0, index + 1))
  }

  return { ...record, streaming, ready, busy, failed, failureReason, storageError, setDraft, send, retry,
    status: researchRunStatus(record.messages, busy),
    stop: () => running.current?.abort() }
}
