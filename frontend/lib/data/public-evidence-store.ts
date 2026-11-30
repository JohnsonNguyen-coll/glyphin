import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Address } from 'viem'
import { evidenceDigest } from './source-evidence'
import { publicEvidenceRecord, type PublicEvidenceRecord } from './public-evidence'

const directory = (registry: Address, task: string) =>
  resolve(process.env.GLYPHIN_PUBLIC_EVIDENCE_DIR || '.glyphin/public-evidence', registry.toLowerCase(), task)

export async function savePublicEvidence(registry: Address, task: string, record: PublicEvidenceRecord) {
  const root = directory(registry, task)
  await mkdir(root, { recursive: true })
  const temporary = join(root, randomUUID() + '.tmp')
  try {
    await writeFile(temporary, JSON.stringify(record), { flag: 'wx' })
    await rename(temporary, join(root, record.version + '.json'))
  } finally {
    await unlink(temporary).catch(() => undefined)
  }
}

export async function readPublicEvidence(registry: Address, task: string) {
  const root = directory(registry, task)
  const names = await readdir(root).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  })
  const latest = names.filter(name => /^[1-9]\d{0,15}\.json$/.test(name))
    .sort((a, b) => Number(b.slice(0, -5)) - Number(a.slice(0, -5))).slice(0, 12)
  const records = await Promise.allSettled(latest.map(async name => {
    const saved = publicEvidenceRecord.parse(JSON.parse(await readFile(join(root, name), 'utf8')))
    if (name !== saved.version + '.json' || evidenceDigest(saved.markdown) !== saved.digest) throw new Error('Invalid evidence record')
    return saved
  }))
  return records.flatMap(item => item.status === 'fulfilled' ? [item.value] : [])
}
