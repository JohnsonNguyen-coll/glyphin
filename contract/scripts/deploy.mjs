import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createPublicClient, createWalletClient, defineChain, encodeDeployData, getAddress, http, keccak256, parseAbi, stringToHex } from 'viem'

export const artifact = (name) => JSON.parse(readFileSync(new URL(`../artifacts/${name}.json`, import.meta.url), 'utf8'))
export const kind = (name) => keccak256(stringToHex(name))

export const AGENT_ID = getAddress('0x60b9262456de011f7d15a54cdd8c48baaa8b022f')
export const identityAbi = parseAbi(['function name() view returns (string)', 'function balanceOf(address) view returns (uint256)'])

export function writeLocalDeployment(config, rpc) {
  const publicDir = new URL('../../frontend/public/', import.meta.url)
  const deployment = { ...config, rpc, indexer: 'http://127.0.0.1:8787' }
  mkdirSync(publicDir, { recursive: true })
  writeFileSync(new URL('deployment.local.json', publicDir), JSON.stringify(deployment, null, 2))
  return deployment
}

export async function deploy(chain, transport) {
  const reader = createPublicClient({ chain, transport })
  const wallet = createWalletClient({ chain, transport })
  if (chain.id !== 31337 || await reader.getChainId() !== 31337) throw new Error('Local chain 31337 required')
  const accounts = await wallet.getAddresses()
  if (!accounts.length) throw new Error('An unlocked local deployment account is required')
  const [admin] = accounts
  const identityName = await reader.readContract({ address: AGENT_ID, abi: identityAbi, functionName: 'name' })
  if (identityName !== 'SPACE ID Agent ID') throw new Error('A BNB Chain fork with the official Agent ID registry is required')
  const contracts = {}
  async function create(name, ...args) {
    const { abi, bytecode } = artifact(name)
    const gas = await reader.estimateGas({ account: admin, data: encodeDeployData({ abi, bytecode, args }) })
    const hash = await wallet.deployContract({ account: admin, abi, bytecode, args, gas: gas * 12n / 10n })
    const receipt = await reader.waitForTransactionReceipt({ hash })
    if (receipt.status !== 'success' || !receipt.contractAddress) throw new Error(`Deploy failed: ${name}`)
    contracts[name] = receipt.contractAddress
    return receipt.contractAddress
  }
  async function write(name, functionName, args = [], account = admin, value) {
    const request = { address: contracts[name], abi: artifact(name).abi, functionName, args, account, value }
    const gas = await reader.estimateContractGas(request)
    const receipt = await reader.waitForTransactionReceipt({ hash: await wallet.writeContract({ ...request, gas: gas * 12n / 10n }) })
    if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${name}.${functionName}`)
    return receipt
  }
  const startBlock = Number((await reader.getBlock()).number)
  const agentID = AGENT_ID
  const profile = await create('PassportRegistry', agentID)
  const hub = await create('CredentialHub', profile)
  const league = await create('League', hub)
  const market = await create('Market', hub, league)
  const court = await create('Court', market)
  await create('Rounds', profile)
  await create('TrustGraph', profile)
  await create('PolicyVault')
  await create('WorkAccess', hub, market)
  await write('CredentialHub', 'setIssuer', [league, kind('TOP_FORECASTER'), true])
  await write('CredentialHub', 'setIssuer', [market, kind('COMPLETED_WORK'), true])
  await write('Market', 'setCourt', [court])

  return { config: { chainId: chain.id, startBlock, agentID, contracts, local: true }, reader, write, accounts }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rpc = process.env.GLYPHIN_RPC_URL || 'http://127.0.0.1:8545'
  const url = new URL(rpc)
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('This script deploys to loopback only')
  }
  const chain = defineChain({
    id: 31337, name: 'Glyphin local',
    nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  })
  let config
  try { ({ config } = await deploy(chain, http(rpc))) }
  catch (error) {
    console.error(error.shortMessage || error.message)
    if (error.details) console.error(error.details)
    process.exit(1)
  }
  console.log(JSON.stringify(writeLocalDeployment(config, rpc), null, 2))
}
