import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeFunctionData, keccak256, stringToHex, type Address } from 'viem'
import { OFFICIAL_AGENT_ID, abi, createGlyphin, deployment, modules } from '../../backend/sdk/index.js'
import { actions, parseAction } from '../src/actions.js'

const contracts = Object.fromEntries(modules.map((module, index) => [module, `0x${(index + 1).toString(16).padStart(40, '0')}`]))
const input = { chainId: 56, rpc: 'https://bsc-dataseed.bnbchain.org', startBlock: 1, agentID: OFFICIAL_AGENT_ID, contracts }

test('deployment requires the official Agent ID and the expected network', () => {
  assert.equal(deployment(input).local, false)
  assert.throws(() => deployment({ ...input, agentID: contracts.Market }), /official Agent ID/)
  assert.throws(() => deployment({ ...input, chainId: 31337 }), /loopback/)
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
