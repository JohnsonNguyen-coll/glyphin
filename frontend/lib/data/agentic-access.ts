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

const signatureResult = z.object({
  status: z.literal('COMPLETED').optional(),
  signature: z.string(),
  signatureRecovery: z.string().optional(),
})
const wrappedSignatureResult = z.object({ data: signatureResult })
const signatureResponse = z.union([wrappedSignatureResult.transform(result => result.data), signatureResult])

export function parseAgenticSignature(input: string, recovery?: string): Hex | undefined {
  let signature = input.trim()
  if (signature.startsWith('{')) {
    let value: unknown
    try { value = JSON.parse(signature) } catch { return }
    const result = signatureResponse.safeParse(value)
    if (!result.success) return
    signature = result.data.signature.trim()
    recovery = result.data.signatureRecovery
  }
  const hex = signature.toLowerCase().replace(/^0x/, '')
  if (/^[0-9a-f]{130}$/.test(hex)) return `0x${hex}`
  if (!/^[0-9a-f]{128}$/.test(hex)) return
  const parity = recovery?.trim().toLowerCase().replace(/^0x/, '')
  if (parity === '0' || parity === '00' || parity === '1b') return `0x${hex}1b`
  if (parity === '1' || parity === '01' || parity === '1c') return `0x${hex}1c`
}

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
