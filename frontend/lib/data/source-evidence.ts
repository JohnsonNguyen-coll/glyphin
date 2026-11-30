import { keccak256, stringToHex, type Address } from 'viem'
import { z } from 'zod'
import { date, hashSchema, taskIdSchema, url } from './catalog-schema'

export const sourceSnapshot = z.object({
  source: z.string(), url, title: z.string(), capturedAt: date, lastPostAt: date.nullable(),
  postCount: z.number().int().positive(), originalVersion: z.number().int().positive().nullable(),
  originalDigest: z.string().regex(/^[a-f0-9]{64}$/),
})
export type SourceSnapshot = z.infer<typeof sourceSnapshot>

const draftSchema = z.object({
  snapshot: sourceSnapshot,
  markdown: z.string().min(1).max(100_000),
  version: taskIdSchema.refine(value => BigInt(value) < 2n ** 64n),
  sources: z.array(url).max(8).optional(),
})
const submittedSchema = draftSchema.extend({ transaction: hashSchema })
const recordSchema = z.object({ pending: submittedSchema.optional(), versions: z.array(submittedSchema) })
export type SubmittedEvidence = z.infer<typeof submittedSchema>
export type EvidenceRecord = z.infer<typeof recordSchema>

export const sourceEvidenceKey = (owner: Address, contract: Address, task: string) =>
  ['source-evidence', owner.toLowerCase(), contract.toLowerCase(), task] as const

export function readSourceEvidence(key: ReturnType<typeof sourceEvidenceKey>): EvidenceRecord {
  const saved = localStorage.getItem(key.join(':'))
  return saved ? recordSchema.parse(JSON.parse(saved)) : { versions: [] }
}

export function saveSourceEvidence(key: ReturnType<typeof sourceEvidenceKey>, record: EvidenceRecord) {
  localStorage.setItem(key.join(':'), JSON.stringify(record))
}

export type SourceDiff = { key: string; previous: string | number | null; current: string | number | null }
export function compareSource(previous: SourceSnapshot, current: SourceSnapshot): SourceDiff[] {
  const fields = [
    ['Title', previous.title, current.title],
    ['Posts', previous.postCount, current.postCount],
    ['Last post', previous.lastPostAt, current.lastPostAt],
    ['Original post version', previous.originalVersion, current.originalVersion],
    ['Original post SHA-256', previous.originalDigest, current.originalDigest],
  ] as const
  return fields.filter(([, before, after]) => before !== after)
    .map(([key, before, after]) => ({ key, previous: before, current: after }))
}

export function sourceEvidenceMarkdown(snapshot: SourceSnapshot, baseline: SourceSnapshot | undefined, notes: string, openQuestions: string) {
  const changed = baseline ? compareSource(baseline, snapshot) : []
  return [
    '# ' + snapshot.title.replace(/\s+/g, ' ').trim(),
    '## Source observation',
    [
      '- Source: ' + snapshot.url,
      '- Checked at (UTC): ' + snapshot.capturedAt,
      '- Posts: ' + snapshot.postCount,
      '- Last post (UTC): ' + (snapshot.lastPostAt ?? 'Unavailable'),
      '- Original post version: ' + (snapshot.originalVersion ?? 'Unavailable'),
      '- Original post SHA-256: `' + snapshot.originalDigest + '`',
    ].join('\n'),
    ...(baseline ? ['## Changes since ' + baseline.capturedAt,
      changed.length ? changed.map(item => '- ' + item.key + ': ' + (item.previous ?? 'Unavailable') +
        ' → ' + (item.current ?? 'Unavailable')).join('\n') : 'No change in the captured source fields.'] : []),
    ...(notes.trim() ? ['## Reviewed findings', notes.trim()] : []),
    ...(openQuestions.trim() ? ['## Open questions', openQuestions.trim()] : []),
  ].join('\n\n')
}

export const evidenceDigest = (markdown: string) => keccak256(stringToHex(markdown))
