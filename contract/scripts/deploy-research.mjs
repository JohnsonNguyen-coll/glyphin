import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { getAddress } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

const root = new URL('../../', import.meta.url)
const forge = fileURLToPath(new URL('node_modules/@foundry-rs/forge/bin.mjs', root))
const deployment = 'contract/scripts/DeployResearchRegistry.s.sol'
const broadcast = new URL('broadcast/DeployResearchRegistry.s.sol/5042002/run-latest.json', root)
const defaultRpc = 'https://rpc.testnet.arc.io'

async function receipt() {
  const data = await readFile(broadcast, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  const run = data ? JSON.parse(data) : undefined
  const deployed = name => {
    const transaction = run?.transactions?.find(item => item.contractName === name && item.transactionType === 'CREATE')
    return run?.receipts?.find(item => item.contractAddress?.toLowerCase() === transaction?.contractAddress?.toLowerCase() && item.contractAddress && item.status === '0x1' && item.blockNumber)
  }
  const identity = deployed('ArcResearchIdentity')
  const registry = deployed('ResearchRegistry')
  if (identity && registry) return { identity, registry }
  if (run?.receipts?.some(item => item.status === '0x1' && item.contractAddress)) {
    throw new Error('Partial deployment recorded. Inspect the Foundry broadcast before retrying.')
  }
}

function printReceipt({ identity, registry: value }) {
  console.log(`GLYPHIN_ARC_IDENTITY=${getAddress(identity.contractAddress)}`)
  console.log(`Deployment transaction: ${value.transactionHash}`)
  console.log(`GLYPHIN_ARC_RESEARCH_REGISTRY=${getAddress(value.contractAddress)}`)
  console.log(`GLYPHIN_ARC_RESEARCH_START_BLOCK=${BigInt(value.blockNumber)}`)
}

async function main() {
  const mode = process.argv[2]
  if (mode !== 'preview' && mode !== 'broadcast') throw new Error('Use npm run deploy:preview or npm run deploy:arc.')
  if (mode === 'broadcast') {
    const previous = await receipt()
    if (previous) {
      printReceipt(previous)
      throw new Error('A successful deployment is already recorded. Use the values above.')
    }
  }

  const value = process.env.GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY?.trim() ?? ''
  if (!/^(?:0x)?[a-f0-9]{64}$/i.test(value)) throw new Error('Set GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY in the root .env.')
  const privateKey = `0x${value.replace(/^0x/i, '').toLowerCase()}`
  let deployer
  try { deployer = privateKeyToAccount(privateKey).address }
  catch { throw new Error('GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY is not a valid wallet key.') }
  const rpc = process.env.GLYPHIN_ARC_DEPLOY_RPC?.trim() || defaultRpc
  if (URL.parse(rpc)?.protocol !== 'https:') throw new Error('GLYPHIN_ARC_DEPLOY_RPC must be an HTTPS RPC endpoint.')

  console.log(`${mode === 'preview' ? 'Simulation' : 'Broadcast'} on Arc Testnet (5042002) from ${deployer}`)
  const args = [forge, 'script', deployment, '--rpc-url', 'arc', '--non-interactive']
  if (mode === 'broadcast') args.push('--broadcast')
  const result = spawnSync(process.execPath, args, {
    cwd: fileURLToPath(root), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, GLYPHIN_ARC_DEPLOY_RPC: rpc, GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY: privateKey },
  })
  const redact = text => (text ?? '').replace(new RegExp(privateKey.slice(2), 'gi'), '[redacted]')
    .replaceAll(BigInt(privateKey).toString(), '[redacted]').replaceAll(rpc, '[deployment RPC]')
  process.stdout.write(redact(result.stdout))
  process.stderr.write(redact(result.stderr))
  if (result.error || result.status !== 0) throw new Error('Foundry failed. Review the output and check the deployment transaction before retrying.')
  if (mode === 'broadcast') {
    const deployed = await receipt()
    if (!deployed) throw new Error('Foundry finished without a deployment receipt. Check the transaction before retrying.')
    printReceipt(deployed)
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
