import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeFunctionData, keccak256, stringToHex, verifyMessage, verifyTypedData, type Address } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { OFFICIAL_AGENT_ID, abi, createGlyphin, deployment, modules } from '../../backend/sdk/index.js'
import { actions, parseAction } from '../src/actions.js'
import { parseStoredChat, resolveChatTurn, type ChatMessage } from '../lib/data/research-chat-store.js'
import { compareSource, evidenceDigest, sourceEvidenceMarkdown, type SourceSnapshot } from '../lib/data/source-evidence.js'
import { shareEvidenceMessage, shareEvidenceSchema } from '../lib/data/public-evidence.js'
import { monitorEnds, monitorMessage, updateMonitor } from '../../backend/research/monitor-model.js'
import { discoverNews } from '../../backend/research/news-discovery.js'
import type { NewsItem } from '../../backend/research/news.js'
import { completeWithOpenRouter, streamWithOpenRouter } from '../../backend/research/openrouter.js'
import { chatAccessCurrent, chatAccessDuration, chatAccessMessage } from '../lib/data/research-chat-access.js'
import { permit2Matches, permit2ReportMessage, reportPaymentMethod } from '../lib/data/report-payment.js'

const contracts = Object.fromEntries(modules.map((module, index) => [module, `0x${(index + 1).toString(16).padStart(40, '0')}`]))
const input = { chainId: 56, rpc: 'https://bsc-dataseed.bnbchain.org', startBlock: 1, agentID: OFFICIAL_AGENT_ID, contracts }

test('OpenRouter sends structured summary requests with the selected model', async context => {
  const schema = { type: 'object' }
  context.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, options?: RequestInit) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions')
    assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer test-key')
    const payload = JSON.parse(String(options?.body))
    assert.equal(payload.model, 'example/summary')
    assert.equal(payload.stream, false)
    assert.deepEqual(payload.response_format.json_schema.schema, schema)
    return Response.json({ choices: [{ message: { content: '{"bullets":[]}' } }] })
  })
  const result = await completeWithOpenRouter({ apiKey: 'test-key', model: 'example/summary' }, {
    messages: [{ role: 'user', content: 'Article text' }], maxTokens: 260, signal: AbortSignal.timeout(1000),
  }, schema)
  assert.equal(result, '{"bullets":[]}')
})

test('OpenRouter chat decodes split SSE chunks and rejects failed or interrupted streams', async context => {
  const config = { apiKey: 'test-key', model: 'example/chat' }
  const request = { messages: [{ role: 'user', content: 'Explain a liquidity pool' }] as const, maxTokens: 600 }
  const event = 'data: {"choices":[{"delta":{"content":"Chào"}}]}\r\n\r\n'
  const cases = [
    { chunks: [': OPENROUTER PROCESSING\r\n\r\n', event.slice(0, 26), event.slice(26), 'data: [DONE]\r\n\r\n'] },
    { chunks: [event, 'data: {"error":{"code":502}}\n\n'], failure: /stream failed/ },
    { chunks: [event], failure: /ended early/ },
  ]
  const transport = context.mock.method(globalThis, 'fetch')
  for (const { chunks, failure } of cases) {
    transport.mock.mockImplementationOnce(async (_url, options) => {
      const payload = JSON.parse(String(options?.body))
      assert.equal(payload.model, config.model)
      assert.equal(payload.stream, true)
      const stream = new ReadableStream({ start(controller) {
        const encoder = new TextEncoder()
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
        controller.close()
      } })
      return new Response(stream, { headers: { 'content-type': 'text/event-stream' } })
    })
    const body = await streamWithOpenRouter(config, { ...request, messages: [...request.messages], signal: AbortSignal.timeout(1000) })
    const text = new Response(body).text()
    if (failure) await assert.rejects(text, failure)
    else assert.equal(await text, 'Chào')
  }
})

test('USDC Permit2 checkout binds the exact token, seller, spender and amount', async () => {
  const buyer = privateKeyToAccount(generatePrivateKey())
  const seller = privateKeyToAccount(generatePrivateKey()).address
  const spender = privateKeyToAccount(generatePrivateKey()).address
  const asset = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d'
  const selected = reportPaymentMethod({ assetTransferMethod: 'permit2-exact', spenderAddress: spender })
  assert.deepEqual(selected, { kind: 'permit2', spender })
  assert.equal(reportPaymentMethod({ assetTransferMethod: 'permit2-exact' }), undefined)
  const authorization = {
    from: buyer.address, spender, nonce: '123', deadline: '1800000300',
    permitted: { token: asset, amount: '1000000000000000000' },
    witness: { to: seller, validAfter: '1800000000' },
  } as const
  assert.equal(permit2Matches(authorization, asset, seller, spender, authorization.permitted.amount), true)
  assert.equal(permit2Matches(authorization, asset, seller, spender, '2000000000000000000'), false)
  assert.equal(permit2Matches(authorization, asset, buyer.address, spender, authorization.permitted.amount), false)
  const message = permit2ReportMessage(authorization)
  const signature = await buyer.signTypedData(message)
  assert.equal(await verifyTypedData({ ...message, address: buyer.address, signature }), true)
  assert.equal(await verifyTypedData({ ...permit2ReportMessage({ ...authorization, spender: seller }), address: buyer.address, signature }), false)
})

