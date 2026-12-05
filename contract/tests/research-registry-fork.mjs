import assert from 'node:assert/strict'
import {
  createPublicClient, createWalletClient, defineChain, getAddress, http, parseAbiItem, zeroAddress,
} from 'viem'
import { AGENT_ID, artifact, identityAbi, kind } from '../scripts/deploy.mjs'

const rpc = 'http://127.0.0.1:8545'
const chain = defineChain({
  id: 31337, name: 'Local BNB Chain fork', nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
})
const upstream = new URL(process.env.GLYPHIN_FORK_URL || 'https://bsc-rpc.publicnode.com')
if (upstream.protocol !== 'https:') throw new Error('HTTPS BNB Chain upstream required')
const live = createPublicClient({ transport: http(upstream, { timeout: 10_000, retryCount: 0 }) })
const transport = http(rpc, { timeout: 25_000, retryCount: 0 })
const reader = createPublicClient({ chain, transport })
const wallet = createWalletClient({ chain, transport })
const fork = (method, params = []) => reader.request({ method, params })
const identityBalance = account => reader.readContract({
  address: AGENT_ID, abi: identityAbi, functionName: 'balanceOf', args: [account],
})

async function findHolders(forkBlock) {
  const transfer = parseAbiItem('event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)')
  const holders = new Set()
  const configured = process.env.GLYPHIN_FORK_HOLDERS
  if (configured) {
    for (const entry of configured.split(',')) {
      const holder = getAddress(entry.trim())
      if (await identityBalance(holder) > 0n) holders.add(holder)
    }
  }
  for (let offset = 0n; offset < 10_000n && holders.size < 2; offset += 500n) {
    const toBlock = forkBlock - offset
    const logs = await live.getLogs({ address: AGENT_ID, event: transfer, args: { from: zeroAddress },
      fromBlock: toBlock - 499n, toBlock })
    const candidates = [...new Set(logs.map(log => log.args.to).filter(Boolean))]
    for (const candidate of candidates) {
      const holder = getAddress(candidate)
      if (await identityBalance(holder) > 0n) holders.add(holder)
      if (holders.size === 2) break
    }
  }
  assert.ok(holders.size >= 2, 'Supply two Agent ID holders on this fork via GLYPHIN_FORK_HOLDERS')
  return [...holders]
}

