import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { getAddress, isAddress, zeroAddress } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

const root = new URL('../../', import.meta.url)
const forge = fileURLToPath(new URL('node_modules/@foundry-rs/forge/bin.mjs', root))
const deployment = 'contract/scripts/DeployResearchRegistry.s.sol'
const broadcast = new URL('broadcast/DeployResearchRegistry.s.sol/56/run-latest.json', root)
const defaultRpc = 'https://bsc-dataseed.bnbchain.org'

function role(name) {
  const value = process.env[name]?.trim()
  if (!value || !isAddress(value) || getAddress(value) === zeroAddress) throw new Error(`Set ${name} to a nonzero public wallet address in .env.`)
  return getAddress(value)
}

async function receipt() {
  const data = await readFile(broadcast, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  const run = data ? JSON.parse(data) : undefined
  return run?.receipts?.find(item => item.status === '0x1' && item.contractAddress && item.blockNumber)
}

function printReceipt(value) {
  console.log(`Deployment transaction: ${value.transactionHash}`)
  console.log(`GLYPHIN_RESEARCH_REGISTRY=${getAddress(value.contractAddress)}`)
  console.log(`GLYPHIN_RESEARCH_START_BLOCK=${BigInt(value.blockNumber)}`)
}

async function main() {
  const mode = process.argv[2]
  if (mode !== 'preview' && mode !== 'broadcast') throw new Error('Use npm run deploy:preview or npm run deploy:mainnet.')
  if (mode === 'broadcast') {
    const previous = await receipt()
    if (previous) {
      printReceipt(previous)
      throw new Error('A successful deployment is already recorded. Use the values above.')
    }
  }

  const value = process.env.GLYPHIN_DEPLOYER_PRIVATE_KEY?.trim() ?? ''
  if (!/^(?:0x)?[a-f0-9]{64}$/i.test(value)) throw new Error('Set GLYPHIN_DEPLOYER_PRIVATE_KEY in the root .env.')
  const privateKey = `0x${value.replace(/^0x/i, '').toLowerCase()}`
  let deployer
  try { deployer = privateKeyToAccount(privateKey).address }
  catch { throw new Error('GLYPHIN_DEPLOYER_PRIVATE_KEY is not a valid wallet key.') }
  const attestor = role('GLYPHIN_SETTLEMENT_ATTESTOR')
  const reviewer = role('GLYPHIN_HYPOTHESIS_REVIEWER')
  if (attestor === reviewer) throw new Error('The settlement attestor and hypothesis reviewer must be different wallets.')
  const rpc = process.env.GLYPHIN_DEPLOY_RPC?.trim() || defaultRpc
  if (URL.parse(rpc)?.protocol !== 'https:') throw new Error('GLYPHIN_DEPLOY_RPC must be an HTTPS RPC endpoint.')

  console.log(`${mode === 'preview' ? 'Simulation' : 'Broadcast'} on BNB Smart Chain (56) from ${deployer}`)
  console.log(`Settlement attestor: ${attestor}\nHypothesis reviewer: ${reviewer}`)
  const args = [forge, 'script', deployment, '--rpc-url', 'bsc', '--non-interactive']
  if (mode === 'broadcast') args.push('--broadcast')
  const result = spawnSync(process.execPath, args, {
    cwd: fileURLToPath(root), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, GLYPHIN_DEPLOY_RPC: rpc, GLYPHIN_DEPLOYER_PRIVATE_KEY: privateKey,
      GLYPHIN_SETTLEMENT_ATTESTOR: attestor, GLYPHIN_HYPOTHESIS_REVIEWER: reviewer },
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
