import { mkdirSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Address, Hex } from 'viem'
import { reportDraftSchema } from '../../frontend/lib/data/publication'
import { hashSchema, nonzeroWallet } from '../../frontend/lib/data/catalog-schema'
import { z } from 'zod'

const recordSchema = reportDraftSchema.extend({
  id: hashSchema, creator: nonzeroWallet, anchorDigest: hashSchema, anchorTransaction: hashSchema, updated: z.string().datetime(),
})
export type StoredReport = z.infer<typeof recordSchema>

type Payment = { key: Hex; report: Hex; payer: Address; firstAttempt: boolean; transaction?: Hex; expiresAt?: number }
let database: DatabaseSync | undefined

export function builtInReportStoreConfigured() {
  return !process.env.GLYPHIN_PRODUCT_API_URL && isAbsolute(process.env.GLYPHIN_REPORT_DB ?? '')
}

function store(registry: Address) {
  const path = process.env.GLYPHIN_REPORT_DB
  if (!path || !builtInReportStoreConfigured()) throw new Error('Report store is unavailable')
  if (!database) {
    mkdirSync(dirname(path), { recursive: true })
    const opened = new DatabaseSync(path)
    opened.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS reports (
        registry TEXT NOT NULL, id TEXT NOT NULL, updated TEXT NOT NULL, content TEXT NOT NULL,
        PRIMARY KEY (registry, id)
      );
      CREATE TABLE IF NOT EXISTS report_payments (
        registry TEXT NOT NULL, payment_key TEXT NOT NULL, report TEXT NOT NULL, payer TEXT NOT NULL,
        valid_until INTEGER NOT NULL, proof TEXT NOT NULL, transaction_hash TEXT, expires_at INTEGER,
        PRIMARY KEY (registry, payment_key)
      );
      CREATE INDEX IF NOT EXISTS report_access_lookup ON report_payments(registry, report, payer, expires_at);
    `)
    database = opened
  }
  return { db: database, namespace: registry.toLowerCase() }
}

export function saveReport(registry: Address, report: StoredReport) {
  const { db, namespace } = store(registry)
  const value = recordSchema.parse(report)
  db.prepare('INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)').run(namespace, value.id, value.updated, JSON.stringify(value))
  const saved = readReport(registry, value.id)
  return !!saved && JSON.stringify({ ...saved, updated: value.updated }) === JSON.stringify(value)
}

export function readReport(registry: Address, id: Hex) {
  const { db, namespace } = store(registry)
  const row = db.prepare('SELECT content FROM reports WHERE registry=? AND id=?').get(namespace, id)
  return row ? recordSchema.parse(JSON.parse(String(row.content))) : undefined
}

export function listReports(registry: Address) {
  const { db, namespace } = store(registry)
  return db.prepare('SELECT content FROM reports WHERE registry=? ORDER BY updated DESC, id DESC LIMIT 200')
    .all(namespace).map(row => recordSchema.parse(JSON.parse(String(row.content))))
}

export function reserveReportPayment(registry: Address, key: Hex, report: Hex, payer: Address, validUntil: number, proof: string): Payment | undefined {
  const { db, namespace } = store(registry)
  const now = Date.now()
  const inserted = db.prepare(`INSERT OR IGNORE INTO report_payments(registry,payment_key,report,payer,valid_until,proof)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM report_payments WHERE registry=? AND report=? AND payer=?
      AND (expires_at>? OR (expires_at IS NULL AND (transaction_hash IS NOT NULL OR valid_until>?))))`)
    .run(namespace, key, report, payer.toLowerCase(), validUntil, proof, namespace, report, payer.toLowerCase(), now, now - 120_000)
  const row = db.prepare('SELECT report,payer,transaction_hash,expires_at FROM report_payments WHERE registry=? AND payment_key=?')
    .get(namespace, key)
  if (!row || row.report !== report || row.payer !== payer.toLowerCase()) return
  return { key, report, payer, firstAttempt: inserted.changes === 1, transaction: row.transaction_hash ? hashSchema.parse(row.transaction_hash) : undefined,
    expiresAt: typeof row.expires_at === 'number' ? row.expires_at : undefined }
}

export function pendingReportPaymentProof(registry: Address, report: Hex, payer: Address) {
  const { db, namespace } = store(registry)
  const row = db.prepare(`SELECT proof FROM report_payments WHERE registry=? AND report=? AND payer=?
    AND transaction_hash IS NOT NULL AND expires_at IS NULL ORDER BY valid_until DESC LIMIT 1`)
    .get(namespace, report, payer.toLowerCase())
  return typeof row?.proof === 'string' ? row.proof : undefined
}

export function recordSettlementHash(registry: Address, payment: Hex, transaction: Hex) {
  const { db, namespace } = store(registry)
  return db.prepare('UPDATE report_payments SET transaction_hash=? WHERE registry=? AND payment_key=? AND (transaction_hash IS NULL OR transaction_hash=?)')
    .run(transaction, namespace, payment, transaction).changes === 1
}

export function forgetRejectedPayment(registry: Address, payment: Hex, confirmedReverted?: Hex) {
  const { db, namespace } = store(registry)
  db.prepare('DELETE FROM report_payments WHERE registry=? AND payment_key=? AND transaction_hash IS ?')
    .run(namespace, payment, confirmedReverted ?? null)
}

export function recordReportPayment(registry: Address, payment: Hex, transaction: Hex, expiresAt: number) {
  const { db, namespace } = store(registry)
  db.prepare(`UPDATE report_payments SET transaction_hash=?, expires_at=?, proof=''
    WHERE registry=? AND payment_key=? AND (transaction_hash IS NULL OR transaction_hash=?)`)
    .run(transaction, expiresAt, namespace, payment, transaction)
}

export function reportAccessActive(registry: Address, report: Hex, payer: Address, now = Date.now()) {
  const { db, namespace } = store(registry)
  return !!db.prepare('SELECT 1 FROM report_payments WHERE registry=? AND report=? AND payer=? AND expires_at>? LIMIT 1')
    .get(namespace, report, payer.toLowerCase(), now)
}

export function reportAccessExpired(registry: Address, report: Hex, payer: Address, now = Date.now()) {
  const { db, namespace } = store(registry)
  const row = db.prepare('SELECT MAX(expires_at) AS last_expiry FROM report_payments WHERE registry=? AND report=? AND payer=?')
    .get(namespace, report, payer.toLowerCase())
  return typeof row?.last_expiry === 'number' && row.last_expiry <= now
}
