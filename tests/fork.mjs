import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createPublicClient, defineChain, getAddress, http, parseAbi, parseAbiItem, parseEther, zeroAddress } from 'viem'
import { AGENT_ID, artifact, deploy, identityAbi, kind } from '../scripts/deploy.mjs'

const rpc = 'http://127.0.0.1:8545'
const chain = defineChain({
  id: 31337, name: 'BNB Chain local fork', nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
})
const upstream = process.env.GLYPHIN_FORK_URL || 'https://bsc-rpc.publicnode.com'
const upstreamUrl = new URL(upstream)
if (upstreamUrl.protocol !== 'https:') throw new Error('HTTPS BNB Chain upstream required')
const transport = http(rpc, { retryCount: 0, timeout: 30_000 })
const live = createPublicClient({ transport: http(upstreamUrl, { retryCount: 1 }) })
const local = createPublicClient({ chain, transport })
const writeRPC = (method, ...params) => local.request({ method, params })
const feed = getAddress(process.env.GLYPHIN_FEED || '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE')
const feedAbi = parseAbi(['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'])
const uri = 'https://example.invalid/glyphin-fork-profile'
const proof = `0x${'aa'.repeat(32)}`
const keep = process.argv.includes('--preview')
let snapshot

async function discoverAgents() {
  if (process.env.GLYPHIN_FORK_HOLDERS) return process.env.GLYPHIN_FORK_HOLDERS.split(',').map(value => getAddress(value.trim()))
  const event = parseAbiItem('event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)')
  const metadata = await writeRPC('anvil_metadata')
  const forkedTip = BigInt(metadata.forkedNetwork.forkBlockNumber)
  const users = new Set()
  for (let offset = 0n; offset < 10_000n && users.size < 5; offset += 1000n) {
    const toBlock = forkedTip - offset
    const logs = await live.getLogs({ address: AGENT_ID, event, args: { from: zeroAddress }, fromBlock: toBlock - 999n, toBlock })
    for (const log of logs) if (log.args.to) users.add(log.args.to)
  }
  return [...users]
}

