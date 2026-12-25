import { AnthropicResponseError, streamWithAnthropic } from '../../backend/research/anthropic.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { decodeFunctionData, keccak256, stringToHex, verifyMessage, verifyTypedData, type Address } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { OFFICIAL_AGENT_ID, abi, createGlyphin, deployment, modules } from '../../backend/sdk/index.js'
import { actions, parseAction } from '../src/actions.js'
import { parseStoredChat, queueTaskResearch, researchRunStatus, resolveChatTurn, takeTaskResearch, type ChatMessage } from '../lib/data/research-chat-store.js'
import { compareSource, evidenceDigest, sourceEvidenceMarkdown, type SourceSnapshot } from '../lib/data/source-evidence.js'
import { shareEvidenceMessage, shareEvidenceSchema } from '../lib/data/public-evidence.js'
import { discoverNews } from '../../backend/research/news-discovery.js'
import type { NewsItem } from '../../backend/research/news.js'
import { completeWithOpenRouter, streamWithOpenRouter } from '../../backend/research/openrouter.js'
import { chatAccessCurrent, chatAccessDuration, chatAccessMessage } from '../lib/data/research-chat-access.js'
import { agenticAccessData, agenticAccessSchema, agenticSigningRequest, parseAgenticSignature } from '../lib/data/agentic-access.js'
import { matchesReportPaymentNonce, permit2Matches, permit2ReportMessage, reportPaymentMethod, reportPaymentNonce } from '../lib/data/report-payment.js'
import { aaveProposalId, matchAaveProposals } from '../../backend/research/aave-governance.js'
import { abstractText, scholarlyQuery } from '../../backend/research/scholarly.js'

test('quantum research recognizes Vietnamese topics and reconstructs paper abstracts in order', () => {
  assert.equal(scholarlyQuery('Tìm bài nghiên cứu về sửa lỗi lượng tử'), 'quantum error correction')
  assert.equal(scholarlyQuery('What do recent papers say about quantum error correction?'), 'quantum error correction?')
  assert.equal(abstractText({ 'correction.': [2], quantum: [0], error: [1], ignored: [400] }), 'quantum error correction.')
})

test('Agentic Wallet signs the same research grant shown to the assistant', async () => {
  const wallet = privateKeyToAccount(generatePrivateKey())
  const origin = 'https://glyphin.xyz'
  const challenge = { address: wallet.address, nonce: keccak256(stringToHex('test challenge')),
    expires: Math.floor((Date.now() + chatAccessDuration) / 1000) * 1000 }
  const unsigned = JSON.parse(agenticSigningRequest(origin, challenge))
  assert.equal(unsigned.method, 'eth_signTypedData_v4')
  assert.equal(unsigned.params[0], wallet.address)
  const { types, ...data } = JSON.parse(unsigned.params[1])
  delete types.EIP712Domain
  const signature = await wallet.signTypedData({ ...data, types })
  const raw = signature.slice(2, -2)
  const recovery = signature.endsWith('1b') ? '00' : '01'
  assert.equal(parseAgenticSignature(signature.slice(2)), signature)
  assert.equal(parseAgenticSignature(raw, recovery), signature)
  assert.equal(parseAgenticSignature(JSON.stringify({ success: true, data: {
    status: 'COMPLETED', signature: raw, signatureRecovery: recovery,
  } })), signature)
  assert.equal(parseAgenticSignature(raw), undefined)
  assert.equal(parseAgenticSignature(JSON.stringify({ status: 'PENDING_CONFIRMATION', signature: raw,
    signatureRecovery: recovery })), undefined)
  const grant = agenticAccessSchema.parse({ ...challenge, signature })
  assert(await verifyTypedData({ ...agenticAccessData(origin, grant), ...grant }))
  assert(!await verifyTypedData({ ...agenticAccessData('https://other.example', grant), ...grant }))
  assert(!await verifyTypedData({ ...agenticAccessData(origin, { ...grant, nonce: keccak256(stringToHex('another challenge')) }), ...grant }))
  assert(!agenticAccessSchema.safeParse({ ...grant, expires: grant.expires + 1 }).success)
})

