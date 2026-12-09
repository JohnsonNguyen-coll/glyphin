import { type Address, type Hex } from 'viem'
import { bsc } from 'viem/chains'
import { z } from 'zod'
import { hashSchema, nonzeroWallet } from './catalog-schema'

export const agenticConnectorId = 'glyphin-agentic-wallet'

export const agenticChallengeSchema = z.object({
  address: nonzeroWallet,
  nonce: hashSchema,
  expires: z.number().int().multipleOf(1000),
})

export const agenticAccessSchema = agenticChallengeSchema.extend({
  signature: z.string().regex(/^0x(?:[0-9a-f]{2})+$/i).max(4096).transform(value => value as Hex),
})

export type AgenticChallenge = z.infer<typeof agenticChallengeSchema>
export type AgenticAccess = z.infer<typeof agenticAccessSchema>

export function agenticAccessData(origin: string, { address, nonce, expires }: AgenticChallenge) {
  return {
    domain: { name: 'Glyphin', version: '1', chainId: bsc.id },
    types: { ResearchAccess: [
      { name: 'site', type: 'string' },
      { name: 'wallet', type: 'address' },
      { name: 'nonce', type: 'bytes32' },
      { name: 'expires', type: 'uint64' },
      { name: 'purpose', type: 'string' },
    ] },
    primaryType: 'ResearchAccess',
    message: { site: origin, wallet: address, nonce, expires: BigInt(expires / 1000),
      purpose: 'Connect to Glyphin and authorize research chat' },
  } as const
}

export function agenticSigningRequest(origin: string, challenge: AgenticChallenge) {
  const data = agenticAccessData(origin, challenge)
  const typedData = { ...data, types: { EIP712Domain: [
    { name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' },
  ], ...data.types } }
  return JSON.stringify({
    method: 'eth_signTypedData_v4',
    params: [challenge.address, JSON.stringify(typedData, (_, value) => typeof value === 'bigint' ? value.toString() : value)],
  })
}
