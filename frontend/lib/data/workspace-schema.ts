import { z } from 'zod'
import { count, date, hashSchema, sourcesSchema } from './catalog-schema'

const content = z.object({
  summary: z.string().max(12000), findings: z.array(z.string().max(1600)).max(15),
  assumptions: z.array(z.string().max(1600)).max(15), changed: z.array(z.string().max(1600)).max(20),
  unclear: z.array(z.string().max(1600)).max(15), evidence: sourcesSchema,
  confidence: z.number().min(0).max(100).optional(),
  tools: z.array(z.object({ title: z.string().max(120), sources: sourcesSchema })).max(15).optional(),
})
export const manifestSchema = z.array(z.object({ version: count, body: z.string().max(150000) })).max(50)
export const workspaceVersion = z.object({
  version: count, at: date, transaction: hashSchema, digest: hashSchema,
  content: content.optional(), markdown: z.string().max(100_000).optional(),
})
export type WorkspaceVersion = z.infer<typeof workspaceVersion>
export const versionContent = content