test('Aave lookups retain ambiguous proposals and accept explicit IDs', () => {
  const proposals = [{ id: 6, title: 'Aave v3 BNB Activation' }, { id: 17, title: 'Onboard fdUSD to Aave v3 on BNB chain' }]
  assert.deepEqual(matchAaveProposals('Đề xuất Aave đã được thực thi chưa?', proposals), [])
  assert.deepEqual(matchAaveProposals('Aave v3 BNB Activation executed?', proposals), [proposals[0]])
  assert.equal(matchAaveProposals('Aave BNB', proposals).length, 2)
  assert.equal(aaveProposalId('Đề xuất Aave #0 đã thực thi chưa?'), '0')
})

test('task research restores an interrupted reply and clears it when a retry succeeds', () => {
  const question: ChatMessage = { id: 'question', role: 'user', text: 'Was it executed?', awaiting: true }
  const answer: ChatMessage = { id: 'answer', role: 'assistant', text: 'Verified.' }
  assert.equal(researchRunStatus([]), 'ready')
  assert.equal(researchRunStatus([question], true), 'researching')
  assert.equal(researchRunStatus(parseStoredChat(JSON.stringify({ messages: [question] })).messages), 'failed')
  assert.equal(researchRunStatus(resolveChatTurn([question], question.id, answer)), 'completed')
})

const contracts = Object.fromEntries(modules.map((module, index) => [module, `0x${(index + 1).toString(16).padStart(40, '0')}`]))
const input = { chainId: 56, rpc: 'https://bsc-dataseed.bnbchain.org', startBlock: 1, agentID: OFFICIAL_AGENT_ID, contracts }

test('new task research is started once and only in its own workspace', () => {
  const existing = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const stored = new Map<string, string>()
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
  } })
  try {
    queueTaskResearch('task-42')
    assert.equal(takeTaskResearch('task-43'), false)
    assert.equal(takeTaskResearch('task-42'), true)
    assert.equal(takeTaskResearch('task-42'), false)
  } finally {
    if (existing) Object.defineProperty(globalThis, 'sessionStorage', existing)
    else Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})

test('a signed Permit2 nonce is scoped to one registry and report', () => {
  const registry = privateKeyToAccount(generatePrivateKey()).address
  const otherRegistry = privateKeyToAccount(generatePrivateKey()).address
  const id = keccak256(stringToHex('report'))
  const other = keccak256(stringToHex('different report'))
  const nonce = reportPaymentNonce(registry, id, 42n)
  assert.equal(matchesReportPaymentNonce(registry, id, nonce), true)
  assert.equal(matchesReportPaymentNonce(registry, other, nonce), false)
  assert.equal(matchesReportPaymentNonce(otherRegistry, id, nonce), false)
})

