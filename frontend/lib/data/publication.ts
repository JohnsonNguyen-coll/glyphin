import { keccak256, stringToHex } from 'viem'
import { z } from 'zod'
import { hashSchema, taskIdSchema, url, walletSchema } from './catalog-schema'

export const reportDraftSchema = z.object({
  title: z.string().trim().min(1).max(160), teaser: z.string().trim().min(1).max(700),
  taskId: taskIdSchema, version: taskIdSchema.refine(value => BigInt(value) < 2n ** 64n),
  markdown: z.string().min(1).max(100000), sources: z.array(url).max(40),
  price: z.string().regex(/^\d{1,10}(?:\.\d{1,6})?$/).refine(value => Number(value) > 0),
  duration: z.number().int().min(1).max(365), category: z.string().trim().min(1).max(40),
  anchorTransaction: hashSchema.optional(),
})
export const publicationSchema = z.object({ id: hashSchema, draft: reportDraftSchema, address: walletSchema,
  expires: z.number().int(), signature: z.string().regex(/^0x[0-9a-f]+$/i).max(4096) })
export type ReportDraft = z.infer<typeof reportDraftSchema>
export function publishMessage(origin: string, draft: ReportDraft, id: string, address: string, expires: number) {
  return ['Glyphin publication', origin, id, address.toLowerCase(), keccak256(stringToHex(JSON.stringify(draft))), String(expires)].join('\n')
}
