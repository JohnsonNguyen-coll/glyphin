'use client'

import { getAddress } from 'viem'
import { useConfig } from 'wagmi'
import { getConnection, signMessage } from 'wagmi/actions'
import { agenticConnectorId } from './agentic-access'
import { getAgenticAccess } from './agentic-connector'
import { chatAccessDuration, chatAccessMessage, type ChatAccess, type ResearchChatContext } from './research-chat-access'
import type { ChatMessage } from './research-chat-store'
import type { Citation } from './types'

export class ResearchReplyError extends Error {
  constructor(readonly reason: 'authorization' | 'access' | 'unavailable' | 'noSources') { super(reason) }
}

let access: ChatAccess | undefined

export function useResearchReply() {
  const config = useConfig()

  return async (context: ResearchChatContext, messages: ChatMessage[], signal: AbortSignal) => {
    const { address: wallet, connector } = getConnection(config)
    if (!wallet) throw new ResearchReplyError('access')
    const address = getAddress(wallet)
    const usesAgenticWallet = connector?.id === agenticConnectorId
    const agentic = usesAgenticWallet ? getAgenticAccess() : undefined
    if (usesAgenticWallet && (!agentic || agentic.address !== address || agentic.expires <= Date.now())) {
      throw new ResearchReplyError('authorization')
    }
    if (!usesAgenticWallet && (!access || access.address !== address || access.expires <= Date.now() + 10_000)) {
      const expires = Date.now() + chatAccessDuration
      try {
        signal.throwIfAborted()
        const signature = await signMessage(config, { account: address, message: chatAccessMessage(location.origin, address, expires) })
        signal.throwIfAborted()
        if (getConnection(config).address?.toLowerCase() !== address.toLowerCase()) throw new Error('Wallet changed')
        access = { address, expires, signature }
      } catch { throw new ResearchReplyError('authorization') }
    }
    const proof = usesAgenticWallet ? { ...agentic, method: 'agentic' } : access
    const response = await fetch('/api/research-answer', {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, access: proof, messages: messages.slice(-8).map(({ role, text }) => ({ role, text })) }),
    })
    if (response.status === 403) {
      if (access === proof) access = undefined
      throw new ResearchReplyError('access')
    }
    if (response.status === 404) throw new ResearchReplyError('noSources')
    if (!response.ok || !response.body) throw new ResearchReplyError('unavailable')
    const header = response.headers.get('x-glyphin-sources')
    const citations: Citation[] = header ? JSON.parse(decodeURIComponent(header)) : []
    return { body: response.body, citations }
  }
}
