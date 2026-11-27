import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { getAddress, isAddress } from 'viem'
import { z } from 'zod'
import { COMPLETED_WORK, TOP_FORECASTER } from '../sdk/index.js'
import { connect, stringify } from '../shared/runtime.js'

const api = await connect()
const server = new McpServer({ name: 'glyphin', version: '0.1.0' })
const address = z.string().refine(value => isAddress(value), 'Invalid address').transform(value => getAddress(value))
const id = z.string().regex(/^[1-9]\d{0,17}$/).transform(BigInt)
const response = (value: unknown) => ({ content: [{ type: 'text' as const, text: stringify(value) }] })

server.registerTool('glyphin_profile', {
  description: 'Read a selected public Glyphin profile by address, including Agent ID eligibility, trust and credentials.',
  inputSchema: { address },
}, async ({ address: holder }) => {
  const [agent, profile, metadata, trustScore, topForecaster, completedWork] = await Promise.all([
    api.isAgent(holder), api.isProfile(holder), api.read('PassportRegistry', 'metadata', [holder]), api.trustScore(holder),
    api.hasCredential(holder, TOP_FORECASTER, api.config.contracts.League),
    api.hasCredential(holder, COMPLETED_WORK, api.config.contracts.Market),
  ])
  return response({ holder, agent, profile, metadata, trustScore, topForecaster, completedWork })
})

server.registerTool('glyphin_record', {
  description: 'Read a League round, Market brief, Court dispute or Rounds funding round by on-chain record ID.',
  inputSchema: { app: z.enum(['league', 'market', 'court', 'rounds']), id },
}, async ({ app, id: record }) => {
  const source = {
    league: ['League', 'rounds'], market: ['Market', 'listings'],
    court: ['Court', 'cases'], rounds: ['Rounds', 'rounds'],
  } as const
  const [module, method] = source[app]
  return response({ app, id: record, data: await api.read(module, method, [record]) })
})

server.registerTool('glyphin_find_work', {
  description: 'Find active work among the latest 25 listings and return on-chain eligibility for a selected wallet.',
  inputSchema: { address },
}, async ({ address: holder }) => {
  const count = await api.read('Market', 'listingCount') as bigint
  const listings = await Promise.all(Array.from({ length: Number(count > 25n ? 25n : count) }, async (_, index) => {
    const record = count - BigInt(index)
    const [buyer, brief, price, gated, active] = await api.read('Market', 'listings', [record]) as [string, string, bigint, boolean, boolean]
    if (!active) return null
    return { id: record, buyer, brief, priceWei: price, gated, eligible: await api.read('Market', 'eligible', [record, holder]) }
  }))
  return response(listings.filter(Boolean))
})

const request = z.discriminatedUnion('action', [
  z.object({ action: z.literal('register'), metadataURI: z.string().regex(/^(https:\/\/|ipfs:\/\/)/).refine(uri => Buffer.byteLength(uri) <= 256) }),
  z.object({ action: z.literal('forecast'), id, probabilityBps: z.number().int().min(0).max(10_000) }),
  z.object({ action: z.literal('accept'), id }),
])

server.registerTool('glyphin_prepare', {
  description: 'Simulate and return an unsigned Glyphin request. The wallet holder reviews and confirms in their wallet.',
  inputSchema: { address, request },
}, async ({ address: holder, request: input }) => {
  const draft = input.action === 'register'
    ? api.prepare('PassportRegistry', 'register', [input.metadataURI], holder)
    : input.action === 'forecast'
      ? api.prepare('League', 'forecast', [input.id, input.probabilityBps], holder)
      : api.prepare('Market', 'accept', [input.id], holder)
  try {
    await api.client.call({ account: holder, to: draft.to, data: draft.data, value: draft.value })
    return response({ action: input.action, params: input, ...draft, nativeCurrency: 'BNB', userConfirmationRequired: true })
  } catch (error) {
    return { ...response({ message: (error as { shortMessage?: string }).shortMessage || String(error) }), isError: true }
  }
})

await server.connect(new StdioServerTransport())
