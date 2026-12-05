import { z } from 'zod'
import { isAddress, zeroAddress } from 'viem'

export const walletSchema = z.string().refine(isAddress).transform(value => value as `0x${string}`)
export const nonzeroWallet = walletSchema.refine(value => value.toLowerCase() !== zeroAddress)
export const hashSchema = z.string().regex(/^0x[a-f0-9]{64}$/i).transform(value => value.toLowerCase() as `0x${string}`)
export const taskIdSchema = z.string().regex(/^[1-9]\d{0,77}$/).refine(value => BigInt(value) < 2n ** 256n)
export const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
export const fraction = z.number().min(0).max(100)
export const date = z.string().datetime({ offset: true })
export const url = z.string().url().refine(value => /^https:\/\//i.test(value))
const name = z.string().regex(/^[^\s.]{1,63}\.ai$/iu)
const anchor = z.object({ digest: hashSchema, transaction: hashSchema })
export const taskSchema = z.object({
  id: taskIdSchema, contract: nonzeroWallet, owner: nonzeroWallet, name: name.nullish(), isPublic: z.literal(true),
  title: z.string().max(300).optional(), source: url.optional(), sourceLabel: z.string().max(140).optional(),
  prompt: z.string().max(1200).optional(), category: z.string().max(40).optional(),
  hypothesis: z.string().max(300).optional(), deadline: date.optional(), status: z.enum(['active','resolved','confirmed','refuted','expired','inconclusive']).optional(),
  followers: count.optional(), updated: date.optional(), accuracy: fraction.optional(), versions: count.optional(), latestUpdate: z.string().max(4000).optional(),
})
export const reportSchema = z.object({
  id: hashSchema, title: z.string().min(1).max(160), teaser: z.string().max(700), creator: nonzeroWallet,
  name: name.nullish(), accuracy: fraction.optional(), category: z.string().max(40), price: z.string().regex(/^\d{1,10}(?:\.\d{1,6})?$/),
  updated: date, unlocks: count.optional(), rating: z.number().min(0).max(5).optional(), anchor: anchor.optional(),
  checkout: z.boolean().optional(), accessWindow: z.boolean().optional(), accessDays: z.number().int().min(1).max(365).optional(),
})
const outcome = z.enum(['confirmed', 'refuted', 'inconclusive'])
export const analystSchema = z.object({
  address: nonzeroWallet, name: name.nullish(), joined: date.optional(), accuracy: fraction.optional(), resolved: count.optional(),
  active: count.optional(), pendingHypotheses: count.optional(), reports: count.optional(), followers: count.optional(), tier: z.string().max(65).optional(), nextTier: z.string().max(65).optional(),
  threshold: fraction.optional(), history: z.array(z.object({ date, accuracy: fraction })).max(200).optional(),
  outcomes: z.array(z.object({ result: outcome, count })).max(3).optional(), badges: z.array(z.string().max(60)).max(30).optional(),
  hypotheses: z.array(z.object({ claim: z.string().max(300), deadline: date, result: z.enum(['active', 'confirmed', 'refuted', 'inconclusive']),
    evidence: url.optional(), taskId: taskIdSchema.optional() })).max(100).optional(),
})
export const sourcesSchema = z.array(z.object({ source: z.string(), url, publishedAt: date.optional() })).max(40)
export type PublicTask = z.infer<typeof taskSchema>
export type ReportCard = z.infer<typeof reportSchema>
export type AnalystProfile = z.infer<typeof analystSchema>