test('Supabase migration restricts report data and activates access only for a unique recorded payment', async () => {
  const db = new PGlite()
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
    await db.exec(await readFile(new URL('../../supabase/migrations/20261206000000_report_store.sql', import.meta.url), 'utf8'))
    const registry = '0x' + '1'.repeat(40), payer = '0x' + '2'.repeat(40), other = '0x' + '3'.repeat(40)
    const id = '0x' + 'a'.repeat(64), another = '0x' + 'b'.repeat(64)
    const key = '0x' + 'c'.repeat(64), otherKey = '0x' + 'd'.repeat(64), transaction = '0x' + 'e'.repeat(64)
    const now = Date.now(), expiry = now + 60_000
    const reserve = (paymentKey: string, report: string) => db.query<{ first_attempt: boolean }>(
      'select * from public.glyphin_reserve_report_payment($1,$2,$3,$4,$5,$6)', [registry, paymentKey, report, payer, now + 60_000, 'proof'])
    const record = async (paymentKey: string, until: number | null) => (await db.query<{ recorded: boolean }>(
      'select public.glyphin_record_report_payment($1,$2,$3,$4) as recorded', [registry, paymentKey, transaction, until])).rows[0].recorded
    const active = async (report: string, wallet: string, at: number) => (await db.query(
      'select 1 from public.glyphin_report_payments where registry=$1 and report=$2 and payer=$3 and expires_at>$4', [registry, report, wallet, at])).rows.length > 0

    await db.exec('set role anon')
    await assert.rejects(db.query('select content from public.glyphin_reports'), /permission denied/)
    await assert.rejects(reserve(key, id), /permission denied/)
    await db.exec('set role authenticated')
    await assert.rejects(record(key, expiry), /permission denied/)
    await db.exec('set role service_role')
    assert.equal((await reserve(key, id)).rows[0]?.first_attempt, true)
    assert.equal((await reserve(key, id)).rows[0]?.first_attempt, false)
    assert.equal((await reserve(otherKey, id)).rows.length, 0)
    assert.equal(await record(key, expiry), false)
    assert.equal(await record(key, null), true)
    assert.equal(await active(id, payer, now), false)
    assert.equal((await reserve(otherKey, another)).rows[0]?.first_attempt, true)
    assert.equal(await record(otherKey, null), false)
    assert.equal(await record(key, expiry), true)
    assert.equal(await record(key, expiry + 1), false)
    assert.equal(await active(id, payer, now), true)
    assert.equal(await active(id, other, now), false)
    assert.equal(await active(another, payer, now), false)
    assert.equal(await active(id, payer, expiry), false)
  } finally { await db.close() }
})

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

test('Arc USDC Permit2 checkout binds the chain, token, seller, spender and amount', async () => {
  const buyer = privateKeyToAccount(generatePrivateKey())
  const seller = privateKeyToAccount(generatePrivateKey()).address
  const spender = privateKeyToAccount(generatePrivateKey()).address
  const asset = '0x3600000000000000000000000000000000000000'
  const selected = reportPaymentMethod({ assetTransferMethod: 'permit2-exact', spenderAddress: spender })
  assert.deepEqual(selected, { kind: 'permit2', spender })
  assert.equal(reportPaymentMethod({ assetTransferMethod: 'permit2-exact' }), undefined)
  const authorization = {
    from: buyer.address, spender, nonce: '123', deadline: '1800000300',
    permitted: { token: asset, amount: '1000000' },
    witness: { to: seller, validAfter: '1800000000' },
  } as const
  assert.equal(permit2Matches(authorization, asset, seller, spender, authorization.permitted.amount), true)
  assert.equal(permit2Matches(authorization, asset, seller, spender, '2000000'), false)
  assert.equal(permit2Matches(authorization, asset, buyer.address, spender, authorization.permitted.amount), false)
  const message = permit2ReportMessage(authorization)
  assert.equal(message.domain.chainId, 5042002)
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


test('Claude research streams split text events through the direct Anthropic Messages API', async (context) => {
  const config = { apiKey: 'test-key', model: 'claude-haiku-4-5-20251001' }
  const input = { system: 'Research with citations.', messages: [{ role: 'user' as const, content: 'What is Arc?' }],
    maxTokens: 850, signal: AbortSignal.timeout(5000) }
  const stream = [
    'event: ping\ndata: {"type":"ping"}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Arc ',
    'Testnet"}}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n',
  ]
  const mocked = context.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages')
    assert.equal(new Headers(init?.headers).get('x-api-key'), config.apiKey)
    const payload = JSON.parse(String(init?.body))
    assert.deepEqual(payload, { model: config.model, system: input.system, messages: input.messages, max_tokens: 850, stream: true })
    return new Response(new ReadableStream({
      start(controller) {
        for (const chunk of stream) controller.enqueue(new TextEncoder().encode(chunk))
        controller.close()
      },
    }), { headers: { 'content-type': 'text/event-stream' } })
  })
  assert.equal(await new Response(await streamWithAnthropic(config, input)).text(), 'Arc Testnet')

  mocked.mock.mockImplementation(async () => new Response(null, { status: 401 }))
  await assert.rejects(streamWithAnthropic(config, input), error => error instanceof AnthropicResponseError && error.status === 401)
})
