import { getAddress } from 'viem'
import { arcTestnet } from 'viem/chains'
import { registryActions } from '@/lib/contracts/registry'
import { chainReader, configuredIdentity, configuredRegistry } from '@/lib/data/catalog-server'

const headers = { 'Cache-Control': 'no-store' }

export async function GET() {
  const address = configuredRegistry()
  if (!address) return new Response(null, { status: 503, headers })
  try {
    const [chain, identity] = await Promise.all([
      chainReader.getChainId(),
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
    ])
    if (chain !== arcTestnet.id || getAddress(identity) !== configuredIdentity()) return new Response(null, { status: 503, headers })
    return Response.json({ address }, { headers })
  } catch { return new Response(null, { status: 503, headers }) }
}
