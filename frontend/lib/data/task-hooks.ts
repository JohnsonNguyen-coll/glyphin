'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { decodeEventLog, encodeFunctionData, getAddress, type Address } from 'viem'
import { bsc } from 'viem/chains'
import { useConfig, useConnection, usePublicClient } from 'wagmi'
import { getConnection, writeContract } from 'wagmi/actions'
import { useTransactionConfirmation } from '@/components/transactions'
import { useSaveBrief } from './briefs'
import { request } from './hooks'
import { forgetPendingTask, quoteTask, readPendingTask, rememberPendingTask, taskAbi, taskCommitment, type PendingResearchTask, type TaskBrief } from './research-task'
import { t } from '@/locales'
import { agenticConnectorId } from './agentic-access'

export function useResearchTaskRegistry() {
  return useQuery({ queryKey: ['research-task-registry'], staleTime: 60_000,
    queryFn: ({ signal }) => request<{ address: Address | null }>('/api/research-task', signal) })
}

export function useTaskCreation(storyId: string, brief: TaskBrief | undefined, eligible: boolean) {
  const { address, chainId, connector } = useConnection()
  const owner = address ? getAddress(address) : undefined
  const registry = useResearchTaskRegistry()
  const client = usePublicClient({ chainId: bsc.id })
  const config = useConfig()
  const cache = useQueryClient()
  const openConfirm = useTransactionConfirmation()
  const save = useSaveBrief()
  const salt = useRef('')
  const handled = useRef('')
  const preparingRef = useRef(false)
  const [quoted, setQuoted] = useState<{ brief: TaskBrief; salt: string }>()
  const [sending, setSending] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [failure, setFailure] = useState('')
  const [pending, setPending] = useState<PendingResearchTask>()
  const [success, setSuccess] = useState<{ id: string; contract: Address; owner: Address; localSaved: boolean }>()
  const contract = registry.data?.address
  const pendingForWallet = pending?.owner === owner ? pending : undefined
  const successForWallet = success?.owner === owner ? success : undefined
  const canQuote = !!(eligible && contract && client && owner && chainId === bsc.id)
  const briefKey = brief ? JSON.stringify(brief) : ''

  useEffect(() => {
    setPending(owner ? readPendingTask(owner, storyId) : undefined)
    setFailure('')
  }, [owner, storyId])

  useEffect(() => {
    if (!briefKey || !canQuote) { setQuoted(undefined); return }
    const timer = window.setTimeout(() => {
      salt.current ||= crypto.randomUUID()
      setQuoted({ brief: JSON.parse(briefKey) as TaskBrief, salt: salt.current })
    }, 550)
    return () => window.clearTimeout(timer)
  }, [briefKey, canQuote])

  const quote = useQuery({
    queryKey: ['research-task-fee', contract, owner, quoted?.brief.isPublic, quoted?.brief ? taskCommitment(quoted.brief, quoted.salt) : undefined],
    enabled: canQuote && !!quoted && !pendingForWallet && !successForWallet, staleTime: 30_000,
    queryFn: () => quoteTask(client!, contract!, owner!, taskCommitment(quoted!.brief, quoted!.salt), quoted!.brief.isPublic),
  })

  const receipt = useQuery({
    queryKey: ['research-task-receipt', pendingForWallet?.hash],
    enabled: !!client && !!pendingForWallet, staleTime: Infinity,
    queryFn: () => client!.waitForTransactionReceipt({ hash: pendingForWallet!.hash, confirmations: 2, timeout: 35_000 }),
  })

  useEffect(() => {
    if (!pendingForWallet || !receipt.data || handled.current === receipt.data.transactionHash) return
    const task = pendingForWallet
    const confirmed = receipt.data
    handled.current = confirmed.transactionHash
    let taskId: string | undefined
    if (confirmed.status === 'success') {
      for (const log of confirmed.logs) {
        if (log.address.toLowerCase() !== task.contract.toLowerCase()) continue
        try {
          const event = decodeEventLog({ abi: taskAbi, eventName: 'TaskCreated', data: log.data, topics: log.topics })
          if (event.args.owner.toLowerCase() !== task.owner.toLowerCase() || event.args.briefHash !== task.digest || event.args.isPublic !== task.brief.isPublic) continue
          taskId = event.args.taskId.toString()
          break
        } catch { /* Ignore other registry events in the receipt. */ }
      }
    }
    if (!taskId) {
      forgetPendingTask(task)
      setPending(undefined)
      setFailure(t.story.txFailed)
      return
    }
    let localSaved = false
    try {
      save(task.owner, { id: task.contract + ':' + taskId, title: task.brief.question, source: task.brief.source, createdAt: new Date().toISOString(),
        task: { id: taskId, contract: task.contract, hash: confirmed.transactionHash, salt: task.salt, brief: task.brief } })
      localSaved = true
      forgetPendingTask(task)
    } catch { /* Keep the pending record recoverable if local persistence becomes unavailable. */ }
    setPending(undefined)
    setSuccess({ id: taskId, contract: task.contract, owner: task.owner, localSaved })
    salt.current = ''
    void cache.invalidateQueries({ queryKey: ['research-metrics'] })
  }, [cache, pendingForWallet, receipt.data, save])

  async function submit() {
    if (!brief || !eligible || !owner || !client || !contract || chainId !== bsc.id || pendingForWallet || successForWallet || preparingRef.current || sending) return
    preparingRef.current = true
    setPreparing(true)
    setFailure('')
    salt.current ||= crypto.randomUUID()
    const intent = { owner, contract, brief, salt: salt.current, digest: taskCommitment(brief, salt.current) }
    try {
      const estimate = await quoteTask(client, contract, owner, intent.digest, brief.isPublic)
      const agenticRequest = connector?.id === agenticConnectorId
        ? JSON.stringify({ binanceChainId: bsc.id, from: owner, to: contract, value: '0',
          inputData: encodeFunctionData({ abi: taskAbi, functionName: 'createTask', args: estimate.args }) }, null, 2)
        : undefined
      openConfirm({ action: t.story.create, amount: '0', token: 'BNB', contract, network: bsc.name,
        gasEstimate: estimate.fee, closeOnSuccess: true, agenticRequest }, async (track, externalHash) => {
        setSending(true)
        try {
          const connected = getConnection(config)
          if (!connected.address || getAddress(connected.address) !== owner || connected.chainId !== bsc.id
            || connected.connector?.id !== connector?.id) throw new Error('Wallet changed')
          const hash = externalHash ?? await writeContract(config, {
            address: contract, abi: taskAbi, functionName: 'createTask', args: estimate.args, chainId: bsc.id, account: owner,
          })
          const task = { ...intent, hash }
          rememberPendingTask(task)
          setPending(task)
          track(hash, async () => {
            const confirmed = await cache.fetchQuery({ queryKey: ['research-task-receipt', hash], staleTime: Infinity,
              queryFn: () => client.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 35_000 }) })
            return confirmed.status === 'success' && confirmed.logs.some(log => {
              if (log.address.toLowerCase() !== contract.toLowerCase()) return false
              try {
                const event = decodeEventLog({ abi: taskAbi, eventName: 'TaskCreated', data: log.data, topics: log.topics })
                return event.args.owner.toLowerCase() === owner.toLowerCase() && event.args.briefHash === intent.digest && event.args.isPublic === brief.isPublic
              } catch { return false }
            })
          })
        } catch (error) { setFailure(t.story.walletFailed); throw error }
        finally { setSending(false) }
      })
    } catch { setFailure(t.story.feeFailed) }
    finally { preparingRef.current = false; setPreparing(false) }
  }

  const feeCurrent = quoted && JSON.stringify(quoted.brief) === briefKey
  return {
    contract, registry, submit, failure, pending: pendingForWallet, success: successForWallet, wrongChain: !!owner && chainId !== bsc.id,
    checkReceipt: () => void receipt.refetch(), receiptError: receipt.isError,
    busy: preparing || sending, fee: feeCurrent ? quote.data?.fee : undefined,
    feeError: feeCurrent && quote.isError, quoting: canQuote && !!brief && (!feeCurrent || quote.isFetching),
  }
}
