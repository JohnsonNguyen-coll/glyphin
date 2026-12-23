import { PERMIT2_ADDRESS, permit2WitnessTypes, x402ExactPermit2ProxyAddress } from '@x402/evm'
import { arcTestnet } from 'viem/chains'
import { encodeAbiParameters, getAddress, keccak256, parseAbi, parseAbiParameters, type Address, type Hex } from 'viem'
import { z } from 'zod'
import { nonzeroWallet } from './catalog-schema'

export const reportTokenAbi = parseAbi([
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function decimals() view returns (uint8)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
])

export const permit2Address = PERMIT2_ADDRESS
const nonceScope = parseAbiParameters('address registry, bytes32 report')
const entropySize = 1n << 128n

export function reportPaymentNonce(registry: Address, report: Hex, entropy: bigint) {
  const digest = BigInt(keccak256(encodeAbiParameters(nonceScope, [registry, report])))
  return digest / entropySize * entropySize + entropy % entropySize
}

export function matchesReportPaymentNonce(registry: Address, report: Hex, nonce: bigint) {
  return nonce === reportPaymentNonce(registry, report, nonce)
}
const uint = z.string().regex(/^(?:0|[1-9]\d{0,77})$/).refine(value => BigInt(value) < 2n ** 256n)
export const permit2Authorization = z.object({
  from: nonzeroWallet, spender: nonzeroWallet, nonce: uint, deadline: uint,
  permitted: z.object({ token: nonzeroWallet, amount: uint }),
  witness: z.object({ to: nonzeroWallet, validAfter: uint }),
})

export function reportPaymentMethod(extra?: Record<string, unknown>) {
  const method = extra?.assetTransferMethod
  if (method === undefined || method === 'eip3009') return { kind: 'eip3009' as const }
  const spender = nonzeroWallet.safeParse(extra?.spenderAddress)
  if (method === 'permit2' && extra?.spenderAddress === undefined) return { kind: 'permit2' as const, spender: x402ExactPermit2ProxyAddress }
  if ((method === 'permit2' || method === 'permit2-exact') && spender.success) return { kind: 'permit2' as const, spender: getAddress(spender.data) }
}

export function permit2ReportMessage(value: z.infer<typeof permit2Authorization>) {
  return {
    domain: { name: 'Permit2', chainId: arcTestnet.id, verifyingContract: permit2Address },
    primaryType: 'PermitWitnessTransferFrom' as const, types: permit2WitnessTypes,
    message: {
      permitted: { token: getAddress(value.permitted.token), amount: BigInt(value.permitted.amount) },
      spender: getAddress(value.spender), nonce: BigInt(value.nonce), deadline: BigInt(value.deadline),
      witness: { to: getAddress(value.witness.to), validAfter: BigInt(value.witness.validAfter) },
    },
  }
}

export function permit2Matches(value: z.infer<typeof permit2Authorization>, asset: Address, recipient: Address, spender: Address, amount: string) {
  return getAddress(value.permitted.token) === getAddress(asset) && getAddress(value.witness.to) === getAddress(recipient)
    && getAddress(value.spender) === spender && value.permitted.amount === amount
}
