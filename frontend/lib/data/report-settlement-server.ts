import { x402ExactPermit2ProxyABI } from '@x402/evm'
import { HTTPFacilitatorClient } from '@x402/core/server'
import { decodePaymentSignatureHeader, encodePaymentSignatureHeader } from '@x402/core/http'
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types'
import { createWalletClient, decodeFunctionData, encodeAbiParameters, getAddress, http, keccak256, parseAbiItem, parseAbiParameters, parseEventLogs, type Address } from 'viem'
import { bsc } from 'viem/chains'
import {
  builtInReportStoreConfigured, forgetRejectedPayment, pendingReportPaymentProof, readReport, recordReportPayment,
  recordSettlementHash, reportAccessActive, reserveReportPayment, type StoredReport,
} from '../../../backend/research/report-store'
import { registryActions } from '../contracts/registry'
import { chainReader } from './catalog-server'
import { hashSchema, nonzeroWallet } from './catalog-schema'
import { AGENT_ID_REGISTRY } from './network'
import { permit2Authorization, permit2Address, reportPaymentMethod, reportTokenAbi } from './report-payment'
import type { Hex } from 'viem'
import type { z } from 'zod'

type Permit = z.infer<typeof permit2Authorization>
const pending = new Map<string, Promise<Response>>()
const cache = { 'Cache-Control': 'no-store' }
const granted = parseAbiItem('event AccessGranted(bytes32 indexed reportId, address indexed buyer, bytes32 indexed paymentId)')

function trustedEndpoint(value?: string) {
  if (!value) return
  const url = new URL(value)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol === 'https:' || url.protocol === 'http:' && loopback) && !url.username && !url.password && !url.hash) return url.href
}

export async function settlementConfig(registry: Address) {
  const facilitatorUrl = trustedEndpoint(process.env.GLYPHIN_X402_FACILITATOR)
  const signerUrl = trustedEndpoint(process.env.GLYPHIN_SETTLEMENT_SIGNER_RPC)
  const spender = nonzeroWallet.safeParse(process.env.GLYPHIN_X402_PERMIT2_SPENDER)
  if (!facilitatorUrl || !signerUrl || !spender.success) return
  const signer = createWalletClient({ chain: bsc, transport: http(signerUrl, { timeout: 7000, retryCount: 0 }) })
  const [attestor, identity, network, signerNetwork, accounts, proxyPermit2] = await Promise.all([
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'settlementAttestor' }),
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' }),
    chainReader.getChainId(), signer.getChainId(), signer.getAddresses(),
    chainReader.readContract({ address: spender.data, abi: x402ExactPermit2ProxyABI, functionName: 'PERMIT2' }),
  ])
  if (network !== bsc.id || signerNetwork !== bsc.id || getAddress(identity) !== AGENT_ID_REGISTRY
    || getAddress(proxyPermit2) !== permit2Address || !accounts.some(account => getAddress(account) === getAddress(attestor))) return
  const token = process.env.GLYPHIN_X402_FACILITATOR_TOKEN
  const facilitator = new HTTPFacilitatorClient({ url: facilitatorUrl, timeoutMs: 15_000,
    createAuthHeaders: token ? async () => {
      const headers = { Authorization: 'Bearer ' + token }
      return { verify: headers, settle: headers, supported: headers }
    } : undefined,
  })
  return { attestor: getAddress(attestor), spender: getAddress(spender.data), signer, facilitator }
}

export async function resumeReportEntitlement(registry: Address, id: Hex, payer: Address) {
  if (!builtInReportStoreConfigured()) return
  const proof = pendingReportPaymentProof(registry, id, payer)
  if (!proof) return
  const payload = decodePaymentSignatureHeader(proof)
  const permit = permit2Authorization.parse(payload.payload.permit2Authorization)
  const report = readReport(registry, id)
  const config = await settlementConfig(registry)
  const method = reportPaymentMethod(payload.accepted.extra)
  if (report && config && method?.kind === 'permit2' && method.spender === config.spender && getAddress(permit.from) === getAddress(payer)) {
    await settleReportPayment(config, registry, report, payload.accepted, payload, permit)
  }
}

