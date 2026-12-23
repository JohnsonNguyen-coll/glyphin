import type { Address, Hex } from 'viem'
import { z } from 'zod'
import { reportDraftSchema } from '../../frontend/lib/data/publication'
import { hashSchema, nonzeroWallet } from '../../frontend/lib/data/catalog-schema'

const recordSchema = reportDraftSchema.extend({
  id: hashSchema, creator: nonzeroWallet, anchorDigest: hashSchema, anchorTransaction: hashSchema, updated: z.string().datetime(),
})
export type StoredReport = z.infer<typeof recordSchema>

const reservations = z.array(z.object({ first_attempt: z.boolean(), transaction_hash: hashSchema.nullable(), expires_at: z.number().nullable() }))
const reports = z.array(z.object({ content: recordSchema }))
const paymentRows = z.array(z.object({ payment_key: hashSchema }))
const paymentProofs = z.array(z.object({ proof: z.string() }))
const reportTable = 'glyphin_reports'
const paymentTable = 'glyphin_report_payments'

function supabaseConfig() {
  const value = process.env.SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SECRET_KEY?.trim()
  const url = value ? URL.parse(value) : null
  if (!url || !key?.startsWith('sb_secret_') || url.protocol !== 'https:' || url.username || url.password
    || url.search || url.hash || url.pathname !== '/') return
  return { url, key }
}

export function reportPaymentStoreConfigured() { return !!supabaseConfig() }
export function builtInReportStoreConfigured() { return !process.env.GLYPHIN_ARC_PRODUCT_API_URL && reportPaymentStoreConfigured() }

async function dataRequest(path: string, query: Record<string, string> = {}, init?: RequestInit) {
  const config = supabaseConfig()
  if (!config) throw new Error('Supabase report store is unavailable')
  const endpoint = new URL('/rest/v1/' + path, config.url)
  endpoint.search = new URLSearchParams(query).toString()
  const headers = new Headers(init?.headers)
  headers.set('apikey', config.key)
  if (init?.body) headers.set('Content-Type', 'application/json')
  return fetch(endpoint, { ...init, headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(9000) })
}

async function checked(response: Response) {
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`Supabase report store returned HTTP ${response.status}`)
  }
  return response
}

const equal = (value: string) => 'eq.' + value.toLowerCase()
const registryQuery = (registry: Address) => ({ registry: equal(registry) })
const paymentQuery = (registry: Address, key: Hex) => ({ ...registryQuery(registry), payment_key: equal(key) })
const buyerQuery = (registry: Address, report: Hex, payer: Address) => ({ ...registryQuery(registry), report: equal(report), payer: equal(payer) })

export async function saveReport(registry: Address, report: StoredReport) {
  const value = recordSchema.parse(report)
  const response = await checked(await dataRequest(reportTable, { on_conflict: 'registry,id' }, {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ registry: registry.toLowerCase(), id: value.id, updated: value.updated, content: value }),
  }))
  await response.body?.cancel()
  const saved = await readReport(registry, value.id)
  return !!saved && JSON.stringify({ ...saved, updated: value.updated }) === JSON.stringify(value)
}

export async function readReport(registry: Address, id: Hex) {
  const response = await checked(await dataRequest(reportTable, { ...registryQuery(registry), id: equal(id), select: 'content', limit: '1' }))
  return reports.parse(await response.json())[0]?.content
}

export async function listReports(registry: Address) {
  const response = await checked(await dataRequest(reportTable, { ...registryQuery(registry), select: 'content', order: 'updated.desc,id.desc', limit: '200' }))
  return reports.parse(await response.json()).map(row => row.content)
}

export async function reserveReportPayment(registry: Address, key: Hex, report: Hex, payer: Address, validUntil: number, proof: string) {
  const response = await checked(await dataRequest('rpc/glyphin_reserve_report_payment', {}, {
    method: 'POST', body: JSON.stringify({ p_registry: registry.toLowerCase(), p_key: key, p_report: report.toLowerCase(),
      p_payer: payer.toLowerCase(), p_valid_until: validUntil, p_proof: proof }),
  }))
  const row = reservations.parse(await response.json())[0]
  if (row) return { firstAttempt: row.first_attempt, transaction: row.transaction_hash, expiresAt: row.expires_at }
}

export async function pendingReportPaymentProof(registry: Address, report: Hex, payer: Address) {
  const response = await checked(await dataRequest(paymentTable, { ...buyerQuery(registry, report, payer), transaction_hash: 'not.is.null',
    expires_at: 'is.null', select: 'proof', order: 'valid_until.desc', limit: '1' }))
  return paymentProofs.parse(await response.json())[0]?.proof
}

async function recordPayment(registry: Address, payment: Hex, transaction: Hex, expiresAt: number | null) {
  const response = await checked(await dataRequest('rpc/glyphin_record_report_payment', {}, {
    method: 'POST', body: JSON.stringify({ p_registry: registry.toLowerCase(), p_key: payment.toLowerCase(),
      p_hash: transaction.toLowerCase(), p_expiry: expiresAt }),
  }))
  return z.boolean().parse(await response.json())
}

export const recordSettlementHash = (registry: Address, payment: Hex, transaction: Hex) => recordPayment(registry, payment, transaction, null)

export async function forgetRejectedPayment(registry: Address, payment: Hex, confirmedReverted?: Hex) {
  const response = await checked(await dataRequest(paymentTable, {
    ...paymentQuery(registry, payment), expires_at: 'is.null', transaction_hash: confirmedReverted ? equal(confirmedReverted) : 'is.null',
  }, { method: 'DELETE' }))
  await response.body?.cancel()
}

export const recordReportPayment = (registry: Address, payment: Hex, transaction: Hex, expiresAt: number) => recordPayment(registry, payment, transaction, expiresAt)

export async function reportAccessActive(registry: Address, report: Hex, payer: Address, now = Date.now()) {
  const response = await checked(await dataRequest(paymentTable, { ...buyerQuery(registry, report, payer), expires_at: 'gt.' + now,
    select: 'payment_key', limit: '1' }))
  return paymentRows.parse(await response.json()).length > 0
}

export async function reportAccessExpired(registry: Address, report: Hex, payer: Address, now = Date.now()) {
  const response = await checked(await dataRequest(paymentTable, { ...buyerQuery(registry, report, payer), expires_at: 'not.is.null',
    select: 'expires_at', order: 'expires_at.desc', limit: '1' }))
  const latest = z.array(z.object({ expires_at: z.number() })).parse(await response.json())[0]
  return !!latest && latest.expires_at <= now
}
