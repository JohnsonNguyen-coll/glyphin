import { getAddress } from 'viem'
import { arcTestnet } from 'viem/chains'
import { registryActions } from '@/lib/contracts/registry'
import { chainReader, configuredIdentity, configuredRegistry } from '@/lib/data/catalog-server'

export async function GET() {
  const address = configuredRegistry()
  if (!address) return Response.json({ address: null })
  try {
    const [chain, identity] = await Promise.all([
      chainReader.getChainId(),
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
    ])
    if (chain !== arcTestnet.id || getAddress(identity) !== configuredIdentity()) return new Response(null, { status: 503 })
    return Response.json({ address })
  } catch { return new Response(null, { status: 503 }) }
}
