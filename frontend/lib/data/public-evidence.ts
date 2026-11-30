import { z } from 'zod'
import { date, hashSchema, taskIdSchema, walletSchema } from './catalog-schema'
import { evidenceDigest } from './source-evidence'

export const evidenceVersionNumber = taskIdSchema.refine(value => BigInt(value) <= BigInt(Number.MAX_SAFE_INTEGER))
const markdown = z.string().min(1).max(100_000)
export const publicEvidenceRecord = z.object({
  version: evidenceVersionNumber,
  transaction: hashSchema,
  digest: hashSchema,
  at: date,
  markdown,
})
export const shareEvidenceSchema = publicEvidenceRecord.pick({ version: true, transaction: true, markdown: true }).extend({
  owner: walletSchema,
  expires: z.number().int(),
  signature: z.string().regex(/^0x[0-9a-f]+$/i).max(4096),
})

export type PublicEvidenceRecord = z.infer<typeof publicEvidenceRecord>
export type ShareEvidence = z.infer<typeof shareEvidenceSchema>

export function shareEvidenceMessage(origin: string, registry: string, task: string, intent: Omit<ShareEvidence, 'signature'>) {
  return [
    'Glyphin: share evidence publicly', origin, registry.toLowerCase(), task, intent.version,
    intent.transaction, evidenceDigest(intent.markdown), intent.owner.toLowerCase(), String(intent.expires),
  ].join('\n')
}
