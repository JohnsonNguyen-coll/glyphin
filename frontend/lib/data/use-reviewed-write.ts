'use client'
import { useRef, useState } from 'react'
import { encodeFunctionData, formatEther, getAddress, type Address, type Hex } from 'viem'
import { bsc } from 'viem/chains'
import { useConfig, useConnection, usePublicClient } from 'wagmi'
import { getConnection, sendTransaction } from 'wagmi/actions'
import { useTransactionConfirmation } from '@/components/transactions'
import { registryActions } from '@/lib/contracts/registry'
import { useResearchTaskRegistry } from './task-hooks'
import { AGENT_ID_REGISTRY } from './network'
import { t } from '@/locales'

type Action =
  | { method: 'setFollow'; args: [bigint, boolean] }
  | { method: 'anchorEvidence'; args: [bigint, bigint, Hex] }
  | { method: 'publishReport'; args: [bigint, bigint] }
  | { method: 'setReadDelegation'; args: [`0x${string}`, Address, bigint] }
  | { method: 'registerHypothesis'; args: [bigint, string, bigint] }
  | { method: 'resolveHypothesis'; args: [bigint, number, bigint] }

export function useReviewedWrite() {
  const registry = useResearchTaskRegistry()
  const { address, chainId } = useConnection()
  const client = usePublicClient({ chainId: bsc.id })
  const config = useConfig()
  const review = useTransactionConfirmation()
  const preparing = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const contract = registry.data?.address

  async function submit(label: string, action: Action, confirmed: () => void, broadcast?: (hash: Hex) => void) {
    if (!contract || !client || !address || chainId !== bsc.id || preparing.current) return
    preparing.current = true
    setBusy(true); setError(false)
    try {
      const identity = await client.readContract({ address: contract, abi: registryActions, functionName: 'agentID' })
      if (getAddress(identity) !== AGENT_ID_REGISTRY) throw new Error('Unexpected registry')
      const data = encodeFunctionData({ abi: registryActions, functionName: action.method, args: action.args })
      const [gas, price] = await Promise.all([client.estimateGas({ account: address, to: contract, data }), client.getGasPrice()])
      review({ action: label, amount: '0', token: 'BNB', contract, network: bsc.name, gasEstimate: formatEther(gas * price) + ' BNB' }, async (track) => {
        const current = getConnection(config)
        if (current.address !== address || current.chainId !== bsc.id) throw new Error('Connected wallet changed')
        const hash = await sendTransaction(config, { account: address, chainId: bsc.id, to: contract, data, value: 0n })
        track(hash, async () => {
          const result = await client.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 35_000 })
          const transaction = await client.getTransaction({ hash: result.transactionHash })
          if (result.status !== 'success' || transaction.input !== data || transaction.to?.toLowerCase() !== contract.toLowerCase() || transaction.from.toLowerCase() !== address.toLowerCase()) return false
          confirmed()
          return true
        })
        broadcast?.(hash)
      })
    } catch { setError(true) }
    finally { preparing.current = false; setBusy(false) }
  }
  return { submit, busy, error, contract, available: !!contract, errorText: t.story.feeFailed }
}
