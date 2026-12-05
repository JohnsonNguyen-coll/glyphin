import { getAddress } from 'viem'
import { bsc } from 'viem/chains'
import { registryActions } from '@/lib/contracts/registry'
import { chainReader, configuredRegistry } from '@/lib/data/catalog-server'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'

export async function GET() {
  const address = configuredRegistry()
  if (!address) return Response.json({ address: null })
  try {
    const [chain, identity, attestor] = await Promise.all([
      chainReader.getChainId(),
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
      chainReader.readContract({ address, abi: registryActions, functionName: 'settlementAttestor' }),
    ])
    if (chain !== bsc.id || getAddress(identity) !== AGENT_ID_REGISTRY) return new Response(null, { status: 503 })
    const reviewer = await chainReader.readContract({ address, abi: registryActions, functionName: 'hypothesisReviewer' }).catch(() => null)
    return Response.json({ address, attestor, reviewer })
  } catch { return new Response(null, { status: 503 }) }
}
