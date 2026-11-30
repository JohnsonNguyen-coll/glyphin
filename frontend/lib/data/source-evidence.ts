import { keccak256, stringToHex, type Address } from 'viem'
import { z } from 'zod'
import { compareSource as compareDiscussion } from '../../../backend/research/source-diff'
import { date, hashSchema, taskIdSchema, url } from './catalog-schema'

const snapshotBase = z.object({
  source: z.string(), url, title: z.string(), capturedAt: date,
  originalDigest: z.string().regex(/^[a-f0-9]{64}$/),
})
const discussionSnapshot = snapshotBase.extend({
  postCount: z.number().int().positive(), originalVersion: z.number().int().positive().nullable(),
  lastPostAt: date.nullable(),
})
export const sourceSnapshot = z.union([snapshotBase.extend({ kind: z.literal('article'), publishedAt: date }), discussionSnapshot])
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

export function compareSource(previous: SourceSnapshot, current: SourceSnapshot) {
  if ('postCount' in previous && 'postCount' in current) return compareDiscussion(previous, current)
  const fields = [
    ['Title', previous.title, current.title],
    ['Published at', 'publishedAt' in previous ? previous.publishedAt : null, 'publishedAt' in current ? current.publishedAt : null],
    ['RSS metadata SHA-256', previous.originalDigest, current.originalDigest],
  ] as const
  return fields.filter(([, before, after]) => before !== after)
    .map(([key, before, after]) => ({ key, previous: before, current: after }))
}

export function sourceEvidenceMarkdown(snapshot: SourceSnapshot, baseline: SourceSnapshot | undefined, notes: string, openQuestions: string) {
  const changed = baseline ? compareSource(baseline, snapshot) : []
  const observation = 'postCount' in snapshot ? [
    '- Posts: ' + snapshot.postCount,
    '- Last post (UTC): ' + (snapshot.lastPostAt ?? 'Unavailable'),
    '- Original post version: ' + (snapshot.originalVersion ?? 'Unavailable'),
    '- Original post SHA-256: `' + snapshot.originalDigest + '`',
  ] : [
    '- Published at (UTC): ' + snapshot.publishedAt,
    '- RSS metadata SHA-256: `' + snapshot.originalDigest + '`',
    '- The hash covers the title, publication time and captured feed excerpt.',
  ]
  return [
    '# ' + snapshot.title.replace(/\s+/g, ' ').trim(),
    '## Source observation',
    [
      '- Source: ' + snapshot.url,
      '- Checked at (UTC): ' + snapshot.capturedAt,
      ...observation,
    ].join('\n'),
    ...(baseline ? ['## Changes since ' + baseline.capturedAt,
      changed.length ? changed.map(item => '- ' + item.key + ': ' + (item.previous ?? 'Unavailable') +
        ' → ' + (item.current ?? 'Unavailable')).join('\n') : 'No change in the captured source fields.'] : []),
    ...(notes.trim() ? ['## Reviewed findings', notes.trim()] : []),
    ...(openQuestions.trim() ? ['## Open questions', openQuestions.trim()] : []),
  ].join('\n\n')
}

export const evidenceDigest = (markdown: string) => keccak256(stringToHex(markdown))
