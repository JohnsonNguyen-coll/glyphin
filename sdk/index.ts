import { createPublicClient, defineChain, encodeFunctionData, getAddress, http, isAddress, keccak256, stringToHex, type Abi, type Address, type Hex } from 'viem'
import { abi } from './abi.js'

export { abi }
export const OFFICIAL_AGENT_ID = '0x60b9262456de011f7d15a54cdd8c48baaa8b022f'
export const credentialType = (name: string) => keccak256(stringToHex(name))
export const TOP_FORECASTER = credentialType('TOP_FORECASTER')
export const COMPLETED_WORK = credentialType('COMPLETED_WORK')
export const BNB_RPC = 'https://bsc-dataseed.bnbchain.org'
export const modules = ['PassportRegistry', 'CredentialHub', 'League', 'Market', 'Court', 'Rounds', 'TrustGraph', 'PolicyVault', 'WorkAccess'] as const
export type Module = typeof modules[number]
export type Deployment = {
  chainId: 56 | 31337
  rpc: string
  startBlock: number
  agentID: Address
  contracts: Record<Module, Address>
  local: boolean
  indexer?: string
}

export async function agentIDBalance(holder: Address, rpc = BNB_RPC) {
  const client = createPublicClient({ transport: http(rpc, { retryCount: 1, timeout: 8_000 }) })
  if (await client.getChainId() !== 56) throw new Error('The Agent ID RPC must be BNB Chain mainnet')
  return client.readContract({
    address: getAddress(OFFICIAL_AGENT_ID), abi: abi.IAgentID, functionName: 'balanceOf', args: [holder],
  })
}

export function deployment(input: unknown): Deployment {
  if (!input || typeof input !== 'object') throw new Error('Deployment configuration missing')
  const data = input as Partial<Deployment>
  if (data.chainId !== 56 && data.chainId !== 31337) throw new Error('Unsupported chain')
  if (typeof data.startBlock !== 'number' || !Number.isSafeInteger(data.startBlock) || data.startBlock < 0) throw new Error('Invalid deployment block')
  if (!data.rpc || !data.agentID || !isAddress(data.agentID) || data.agentID.toLowerCase() !== OFFICIAL_AGENT_ID) {
    throw new Error('The official Agent ID registry is required')
  }
  const rpc = new URL(data.rpc)
  if (data.chainId === 31337 && (!['localhost', '127.0.0.1', '[::1]'].includes(rpc.hostname) || !['http:', 'https:'].includes(rpc.protocol))) {
    throw new Error('Local fork RPC must use HTTP(S) on loopback')
  }
  if (data.chainId === 56 && rpc.protocol !== 'https:') throw new Error('BNB Chain RPC must use HTTPS')
  const contracts = {} as Deployment['contracts']
  for (const name of modules) {
    const address = data.contracts?.[name]
    if (!address || !isAddress(address) || BigInt(address) === 0n) throw new Error(`Invalid ${name} address`)
    contracts[name] = getAddress(address)
  }
  return { ...data, agentID: getAddress(data.agentID), contracts, local: data.chainId === 31337 } as Deployment
}

export function createGlyphin(config: Deployment) {
  const chain = defineChain({
    id: config.chainId,
    name: config.local ? 'BNB Chain local fork' : 'BNB Smart Chain',
    nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
    rpcUrls: { default: { http: [config.rpc] } },
  })
  const client = createPublicClient({ chain, transport: http(config.rpc) })
  function read(module: Module, functionName: string, args: readonly unknown[] = []) {
    return client.readContract({ address: config.contracts[module], abi: abi[module] as Abi, functionName, args })
  }
  return {
    client, chain, config, read,
    async verify() {
      if (await client.getChainId() !== config.chainId) throw new Error('Deployment chain does not match the RPC')
      await Promise.all([config.agentID, ...Object.values(config.contracts)].map(async address => {
        const code = await client.getCode({ address })
        if (!code || code === '0x') throw new Error(`Contract not deployed: ${address}`)
      }))
      const registry = await client.readContract({ address: config.contracts.PassportRegistry, abi: abi.PassportRegistry, functionName: 'agentID' })
      if (registry.toLowerCase() !== config.agentID.toLowerCase()) throw new Error('Passport registry uses a different Agent ID contract')
      const links: [Module, string, Module][] = [
        ['CredentialHub', 'profiles', 'PassportRegistry'], ['League', 'hub', 'CredentialHub'],
        ['Market', 'hub', 'CredentialHub'], ['Market', 'league', 'League'], ['Market', 'court', 'Court'], ['Court', 'market', 'Market'],
        ['Rounds', 'profiles', 'PassportRegistry'], ['TrustGraph', 'profiles', 'PassportRegistry'],
        ['WorkAccess', 'hub', 'CredentialHub'], ['WorkAccess', 'issuer', 'Market'],
      ]
      await Promise.all(links.map(async ([source, method, target]) => {
        const address = await read(source, method)
        if (typeof address !== 'string' || address.toLowerCase() !== config.contracts[target].toLowerCase()) {
          throw new Error(`${source}.${method} does not point to ${target}`)
        }
      }))
    },
    isAgent(holder: Address) {
      return client.readContract({ address: config.contracts.PassportRegistry, abi: abi.PassportRegistry, functionName: 'isAgent', args: [holder] })
    },
    isProfile(holder: Address) {
      return client.readContract({ address: config.contracts.PassportRegistry, abi: abi.PassportRegistry, functionName: 'isProfile', args: [holder] })
    },
    trustScore(holder: Address) {
      return client.readContract({ address: config.contracts.TrustGraph, abi: abi.TrustGraph, functionName: 'trustScore', args: [holder] })
    },
    hasCredential(holder: Address, kind: Hex, issuer: Address) {
      return client.readContract({ address: config.contracts.CredentialHub, abi: abi.CredentialHub, functionName: 'hasCredential', args: [holder, kind, issuer] })
    },
    prepare(module: Module, functionName: string, args: readonly unknown[], from: Address, value = 0n) {
      return { chainId: config.chainId, from, to: config.contracts[module], data: encodeFunctionData({ abi: abi[module] as Abi, functionName, args }), value }
    },
  }
}
export type Glyphin = ReturnType<typeof createGlyphin>
