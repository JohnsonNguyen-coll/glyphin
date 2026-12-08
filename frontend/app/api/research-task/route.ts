import { getAddress } from 'viem'
import { bsc } from 'viem/chains'
import { registryActions } from '@/lib/contracts/registry'
import { chainReader, configuredRegistry } from '@/lib/data/catalog-server'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'

export async function GET() {
  const address = configuredRegistry()
  if (!address) return Response.json({ address: null })
  try {
    const [chain, identity] = await Promise.all([
      chainReader.getChainId(),
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
    ])
    if (chain !== bsc.id || getAddress(identity) !== AGENT_ID_REGISTRY) return new Response(null, { status: 503 })
    return Response.json({ address })
  } catch { return new Response(null, { status: 503 }) }
}