test('news discovery recognizes English and Vietnamese weekly DeFi queries without including stale or unrelated coverage', () => {
  const article = (id: string, title: string, publishedAt: string, summary?: string): NewsItem => ({
    id, title, publishedAt, summary, source: 'Publisher', url: 'https://example.com/' + id, favicon: '',
    type: 'press', category: 'defi', summarizedByAI: false, tracking: null,
  })
  const stories = [
    article('older', 'Aave adjusts borrowing limits', '2026-11-04T00:00:00Z'),
    article('liquidity', 'A new liquidity pool opens', '2026-11-28T00:00:00Z'),
    article('other', 'Bitcoin price rises', '2026-11-29T00:00:00Z'),
    article('recent', 'Protocol updates its roadmap', '2026-11-29T00:00:00Z', 'The announcement names a new Uniswap integration.'),
  ]
  const now = Date.parse('2026-11-30T00:00:00Z')
  for (const question of ['What’s notable in DeFi this week?', 'Tuần này có gì đáng chú ý về DeFi?']) {
    const result = discoverNews(question, stories, now)
    assert.equal(result.window, '7d')
    assert.deepEqual(result.stories.map(story => story.id), ['recent', 'liquidity'])
  }
  assert.deepEqual(discoverNews('Solana this week', stories, now).stories, [])
  assert.equal(discoverNews('Latest crypto news', stories, now).stories.length, 4)
})

test('research chat authorization is scoped to the wallet, origin and expiry', async () => {
  const account = privateKeyToAccount(generatePrivateKey())
  const other = privateKeyToAccount(generatePrivateKey())
  const origin = 'https://example.com'
  const now = Date.parse('2026-11-30T00:00:00Z')
  const expires = now + chatAccessDuration
  const message = chatAccessMessage(origin, account.address, expires)
  const signature = await account.signMessage({ message })
  assert.equal(await verifyMessage({ address: account.address, message, signature }), true)
  assert.equal(await verifyMessage({ address: other.address, message, signature }), false)
  assert.equal(await verifyMessage({ address: account.address, message: chatAccessMessage('https://other.example', account.address, expires), signature }), false)
  assert.equal(await verifyMessage({ address: account.address, message: chatAccessMessage(origin, account.address, expires + 1000), signature }), false)
  assert.equal(chatAccessCurrent(expires, now), true)
  assert.equal(chatAccessCurrent(expires, expires), false)
  assert.equal(chatAccessCurrent(expires + 31_000, now), false)
})

test('research chat preserves legacy messages and replaces only the retried answer', () => {
  const older: ChatMessage = { id: 'q1', role: 'user', text: 'First question' }
  const previous: ChatMessage = { id: 'a1', role: 'assistant', text: 'Previous answer' }
  const pending: ChatMessage = { id: 'q2', role: 'user', text: 'Unanswered question', awaiting: true }
  const original = [older, previous, pending]
  assert.deepEqual(parseStoredChat(JSON.stringify(original)), { messages: original, draft: '' })
  const newReply: ChatMessage = { id: 'a2', role: 'assistant', text: 'Replacement answer' }
  const result = resolveChatTurn(original, older.id, newReply)
  assert.deepEqual(result, [{ ...older, awaiting: false }, newReply, pending])
  assert.deepEqual(parseStoredChat(JSON.stringify({ messages: result, draft: 'Unsent' })), { messages: result, draft: 'Unsent' })
})

test('deployment requires the official Agent ID and the expected network', () => {
  assert.equal(deployment(input).chainId, 56)
  assert.throws(() => deployment({ ...input, agentID: contracts.Market }), /official Agent ID/)
  assert.throws(() => deployment({ ...input, chainId: 97 }), /Unsupported chain/)
  assert.throws(() => deployment({ ...input, contracts: {} }), /PassportRegistry/)
})

test('a reviewed Market purchase encodes its hash and exact native value', () => {
  const form = new FormData()
  const proof = `0x${'12'.repeat(32)}`
  form.set('0', '2')
  form.set('1', proof)
  form.set('2', '0.025')
  const action = actions.market.find(action => action.method === 'purchase')!
  const { args, value } = parseAction(action, form)
  const api = createGlyphin(deployment(input))
  const preview = api.prepare('Market', 'purchase', args, OFFICIAL_AGENT_ID as Address, value)
  assert.equal(preview.chainId, 56)
  assert.equal(preview.to, contracts.Market)
  assert.equal(preview.value, 25_000_000_000_000_000n)
  assert.deepEqual(decodeFunctionData({ abi: abi.Market, data: preview.data }), {
    functionName: 'purchase', args: [2n, proof],
  })
})

