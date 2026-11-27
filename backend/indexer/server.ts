import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { decodeEventLog, type Abi, type Hex } from 'viem'
import { abi, modules, type Module } from '../sdk/index.js'
import { connect, stringify } from '../shared/runtime.js'

const api = await connect()
const confirmationDepth = api.config.local ? 0n : 15n
const start = BigInt(api.config.startBlock)
const namespace = `${api.config.chainId}-${api.config.contracts.PassportRegistry.toLowerCase()}`
const filename = `.glyphin/${namespace}.json`
type Event = { hash: Hex; index: number; block: string; module: Module; event: string; args: unknown }
type Checkpoint = { block: string; hash: Hex }
type State = { checkpoints: Checkpoint[]; events: Event[] }
const empty: State = { checkpoints: [], events: [] }
await mkdir('.glyphin', { recursive: true })
let state: State
try { state = JSON.parse(await readFile(filename, 'utf8')) }
catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  state = empty
}
let lastError = ''
const byAddress = new Map(modules.map(module => [api.config.contracts[module].toLowerCase(), module]))

async function save(next: State) {
  await writeFile(`${filename}.tmp`, stringify(next))
  await rename(`${filename}.tmp`, filename)
  state = next
}

async function refresh() {
  const head = await api.client.getBlockNumber({ cacheTime: 0 })
  if (head < confirmationDepth) return
  const end = head - confirmationDepth
  const checkpoints = [...state.checkpoints]
  while (checkpoints.length) {
    const last = checkpoints.at(-1)!
    const number = BigInt(last.block)
    const block = number <= end ? await api.client.getBlock({ blockNumber: number }) : undefined
    if (block?.hash === last.hash) break
    checkpoints.pop()
  }
  let at = checkpoints.length ? BigInt(checkpoints.at(-1)!.block) + 1n : start
  let events = state.events.filter(event => BigInt(event.block) < at)
  if (checkpoints.length !== state.checkpoints.length) await save({ checkpoints, events })
  while (at <= end) {
    const to = at + 399n < end ? at + 399n : end
    const before = await api.client.getBlock({ blockNumber: to })
    const logs = await api.client.getLogs({ address: Object.values(api.config.contracts), fromBlock: at, toBlock: to })
    const after = await api.client.getBlock({ blockNumber: to })
    if (before.hash !== after.hash) throw new Error('Chain changed during indexing. Retrying.')
    const batch: Event[] = []
    const keys = new Set<string>()
    for (const log of logs) {
      const key = `${log.transactionHash}:${log.logIndex}`
      const module = byAddress.get(log.address.toLowerCase())
      if (!module || keys.has(key)) continue
      keys.add(key)
      const decoded = decodeEventLog({ abi: abi[module] as Abi, data: log.data, topics: log.topics })
      if (!decoded.eventName) continue
      batch.push({
        hash: log.transactionHash, index: log.logIndex, block: String(log.blockNumber),
        module, event: decoded.eventName, args: decoded.args,
      })
    }
    if (!after.hash) throw new Error('Missing checkpoint hash')
    checkpoints.push({ block: String(to), hash: after.hash })
    events = [...events, ...batch]
    await save({ checkpoints: [...checkpoints], events })
    at = to + 1n
  }
}

async function poll() {
  try { await refresh(); lastError = '' }
  catch (error) { lastError = error instanceof Error ? error.message : String(error); console.error(lastError) }
  setTimeout(poll, 5_000)
}

const port = Number(process.env.GLYPHIN_INDEXER_PORT || 8787)
const origin = process.env.GLYPHIN_WEB_ORIGIN || 'http://localhost:5173'
createServer((request, response) => {
  const url = new URL(request.url || '/', 'http://localhost')
  response.setHeader('Content-Type', 'application/json')
  if (request.headers.origin === origin) response.setHeader('Access-Control-Allow-Origin', origin)
  if (request.method !== 'GET' || !['/events', '/health'].includes(url.pathname)) {
    response.writeHead(404).end(stringify({ error: 'Not found' }))
    return
  }
  const module = url.searchParams.get('module')
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit') || 30) || 30))
  const cursor = state.checkpoints.at(-1)?.block
  if (url.pathname === '/health') {
    response.writeHead(lastError ? 503 : 200).end(stringify({ cursor, lastError, confirmations: confirmationDepth }))
    return
  }
  const events = state.events.filter(event => !module || event.module === module).slice(-limit).reverse()
  response.end(stringify({ cursor, events }))
}).listen(port, '127.0.0.1', () => console.log(`Glyphin indexer at http://127.0.0.1:${port}`))
void poll()
