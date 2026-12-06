import { getAddress, type Address } from 'viem'
import type { Citation } from './types'
import type { ResearchChatContext } from './research-chat-access'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  citations?: Citation[]
  at?: string
  awaiting?: boolean
  context?: ResearchChatContext
}

export interface StoredChat { messages: ChatMessage[]; draft: string }

export function researchRunStatus(messages: ChatMessage[], busy = false): 'ready' | 'researching' | 'completed' | 'failed' {
  if (busy) return 'researching'
  const question = messages.filter(message => message.role === 'user').at(-1)
  if (!question) return 'ready'
  return question.awaiting ? 'failed' : 'completed'
}

export const chatChangeEvent = 'glyphin:research-chat'
export const chatStorageKey = (owner: Address, contract: Address, id: string) =>
  'glyphin.chat.' + getAddress(owner) + ':' + getAddress(contract) + ':' + id

export function queueTaskResearch(key: string) {
  try { sessionStorage.setItem(key + ':start', '1') } catch { /* The workspace also lets users start research directly. */ }
}

export function takeTaskResearch(key: string) {
  try {
    if (sessionStorage.getItem(key + ':start') !== '1') return false
    sessionStorage.removeItem(key + ':start')
    return true
  } catch { return false }
}

export function parseStoredChat(raw: string | null): StoredChat {
  const parsed = raw ? JSON.parse(raw) : undefined
  const messages = Array.isArray(parsed) ? parsed : parsed?.messages
  const draft = !Array.isArray(parsed) && typeof parsed?.draft === 'string' ? parsed.draft : ''
  return { messages: Array.isArray(messages) ? messages.filter(item => item && typeof item.id === 'string'
    && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string') : [], draft }
}

export function readChat(key: string) {
  const record = parseStoredChat(localStorage.getItem(key))
  return { ...record, draft: localStorage.getItem(key + ':draft') ?? record.draft }
}

export function saveChatDraft(key: string, draft: string) {
  localStorage.setItem(key + ':draft', draft)
}

export function saveChat(key: string, record: StoredChat) {
  // Keep enough context for a long session while bounding the per-task browser storage.
  localStorage.setItem(key, JSON.stringify({ ...record, messages: record.messages.slice(-100) }))
  window.dispatchEvent(new CustomEvent(chatChangeEvent, { detail: key }))
}

export function resolveChatTurn(messages: ChatMessage[], questionId: string, answer: ChatMessage): ChatMessage[] {
  const index = messages.findIndex(message => message.id === questionId && message.role === 'user')
  if (index < 0) return messages
  const next = messages[index + 1]
  return [
    ...messages.slice(0, index), { ...messages[index], awaiting: false }, answer,
    ...messages.slice(index + (next?.role === 'assistant' ? 2 : 1)),
  ]
}
