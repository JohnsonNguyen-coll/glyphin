import type { EvidenceSnapshot } from './evidence'

export function compareSource(previous: EvidenceSnapshot, current: EvidenceSnapshot) {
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