test('forecast accepts exact basis points and rejects fractional over-precision', () => {
  const form = new FormData()
  form.set('0', '1')
  form.set('1', '82.55')
  assert.deepEqual(parseAction(actions.league[0], form), { args: [1n, 8255], value: 0n })
  form.set('1', '82.555')
  assert.throws(() => parseAction(actions.league[0], form), /Probability/)
})

test('evidence references enter calldata as hashes', () => {
  const action = actions.court.find(action => action.method === 'evidence')!
  const form = new FormData()
  const reference = 'https://example.test/evidence'
  form.set('0', '3')
  form.set('1', reference)
  assert.deepEqual(parseAction(action, form), { args: [3n, keccak256(stringToHex(reference))], value: 0n })
  form.set('1', '0x1234')
  assert.throws(() => parseAction(action, form), /32-byte hash/)
})

test('source evidence distinguishes source changes from the time of the check and anchors exact report text', () => {
  const first: SourceSnapshot = {
    source: 'Governance', url: 'https://example.test/t/1', title: 'Fee update', postCount: 2,
    capturedAt: '2026-11-26T00:00:00.000Z', lastPostAt: null,
    originalVersion: 1, originalDigest: '1'.repeat(64),
  }
  const same = { ...first, capturedAt: '2026-11-27T00:00:00.000Z' }
  assert.deepEqual(compareSource(first, same), [])
  const updated = { ...same, postCount: 3, originalDigest: '2'.repeat(64) }
  assert.deepEqual(compareSource(first, updated).map(item => item.key), ['Posts', 'Original post SHA-256'])
  const text = sourceEvidenceMarkdown(updated, first, 'Reviewed observation', 'What changed on-chain?')
  assert.match(text, /Posts: 2 → 3/)
  assert.match(text, /What changed on-chain/)
  assert.equal(evidenceDigest(text), keccak256(stringToHex(text)))
  assert.notEqual(evidenceDigest(text + '\n'), evidenceDigest(text))
})

test('sharing evidence signs the exact text for one task, version, transaction and origin', () => {
  const intent = shareEvidenceSchema.parse({
    owner: OFFICIAL_AGENT_ID, version: '1', transaction: '0x' + 'a'.repeat(64),
    markdown: '## Evidence\nOne verified source', expires: Date.now() + 180_000, signature: '0x1234',
  })
  const origin = 'https://glyphin.example'
  const message = shareEvidenceMessage(origin, contracts.Market, '42', intent)
  assert.notEqual(message, shareEvidenceMessage(origin, contracts.Market, '43', intent))
  assert.notEqual(message, shareEvidenceMessage(origin, contracts.Market, '42', { ...intent, markdown: intent.markdown + '\n' }))
  assert.notEqual(message, shareEvidenceMessage('https://another.example', contracts.Market, '42', intent))
  assert.ok(message.includes(intent.transaction))
  assert.ok(message.includes(evidenceDigest(intent.markdown)))
})

test('monitor keeps changed source observations and separates signing to start from signing to stop', () => {
  const checkedAt = Date.parse('2026-11-30T01:00:00Z')
  const source = 'https://governance.aave.com/t/1'
  const start = { action: 'start' as const, source, days: 7 as const, issued: checkedAt }
  assert.equal(monitorEnds({ ...start, owner: OFFICIAL_AGENT_ID }) - checkedAt, 7 * 86_400_000)
  assert.notEqual(
    monitorMessage('https://glyphin.example', contracts.Market, '1', OFFICIAL_AGENT_ID, start),
    monitorMessage('https://glyphin.example', contracts.Market, '1', OFFICIAL_AGENT_ID, { ...start, action: 'stop' }),
  )
  const first = { source: 'Aave Governance', url: source, title: 'Example', capturedAt: new Date(checkedAt).toISOString(),
    postCount: 1, lastPostAt: null, originalVersion: 1, originalDigest: 'a'.repeat(64) }
  const state = updateMonitor(undefined, checkedAt, first)
  const later = { ...first, capturedAt: new Date(checkedAt + 3600_000).toISOString() }
  assert.equal(updateMonitor(state, checkedAt + 3600_000, later).history.length, 1)
  assert.equal(updateMonitor(state, checkedAt + 3600_000, { ...later, postCount: 2 }).history.length, 2)
  assert.deepEqual(updateMonitor(state, checkedAt + 3600_000).history, state.history)
})
