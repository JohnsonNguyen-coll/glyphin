'use client'
import { ARC_PAYMENT_NETWORK, ARC_USDC } from './network'
import { useState } from 'react'
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from '@x402/core/http'
import { formatEther, getAddress, parseUnits, toHex, type Hex } from 'viem'
import { arcTestnet } from 'viem/chains'
import { useConfig, useConnection, usePublicClient, useWalletClient } from 'wagmi'
import { getConnection, writeContract } from 'wagmi/actions'
import { useTransactionConfirmation } from '@/components/transactions'
import { useResearchTaskRegistry } from './task-hooks'
import { reportReadMessage } from './report-access'
import { permit2Address, permit2ReportMessage, reportPaymentMethod, reportPaymentNonce, reportTokenAbi } from './report-payment'
import type { ReportCard } from './catalog-schema'
import type { Citation } from '@/components/ui/research-primitives'
import { t } from '@/locales'
import { reportCheckout } from '@/locales/report-checkout'

type Content = { markdown: string; sources: Citation[] }
const submitted = new Map<string, Hex>()
const signed = new Map<string, { proof: string; expires: number }>()

function rememberAuthorization(key: string, until: number) {
  try { localStorage.setItem('glyphin.x402.5042002.' + key, String(until)) } catch { /* In-memory protection is still active. */ }
}

function authorizationPending(key: string) {
  try { return Number(localStorage.getItem('glyphin.x402.5042002.' + key)) > Date.now() } catch { return false }
}