try {
  assert.equal(await local.getChainId(), 31337, 'Never send fork test calls to mainnet')
  assert.equal(await live.getChainId(), 56, 'Fork upstream must be BNB Smart Chain')
  snapshot = await writeRPC('evm_snapshot')
  const holders = await discoverAgents()
  if (holders.length < 5) throw new Error('Supply five public holders using GLYPHIN_FORK_HOLDERS')
  const [buyer, seller, juror1, juror2, juror3] = holders
  const { config, reader, accounts, write } = await deploy(chain, transport)
  const [admin, outsider] = accounts
  const read = (module, method, args = []) => reader.readContract({ address: config.contracts[module], abi: artifact(module).abi, functionName: method, args })
  const now = async () => (await reader.getBlock({ cacheTime: 0 })).timestamp
  const advance = async seconds => {
    await writeRPC('evm_increaseTime', seconds)
    await writeRPC('evm_mine')
  }
  for (const holder of [buyer, seller, juror1, juror2, juror3]) {
    assert.ok(await reader.readContract({ address: AGENT_ID, abi: identityAbi, functionName: 'balanceOf', args: [holder] }))
    await writeRPC('anvil_impersonateAccount', holder)
    await writeRPC('anvil_setBalance', holder, '0x56bc75e2d63100000')
    await write('PassportRegistry', 'register', [uri], holder)
  }
  await assert.rejects(write('PassportRegistry', 'register', [uri], buyer))
  await assert.rejects(write('PassportRegistry', 'register', [uri], outsider))
  await assert.rejects(write('CredentialHub', 'setIssuer', [outsider, kind('TOP_FORECASTER'), true], outsider))
  await write('PassportRegistry', 'update', [uri + '/2'], seller)

  const [observation, currentPrice,, cutoff] = await reader.readContract({ address: feed, abi: feedAbi, functionName: 'latestRoundData' })
  assert.ok(cutoff > 0n && currentPrice > 0n)
  // Replay the actual on-chain feed observation with a local clock before and after it.
  // The fork retains the real identity and feed bytecode/state throughout the test.
  await writeRPC('evm_setTime', Number(cutoff - 600n))
  await writeRPC('evm_mine')
  assert.ok(await now() < cutoff, 'Fork clock must allow historical replay')
  await write('League', 'open', ['Will the next feed update reach the reference?', cutoff, cutoff, 3600n, feed, currentPrice], admin)
  await write('League', 'forecast', [1n, 8200], seller)
  await assert.rejects(write('League', 'forecast', [1n, 8200], seller))
  await assert.rejects(write('League', 'claim', [1n], seller))
  await assert.rejects(write('League', 'resolve', [1n, observation], admin))
  await assert.rejects(write('Market', 'list', ['Credential-gated research', true], buyer))
  const price = parseEther('0.01')
  await write('Market', 'list', ['Credential-gated research', true], buyer, price)
  assert.equal(await read('Market', 'eligible', [1n, seller]), false)
  await assert.rejects(write('Market', 'accept', [1n], seller))

  await writeRPC('evm_setTime', Number(cutoff + 10n))
  await writeRPC('evm_mine')
  await write('League', 'resolve', [1n, observation], admin)
  assert.equal(await read('League', 'loss', [1n, seller]), 3_240_000n)
  await write('League', 'claim', [1n], seller)
  await assert.rejects(write('League', 'claim', [1n], seller))
  assert.equal(await read('Market', 'eligible', [1n, seller]), true)
  await write('Market', 'accept', [1n], seller)
  await write('Market', 'deliver', [1n, proof], seller)
  await assert.rejects(write('Market', 'approve', [1n], outsider))
  await write('Market', 'approve', [1n], buyer)
  await assert.rejects(write('Market', 'approve', [1n], buyer))
  assert.equal(await read('Market', 'withdrawable', [seller]), price)
  await write('Market', 'claimWork', [1n], seller)
  await assert.rejects(write('Market', 'claimWork', [1n], seller))
  await assert.rejects(write('WorkAccess', 'enter', [], buyer))
  await write('WorkAccess', 'enter', [], seller)
  await write('Market', 'withdraw', [], seller)
  await assert.rejects(write('Market', 'withdraw', [], seller))
  assert.equal(await read('Market', 'withdrawable', [seller]), 0n)

  await write('Court', 'setPanel', [[juror1, juror2, juror3]])
  await write('Market', 'offer', ['Single service call', price, true], seller)
  await write('Market', 'purchase', [1n, proof], buyer, price)
  await write('Market', 'deliver', [2n, proof], seller)
  await write('Market', 'dispute', [2n, proof], buyer)
  await assert.rejects(write('Court', 'vote', [2n, true], buyer))
  await write('Court', 'vote', [2n, true], juror1)
  await write('Court', 'vote', [2n, true], juror2)
  await assert.rejects(write('Court', 'finalize', [2n], outsider))

  const roundEnd = (await now()) + 600n
  await write('Rounds', 'open', [roundEnd], buyer, price)
  await write('Rounds', 'enter', [1n, 'Funding application'], seller)
  await write('Rounds', 'contribute', [1n, 1], buyer, price)
  await write('Rounds', 'contribute', [1n, 1], buyer, price)
  await write('Rounds', 'contribute', [1n, 1], juror1, price)
  assert.equal(await read('Rounds', 'contributions', [1n, 1, buyer]), price * 2n)
  await assert.rejects(write('Rounds', 'finalize', [1n], buyer))

  const policyEnd = (await now()) + 300n
  await write('PolicyVault', 'setPolicy', [seller, price, policyEnd], buyer)
  await assert.rejects(write('PolicyVault', 'transferTo', [seller], buyer, price + 1n))
  await write('PolicyVault', 'transferTo', [seller], buyer, price)
  await assert.rejects(write('PolicyVault', 'transferTo', [seller], buyer, 1n))

  await write('TrustGraph', 'vouch', [seller, proof], buyer, parseEther('0.001'))
  assert.ok(await read('TrustGraph', 'trustScore', [seller]))
  await write('TrustGraph', 'report', [buyer, proof], seller)
  await assert.rejects(write('TrustGraph', 'decide', [buyer, seller, true, proof], juror1))
  await assert.rejects(write('TrustGraph', 'enforceSlash', [buyer, seller], juror1))
  await write('TrustGraph', 'decide', [buyer, seller, true, proof], admin)
  await write('TrustGraph', 'enforceSlash', [buyer, seller], juror1)
  await assert.rejects(write('TrustGraph', 'enforceSlash', [buyer, seller], juror1))
  assert.equal(await read('TrustGraph', 'credit', [seller]), parseEther('0.001'))

  await advance(3 * 86400 + 10)
  await assert.rejects(write('League', 'forecast', [1n, 8200], juror1))
  await write('Court', 'finalize', [2n], outsider)
  await assert.rejects(write('Court', 'finalize', [2n], outsider))
  assert.equal(await read('Market', 'withdrawable', [seller]), price)
  await write('Rounds', 'finalize', [1n], buyer)
  await write('Rounds', 'claim', [1n, 1], seller)
  await assert.rejects(write('Rounds', 'claim', [1n, 1], seller))
  if (keep) {
    mkdirSync('public', { recursive: true })
    writeFileSync('public/deployment.local.json', JSON.stringify({ ...config, rpc, indexer: 'http://127.0.0.1:8787' }, null, 2))
  }
  console.log('Fork checks passed with real Agent ID balances and a replayed Chainlink observation.')
} catch (error) {
  console.error(error.shortMessage || error.message)
  if (error.details) console.error(error.details)
  process.exitCode = 1
} finally {
  if (snapshot && (!keep || process.exitCode)) await writeRPC('evm_revert', snapshot)
}