assert.equal(await reader.getChainId(), 31337, 'Contract tests are restricted to the local fork')
assert.equal(await live.getChainId(), 56, 'Expected BNB Smart Chain upstream')
const metadata = await fork('anvil_metadata')
assert.ok(metadata.forkedNetwork?.forkBlockNumber, 'Start the Anvil fork before testing')
const snapshot = await fork('evm_snapshot')
try {
  const [seller, buyer] = await findHolders(BigInt(metadata.forkedNetwork.forkBlockNumber))
  const [attestor, delegate, reviewer] = await wallet.getAddresses()
  assert.equal(await identityBalance(delegate), 0n, 'Expected a local account without Agent ID')
  for (const holder of [seller, buyer]) {
    await fork('anvil_impersonateAccount', [holder])
    await fork('anvil_setBalance', [holder, '0x56bc75e2d63100000'])
  }
  const { abi, bytecode } = artifact('ResearchRegistry')
  const deployment = await wallet.deployContract({ account: attestor, abi, bytecode, args: [AGENT_ID, attestor, reviewer] })
  const deployed = await reader.waitForTransactionReceipt({ hash: deployment })
  assert.equal(deployed.status, 'success')
  const address = deployed.contractAddress
  assert.ok(address)
  const read = (functionName, args = []) => reader.readContract({ address, abi, functionName, args })
  const simulate = (account, functionName, args) => reader.simulateContract({ address, abi, functionName, args, account })
  async function write(account, functionName, args) {
    const { request, result } = await simulate(account, functionName, args)
    const receipt = await reader.waitForTransactionReceipt({ hash: await wallet.writeContract(request) })
    assert.equal(receipt.status, 'success', functionName)
    return result
  }

  const brief = kind('Glyphin fork research brief')
  await assert.rejects(simulate(delegate, 'createTask', [brief, true, zeroAddress]), /Agent ID required/)
  const publicTask = await write(seller, 'createTask', [brief, true, zeroAddress])
  const privateTask = await write(seller, 'createTask', [brief, false, zeroAddress])
  await assert.rejects(simulate(buyer, 'setFollow', [privateTask, true]), /Public task required/)
  await write(buyer, 'setFollow', [publicTask, true])
  assert.equal(await read('follows', [publicTask, buyer]), true)
  await write(buyer, 'setFollow', [publicTask, false])
  assert.equal(await read('follows', [publicTask, buyer]), false)

  const digest = kind('Glyphin fork research evidence')
  await write(seller, 'anchorEvidence', [publicTask, 0n, digest])
  assert.equal(await read('evidence', [publicTask, 1n]), digest)
  const deadline = (await reader.getBlock({ cacheTime: 0 })).timestamp + 3700n
  const claim = 'The proposal is executed by the deadline.'
  await assert.rejects(simulate(seller, 'registerHypothesis', [privateTask, claim, deadline]), /Public task owner required/)
  await assert.rejects(simulate(buyer, 'registerHypothesis', [publicTask, claim, deadline]), /Public task owner required/)
  await write(seller, 'registerHypothesis', [publicTask, claim, deadline])
  assert.equal(await read('researchAnalystCount'), 1n)
  assert.deepEqual(await read('trackRecords', [seller]), [1n, 0n, 0n, 0n])
  await assert.rejects(simulate(seller, 'registerHypothesis', [publicTask, claim, deadline]), /Hypothesis already registered/)
  await assert.rejects(simulate(seller, 'resolveHypothesis', [publicTask, 1, 1n]), /Reviewer required/)
  await assert.rejects(simulate(reviewer, 'resolveHypothesis', [publicTask, 1, 1n]), /Review deadline not reached/)
  await assert.rejects(simulate(seller, 'anchorEvidence', [publicTask, 0n, digest]), /Invalid version or digest/)
  const report = await write(seller, 'publishReport', [publicTask, 1n])
  assert.equal(await read('sellers', [report]), seller)
  assert.equal(await read('canReadReport', [report, buyer, buyer]), false)

  const payment = kind('Glyphin fork attestation identifier')
  await assert.rejects(simulate(buyer, 'grantPaidAccess', [report, buyer, payment]), /Attestor required/)
  await write(attestor, 'grantPaidAccess', [report, buyer, payment])
  await assert.rejects(simulate(attestor, 'grantPaidAccess', [report, buyer, payment]), /Payment already used or missing/)
  assert.equal(await read('canReadReport', [report, buyer, buyer]), true)

  const expires = (await reader.getBlock({ cacheTime: 0 })).timestamp + 600n
  await write(buyer, 'setReadDelegation', [report, delegate, expires])
  assert.equal(await read('canReadReport', [report, buyer, delegate]), true)
  await write(buyer, 'setReadDelegation', [report, delegate, 0n])
  assert.equal(await read('canReadReport', [report, buyer, delegate]), false)
  await write(buyer, 'setReadDelegation', [report, delegate, expires])
  await fork('evm_increaseTime', [601])
  await fork('evm_mine')
  assert.equal(await read('canReadReport', [report, buyer, delegate]), false)
  await fork('evm_increaseTime', [3701])
  await fork('evm_mine')
  await assert.rejects(simulate(reviewer, 'resolveHypothesis', [publicTask, 1, 1n]), /Post-deadline evidence required/)
  await write(seller, 'anchorEvidence', [publicTask, 1n, kind('Post-deadline source evidence')])
  await write(reviewer, 'resolveHypothesis', [publicTask, 1, 2n])
  assert.deepEqual(await read('hypotheses', [publicTask]), [claim, deadline, 1, 2n])
  assert.deepEqual(await read('trackRecords', [seller]), [0n, 1n, 0n, 0n])
  assert.equal(await read('resolvedHypothesisCount'), 1n)
  await assert.rejects(simulate(reviewer, 'resolveHypothesis', [publicTask, 2, 2n]), /Invalid review outcome/)
  console.log('ResearchRegistry fork passed: Agent ID, tasks, follows, evidence, report entitlement, read delegation and hypothesis review.')
} finally {
  await fork('evm_revert', [snapshot])
}
