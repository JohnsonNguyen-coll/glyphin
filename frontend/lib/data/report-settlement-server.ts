import { x402ExactPermit2ProxyABI } from '@x402/evm'
import { ARC_PAYMENT_NETWORK, ARC_USDC } from './network'
import { HTTPFacilitatorClient } from '@x402/core/server'
import { decodePaymentSignatureHeader, encodePaymentResponseHeader, encodePaymentSignatureHeader } from '@x402/core/http'
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types'
import { decodeFunctionData, encodeAbiParameters, getAddress, keccak256, parseAbiParameters, parseEventLogs, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'
import {
  forgetRejectedPayment, recordReportPayment,
  recordSettlementHash, reportAccessActive, reportPaymentStoreConfigured, reserveReportPayment,
} from '../../../backend/research/report-store'
import { registryActions } from '../contracts/registry'
import { chainReader, configuredIdentity } from './catalog-server'
import { hashSchema, nonzeroWallet } from './catalog-schema'
import { matchesReportPaymentNonce, permit2Authorization, permit2Address, permit2Matches, reportPaymentMethod, reportTokenAbi } from './report-payment'
import type { Hex } from 'viem'
import type { z } from 'zod'

type Permit = z.infer<typeof permit2Authorization>
export type SettlementReport = { id: Hex; creator: Address; duration: number }
const pending = new Map<string, Promise<Response>>()
const cache = { 'Cache-Control': 'no-store' }

function trustedEndpoint(value?: string) {
  if (!value) return
  const url = new URL(value)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol === 'https:' || url.protocol === 'http:' && loopback) && !url.username && !url.password && !url.hash) return url.href
}

export async function settlementConfig(registry: Address) {
  const facilitatorUrl = trustedEndpoint(process.env.GLYPHIN_ARC_X402_FACILITATOR)
  const spender = nonzeroWallet.safeParse(process.env.GLYPHIN_ARC_X402_PERMIT2_SPENDER)
  if (!facilitatorUrl || !spender.success || !reportPaymentStoreConfigured()) return
  const [identity, network, proxyPermit2] = await Promise.all([
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' }),
    chainReader.getChainId(),
    chainReader.readContract({ address: spender.data, abi: x402ExactPermit2ProxyABI, functionName: 'PERMIT2' }),
  ])
  if (network !== arcTestnet.id || getAddress(identity) !== configuredIdentity() || getAddress(proxyPermit2) !== permit2Address) return
  const token = process.env.GLYPHIN_ARC_X402_FACILITATOR_TOKEN
  const facilitator = new HTTPFacilitatorClient({ url: facilitatorUrl, timeoutMs: 15_000,
    createAuthHeaders: token ? async () => {
      const headers = { Authorization: 'Bearer ' + token }
      return { verify: headers, settle: headers, supported: headers }
    } : undefined,
  })
  const supported = await facilitator.getSupported()
  if (!supported.kinds.some(kind => kind.x402Version === 2 && kind.scheme === 'exact' && kind.network === ARC_PAYMENT_NETWORK)) return
  return { spender: getAddress(spender.data), facilitator }
}

export async function resumeReportEntitlement(registry: Address, report: SettlementReport, payer: Address, proof: string) {
  const payload = decodePaymentSignatureHeader(proof)
  const permit = permit2Authorization.parse(payload.payload.permit2Authorization)
  const config = await settlementConfig(registry)
  const method = reportPaymentMethod(payload.accepted.extra)
  if (config && payload.accepted.network === ARC_PAYMENT_NETWORK && getAddress(payload.accepted.asset) === ARC_USDC && method?.kind === 'permit2' && method.spender === config.spender && getAddress(permit.from) === getAddress(payer)
    && permit2Matches(permit, getAddress(payload.accepted.asset), report.creator, config.spender, payload.accepted.amount)) {
    await settleReportPayment(config, registry, report, payload.accepted, payload, permit)
  }
}

