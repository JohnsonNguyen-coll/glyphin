import { x402Facilitator } from '@x402/core/facilitator'
import { HTTPFacilitatorClient, type FacilitatorClient } from '@x402/core/server'
import { toFacilitatorEvmSigner, x402ExactPermit2ProxyAddress } from '@x402/evm'
import { ExactEvmScheme } from '@x402/evm/exact/facilitator'
import { createPublicClient, createWalletClient, getAddress, http, type Address, type Hex, type TypedData } from 'viem'
import { nonceManager, privateKeyToAccount } from 'viem/accounts'
import { arcTestnet } from 'viem/chains'
import { nonzeroWallet } from './catalog-schema'
import { ARC_PAYMENT_NETWORK, RPC } from './network'

type Relay = { mode: 'local'; key: Hex; spender: Address }
  | { mode: 'http'; url: string; spender: Address }

export function facilitatorSettings(): Relay | undefined {
  const key = process.env.GLYPHIN_ARC_X402_RELAYER_PRIVATE_KEY?.trim()
  if (key) return /^0x[0-9a-f]{64}$/i.test(key)
    ? { mode: 'local', key: key as Hex, spender: x402ExactPermit2ProxyAddress }
    : undefined

  const value = process.env.GLYPHIN_ARC_X402_FACILITATOR?.trim()
  if (!value) return
  const url = URL.parse(value)
  if (!url || url.username || url.password || url.hash) return
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) return
  const spender = nonzeroWallet.safeParse(process.env.GLYPHIN_ARC_X402_PERMIT2_SPENDER?.trim() || x402ExactPermit2ProxyAddress)
  if (spender.success) return { mode: 'http', url: url.href, spender: getAddress(spender.data) }
}

let local: { key: Hex; client: FacilitatorClient } | undefined

export function facilitatorClient(settings: Relay): FacilitatorClient {
  if (settings.mode === 'http') {
    const token = process.env.GLYPHIN_ARC_X402_FACILITATOR_TOKEN
    return new HTTPFacilitatorClient({ url: settings.url, timeoutMs: 15_000,
      createAuthHeaders: token ? async () => {
        const headers = { Authorization: 'Bearer ' + token }
        return { verify: headers, settle: headers, supported: headers }
      } : undefined,
    })
  }

  if (local?.key === settings.key) return local.client
  const account = privateKeyToAccount(settings.key, { nonceManager })
  const transport = http(process.env.GLYPHIN_ARC_RPC || RPC, { timeout: 6500, retryCount: 0 })
  const publicClient = createPublicClient({ chain: arcTestnet, transport })
  const wallet = createWalletClient({ account, chain: arcTestnet, transport })
  const signer = toFacilitatorEvmSigner({
    address: account.address,
    readContract: args => publicClient.readContract(args),
    verifyTypedData: args => publicClient.verifyTypedData({ ...args, types: args.types as TypedData }),
    waitForTransactionReceipt: args => publicClient.waitForTransactionReceipt(args),
    getCode: args => publicClient.getCode(args),
    writeContract: args => {
      if (getAddress(args.address) !== settings.spender || args.functionName !== 'settle') {
        throw new Error('Only Arc Permit2 settlement is supported')
      }
      return wallet.writeContract(args)
    },
    sendTransaction: async () => { throw new Error('Only Arc Permit2 settlement is supported') },
  }, { confirmationTimeoutMs: 12_000 })
  const sdk = new x402Facilitator().register(ARC_PAYMENT_NETWORK, new ExactEvmScheme(signer))
  const client: FacilitatorClient = {
    verify: (payload, offer) => sdk.verify(payload, offer),
    settle: (payload, offer) => sdk.settle(payload, offer),
    getSupported: async () => {
      const supported = sdk.getSupported()
      return { ...supported, kinds: supported.kinds
        .filter(kind => kind.network === ARC_PAYMENT_NETWORK)
        .map(kind => ({ ...kind, network: ARC_PAYMENT_NETWORK })) }
    },
  }
  local = { key: settings.key, client }
  return client
}
