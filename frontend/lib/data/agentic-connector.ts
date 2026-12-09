'use client'

import { createConnector } from 'wagmi'
import { bsc } from 'viem/chains'
import { agenticConnectorId, type AgenticAccess } from './agentic-access'

let access: AgenticAccess | undefined

export function setAgenticAccess(next: AgenticAccess | undefined) {
  access = next
}

export function getAgenticAccess() {
  return access
}

export const agenticConnector = createConnector(() => ({
  id: agenticConnectorId,
  name: 'Agentic Wallet',
  type: 'external',
  async connect<withCapabilities extends boolean = false>(options?: { chainId?: number; isReconnecting?: boolean; withCapabilities?: withCapabilities }) {
    if (!access || access.expires <= Date.now()) throw new Error('Agentic Wallet authorization expired')
    const address = access.address
    return {
      accounts: (options?.withCapabilities ? [{ address, capabilities: {} }] : [address]) as never,
      chainId: bsc.id,
    }
  },
  async disconnect() { setAgenticAccess(undefined) },
  async getAccounts() { return access ? [access.address] : [] },
  async getChainId() { return bsc.id },
  async getProvider() { return undefined },
  async isAuthorized() { return !!access && access.expires > Date.now() },
  onAccountsChanged() {},
  onChainChanged() {},
  onDisconnect() {},
}))