export function useReportAccess(report: ReportCard) {
  const { address } = useConnection()
  const wallet = useWalletClient({ chainId: arcTestnet.id })
  const config = useConfig()
  const publicClient = usePublicClient({ chainId: arcTestnet.id })
  const registry = useResearchTaskRegistry()
  const confirm = useTransactionConfirmation()
  const [unlocked, setUnlocked] = useState<{ owner: string; content: Content }>()
  const [working, setWorking] = useState(false)
  const [error, setError] = useState(false)
  const [expiredOwner, setExpiredOwner] = useState('')
  const [uncertainOwner, setUncertainOwner] = useState('')
  const key = address ? report.id + ':' + address.toLowerCase() : ''
  const [settling, setSettling] = useState(() => key ? submitted.get(key) : undefined)
  const contract = registry.data?.address

  async function read() {
    if (!address || !wallet.data || !contract) return
    setWorking(true); setError(false)
    try {
      const expires = Date.now() + 180000
      const signature = await wallet.data.signMessage({ account: address, message: reportReadMessage(location.origin, report.id, address, expires) })
      const response = await fetch('/api/report-content/' + report.id, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, expires, signature }) })
      if (!response.ok && response.status !== 410) throw new Error('Access unavailable')
      submitted.delete(key)
      signed.delete(key)
      rememberAuthorization(key, 0)
      setSettling(undefined)
      setUncertainOwner('')
      if (response.status === 410) { setExpiredOwner(key); return }
      setExpiredOwner('')
      setUnlocked({ owner: address, content: await response.json() })
    } catch { setError(true) }
    finally { setWorking(false) }
  }

  async function unlock() {
    if (!wallet.data || !address || !publicClient || !contract || working) return
    setWorking(true); setError(false)
    setExpiredOwner('')
    try {
      if (submitted.has(key)) { setSettling(submitted.get(key)); return }
      const previousSignature = signed.get(key)
      if (previousSignature && previousSignature.expires <= Date.now()) signed.delete(key)
      if (authorizationPending(key) && !signed.has(key)) { setUncertainOwner(key); return }
      const route = '/api/report-payment/' + report.id
      const response = await fetch(route + '?' + new URLSearchParams({ buyer: address }))
      if (response.ok && (await response.clone().json() as { owned?: boolean }).owned === true) { await read(); return }
      const header = response.headers.get('Payment-Required')
      if (response.status !== 402 || !header) throw new Error('Payment unavailable')
      const { price, decimals } = await response.json() as { price: string; decimals: number }
      const request = decodePaymentRequiredHeader(header)
      const offer = request.accepts[0]
      const method = reportPaymentMethod(offer?.extra)
      if (request.x402Version !== 2 || request.accepts.length !== 1 || offer.network !== ARC_PAYMENT_NETWORK || offer.scheme !== 'exact'
        || decimals !== 6 || getAddress(offer.asset) !== ARC_USDC || method?.kind !== 'permit2' || getAddress(offer.payTo) !== getAddress(report.creator) || price !== report.price
        || offer.amount !== parseUnits(price, decimals).toString()) throw new Error('Offer changed')
      const asset = getAddress(offer.asset)
      if (!signed.has(key)) {
        const allowance = await publicClient.readContract({ address: asset, abi: reportTokenAbi, functionName: 'allowance', args: [address, permit2Address] })
        if (allowance < BigInt(offer.amount)) {
          const approval = { address: asset, abi: reportTokenAbi, functionName: 'approve', args: [permit2Address, BigInt(offer.amount)],
            account: address, chainId: arcTestnet.id } as const
          const gas = await publicClient.estimateContractGas(approval)
          const gasPrice = await publicClient.getGasPrice()
          confirm({ action: reportCheckout.approve, amount: price, token: 'USDC', contract: asset, recipient: permit2Address,
            network: arcTestnet.name, gasEstimate: formatEther(gas * gasPrice) + ' USDC' }, async track => {
            const connected = getConnection(config)
            if (connected.address !== address || connected.chainId !== arcTestnet.id) throw new Error('Wallet changed')
            const hash = await writeContract(config, approval)
            track(hash, async () => (await publicClient.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 35_000 })).status === 'success')
          })
          return
        }
      }
      confirm({ action: t.product.unlock, amount: price, token: 'USDC', contract: getAddress(offer.asset), recipient: getAddress(offer.payTo), network: arcTestnet.name, gasEstimate: '0 USDC' }, async track => {
        const connected = getConnection(config)
        if (connected.address !== address || connected.chainId !== arcTestnet.id) throw new Error('Wallet changed')
        const cached = signed.get(key)
        let signature = cached && cached.expires > Date.now() ? cached.proof : undefined
        if (!signature) {
          const deadline = Math.floor(Date.now() / 1000) - 10 + offer.maxTimeoutSeconds
          const entropy = BigInt(toHex(crypto.getRandomValues(new Uint8Array(16))))
          const permit = {
            from: address, spender: method.spender, deadline: String(deadline), nonce: reportPaymentNonce(contract, report.id, entropy).toString(),
            permitted: { token: asset, amount: offer.amount }, witness: { to: getAddress(offer.payTo), validAfter: String(deadline - offer.maxTimeoutSeconds) },
          }
          const authorization = await wallet.data!.signTypedData({ ...permit2ReportMessage(permit), account: address })
          const payment = { x402Version: 2, resource: request.resource, accepted: offer, payload: { signature: authorization, permit2Authorization: permit } }
          signature = encodePaymentSignatureHeader(payment)
          signed.set(key, { proof: signature, expires: deadline * 1000 })
          rememberAuthorization(key, deadline * 1000)
        }
        const result = await fetch(route, { method: 'POST', headers: { 'Payment-Signature': signature } })
        if (!result.ok) throw new Error('Could not confirm settlement')
        const { hash } = await result.json() as { hash: Hex }
        submitted.set(key, hash); setSettling(hash)
        track(hash, async () => {
          const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 35000 })
          if (receipt.status !== 'success') { submitted.delete(key); signed.delete(key); rememberAuthorization(key, 0) }
          return receipt.status === 'success'
        })
      })
    } catch { setError(true) }
    finally { setWorking(false) }
  }
  return {
    content: unlocked?.owner === address ? unlocked?.content : undefined, error, working, read, unlock, uncertain: !!key && uncertainOwner === key,
    expired: !!key && expiredOwner === key,
    settling: key && submitted.has(key) ? settling || submitted.get(key) : undefined,
  }
}