export function settleReportPayment(config: NonNullable<Awaited<ReturnType<typeof settlementConfig>>>, registry: Address,
  report: StoredReport, offer: PaymentRequirements, payload: PaymentPayload, permit: Permit) {
  const payer = getAddress(permit.from)
  const paymentKey = keccak256(encodeAbiParameters(parseAbiParameters('address, uint256'), [payer, BigInt(permit.nonce)]))
  const id = registry + ':' + paymentKey
  const active = pending.get(id)
  if (active) return active.then(() => new Response(null, { status: 409, headers: cache }))
  const run = confirmPayment().finally(() => pending.delete(id))
  pending.set(id, run)
  return run

  async function confirmPayment() {
    if (payer === getAddress(report.creator)) return new Response(null, { status: 409 })
    const now = BigInt(Math.floor(Date.now() / 1000))
    const validAfter = BigInt(permit.witness.validAfter)
    const deadline = BigInt(permit.deadline)
    if (deadline <= validAfter || validAfter > now + 30n || deadline - validAfter > BigInt(offer.maxTimeoutSeconds)
      || deadline > now + 930n) return new Response(null, { status: 400 })
    const slot = reserveReportPayment(registry, paymentKey, report.id, payer, Number(deadline) * 1000, encodePaymentSignatureHeader(payload))
    if (!slot) return new Response(null, { status: 409 })
    if (slot.transaction && slot.expiresAt) return Response.json({ hash: slot.transaction }, { headers: cache })

    let hash = slot.transaction
    if (!hash) {
      if (slot.firstAttempt) {
        if (reportAccessActive(registry, report.id, payer) || deadline <= now) {
          forgetRejectedPayment(registry, paymentKey)
          return new Response(null, { status: 409 })
        }
        const verified = await config.facilitator.verify(payload, offer)
        if (!verified.isValid || verified.payer?.toLowerCase() !== payer.toLowerCase()) {
          forgetRejectedPayment(registry, paymentKey)
          return new Response(null, { status: 402 })
        }
      }
      const result = await config.facilitator.settle(payload, offer)
      const tx = hashSchema.safeParse(result.transaction)
      if (result.network !== 'eip155:56' || !tx.success || result.payer && result.payer.toLowerCase() !== payer.toLowerCase()
        || !result.success && result.errorReason !== 'settlement_pending') return new Response(null, { status: 502 })
      hash = tx.data
      if (!recordSettlementHash(registry, paymentKey, hash)) return new Response(null, { status: 409 })
    }

    const receipt = await chainReader.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 13_000 })
    if (receipt.status !== 'success') {
      forgetRejectedPayment(registry, paymentKey, hash)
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

    const applied = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'usedPayments', args: [hash] })
    if (!applied) {
      const grant = await config.signer.writeContract({ address: registry, abi: registryActions, functionName: 'grantPaidAccess',
        args: [report.id, payer, hash], account: config.attestor })
      const grantReceipt = await chainReader.waitForTransactionReceipt({ hash: grant, confirmations: 2, timeout: 13_000 })
      if (grantReceipt.status !== 'success') return new Response(null, { status: 502 })
    } else {
      const tip = await chainReader.getBlockNumber()
      const fromBlock = tip > receipt.blockNumber + 1500n ? tip - 1500n : receipt.blockNumber
      const matches = await chainReader.getLogs({ address: registry, event: granted, args: { reportId: report.id, buyer: payer, paymentId: hash }, fromBlock, toBlock: tip })
      if (!matches.length) return new Response(null, { status: 409 })
    }
    const canRead = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'canReadReport', args: [report.id, payer, payer] })
    if (!canRead) return new Response(null, { status: 502 })
    const block = await chainReader.getBlock({ blockHash: receipt.blockHash })
    recordReportPayment(registry, paymentKey, hash, Number(block.timestamp) * 1000 + report.duration * 86_400_000)
    return Response.json({ hash }, { headers: cache })
  }
}
