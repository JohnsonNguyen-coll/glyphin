import { parseAbi } from 'viem'
import { arcTestnet } from 'viem/chains'

export const RPC = 'https://rpc.testnet.arc.io'
export const ARC_USDC = '0x3600000000000000000000000000000000000000'
export const ARC_PAYMENT_NETWORK = `eip155:${arcTestnet.id}` as const
export const RESEARCH_IDENTITY_PATH = '/app/identity'
export const arcIdentityAbi = parseAbi([
  'function balanceOf(address owner) view returns (uint256)',
  'function activate()',
])