export function settleReportPayment(config: NonNullable<Awaited<ReturnType<typeof settlementConfig>>>, registry: Address,
  report: SettlementReport, offer: PaymentRequirements, payload: PaymentPayload, permit: Permit) {
  const payer = getAddress(permit.from)
  const paymentKey = keccak256(encodeAbiParameters(parseAbiParameters('address, uint256'), [payer, BigInt(permit.nonce)]))
  const id = registry + ':' + paymentKey
  const active = pending.get(id)
  if (active) return active.then(() => new Response(null, { status: 409, headers: cache }))
  const run = confirmPayment().finally(() => pending.delete(id))
  pending.set(id, run)
  return run

  function settled(hash: Hex) {
    return Response.json({ hash }, { headers: { ...cache, 'Payment-Response': encodePaymentResponseHeader({
      success: true, network: ARC_PAYMENT_NETWORK, transaction: hash, payer,
    }) } })
  }

  async function confirmPayment() {
    if (payer === getAddress(report.creator) || !matchesReportPaymentNonce(registry, report.id, BigInt(permit.nonce))) {
      return new Response(null, { status: 409 })
    }
    const now = BigInt(Math.floor(Date.now() / 1000))
    const validAfter = BigInt(permit.witness.validAfter)
    const deadline = BigInt(permit.deadline)
    if (deadline <= validAfter || validAfter > now + 30n || deadline - validAfter > BigInt(offer.maxTimeoutSeconds)
      || deadline > now + 930n) return new Response(null, { status: 400 })
    const slot = await reserveReportPayment(registry, paymentKey, report.id, payer, Number(deadline) * 1000,
      encodePaymentSignatureHeader({ ...payload, accepted: offer }))
    if (!slot) return new Response(null, { status: 409 })
    if (slot.transaction && slot.expiresAt) return settled(slot.transaction)

    let hash = slot.transaction
    if (!hash) {
      if (slot.firstAttempt) {
        if (await reportAccessActive(registry, report.id, payer) || deadline <= now) {
          await forgetRejectedPayment(registry, paymentKey)
          return new Response(null, { status: 409 })
        }
        const verified = await config.facilitator.verify(payload, offer)
        if (!verified.isValid || verified.payer?.toLowerCase() !== payer.toLowerCase()) {
          await forgetRejectedPayment(registry, paymentKey)
          return new Response(null, { status: 402 })
        }
      }
      const result = await config.facilitator.settle(payload, offer)
      const tx = hashSchema.safeParse(result.transaction)
      if (result.network !== ARC_PAYMENT_NETWORK || !tx.success || result.payer && result.payer.toLowerCase() !== payer.toLowerCase()
        || !result.success && result.errorReason !== 'settlement_pending') return new Response(null, { status: 502 })
      hash = tx.data
      if (!await recordSettlementHash(registry, paymentKey, hash)) return new Response(null, { status: 409 })
    }

    const receipt = await chainReader.waitForTransactionReceipt({ hash, confirmations: 1, timeout: 13_000 })
    if (receipt.status !== 'success') {
      await forgetRejectedPayment(registry, paymentKey, hash)
      return new Response(null, { status: 502 })
    }
    const transaction = await chainReader.getTransaction({ hash })
    if (!transaction.to || getAddress(transaction.to) !== config.spender) return new Response(null, { status: 502 })
    const call = decodeFunctionData({ abi: x402ExactPermit2ProxyABI, data: transaction.input })
    if (call.functionName !== 'settle') return new Response(null, { status: 502 })
    const [spent, owner, witness, signature] = call.args
    if (getAddress(owner) !== payer || getAddress(witness.to) !== getAddress(report.creator)
      || witness.validAfter !== BigInt(permit.witness.validAfter) || spent.deadline !== BigInt(permit.deadline)
      || spent.nonce !== BigInt(permit.nonce) || spent.permitted.amount !== BigInt(offer.amount)
      || getAddress(spent.permitted.token) !== getAddress(offer.asset) || signature.toLowerCase() !== String(payload.payload.signature).toLowerCase()) {
      return new Response(null, { status: 502 })
    }
    const transfer = parseEventLogs({ abi: reportTokenAbi, eventName: 'Transfer', logs: receipt.logs }).some(log =>
      getAddress(log.address) === getAddress(offer.asset) && getAddress(log.args.from) === payer
      && getAddress(log.args.to) === getAddress(report.creator) && log.args.value === BigInt(offer.amount))
    if (!transfer) return new Response(null, { status: 502 })

    const block = await chainReader.getBlock({ blockHash: receipt.blockHash })
    if (!await recordReportPayment(registry, paymentKey, hash, Number(block.timestamp) * 1000 + report.duration * 86_400_000)) {
      return new Response(null, { status: 409, headers: cache })
    }
    return settled(hash)
  }
}
