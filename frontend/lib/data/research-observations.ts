import { z } from 'zod'
import { date, url, walletSchema } from './catalog-schema'

export const marketSymbol = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,24}$/)
const decimal = z.string().regex(/^-?\d{1,32}(?:\.\d{1,20})?$/)

const spot = z.object({
  kind: z.literal('spot'), symbol: marketSymbol, source: url, checkedAt: date,
  openTime: date, closeTime: date, lastPrice: decimal, priceChangePercent: decimal,
  highPrice: decimal, lowPrice: decimal, quoteVolume: decimal,
})
const wallet = z.object({
  kind: z.literal('wallet'), address: walletSchema, source: url, checkedAt: date,
  block: z.string().regex(/^\d+$/), balance: decimal, nonce: z.number().int().nonnegative(),
})

export const researchObservation = z.discriminatedUnion('kind', [spot, wallet])
export type ResearchObservation = z.infer<typeof researchObservation>

export function observationMarkdown(item: ResearchObservation) {
  const check = '- Checked at (UTC): ' + item.checkedAt
  return item.kind === 'spot' ? [
    '## Binance Spot observation — ' + item.symbol,
    '- Source: ' + item.source,
    check,
    '- Rolling window (UTC): ' + item.openTime + ' to ' + item.closeTime,
    '- Last price: ' + item.lastPrice,
    '- Change: ' + item.priceChangePercent + '%',
    '- High / low: ' + item.highPrice + ' / ' + item.lowPrice,
    '- Quote volume: ' + item.quoteVolume,
  ].join('\n') : [
    '## Arc Testnet wallet observation',
    '- Address: ' + item.address,
    '- Source: ' + item.source,
    check,
    '- Observed block: ' + item.block,
    '- Native balance: ' + item.balance + ' USDC',
    '- Account nonce: ' + item.nonce,
  ].join('\n')
}
