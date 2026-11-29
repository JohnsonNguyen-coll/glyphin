import { getAddress, keccak256, parseAbiItem, stringToHex, zeroAddress } from 'viem'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { chainReader, configuredRegistry, productFetch } from '@/lib/data/catalog-server'
import { taskIdSchema } from '@/lib/data/catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { manifestSchema, versionContent, workspaceVersion } from '@/lib/data/workspace-schema'

const event = parseAbiItem('event EvidenceAnchored(uint256 indexed taskId, uint64 indexed version, bytes32 digest, address publisher)')
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = taskIdSchema.safeParse((await params).id)
  if (!id.success) return new Response(null, { status: 404 })
  const address = configuredRegistry()
  if (!address) return Response.json([])
  try {
    const taskId = BigInt(id.data)
    const [identity, [owner,,,isPublic, latest], tip] = await Promise.all([
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
      chainReader.readContract({ address, abi: registryActions, functionName: 'tasks', args: [taskId] }),
      chainReader.getBlockNumber(),
    ])
    if (getAddress(identity) !== AGENT_ID_REGISTRY || owner === zeroAddress || !latest || tip < 2n) return Response.json([])
    const end = tip - 2n
    const width = 1800n
    const events = await Promise.all(Array.from({length: 3}, async (_, index) => {
      const toBlock = end - BigInt(index) * width
      if (toBlock < 0n) return []
      const fromBlock = toBlock > width ? toBlock - width + 1n : 0n
      return chainReader.getLogs({ address, event, args: { taskId }, fromBlock, toBlock })
    }))
    const recent = events.flat().filter(log => !!log.transactionHash && !!log.blockNumber && !!log.args.digest && !!log.args.version)
      .sort((a,b) => Number((b.args.version ?? 0n) - (a.args.version ?? 0n))).slice(0, 12).reverse()
    let manifests = new Map<number,string>()
    if (isPublic) try {
      const response = await productFetch('tasks/' + id.data + '/versions')
      if (response?.ok) manifests = new Map(manifestSchema.parse(await response.json()).map(item => [item.version, item.body]))
    } catch { /* On-chain evidence can still be displayed. */ }
    const versions = await Promise.all(recent.map(async log => {
      const block = await chainReader.getBlock({ blockNumber: log.blockNumber! })
      const version = Number(log.args.version)
      const body = manifests.get(version)
      let content
      if (body && keccak256(stringToHex(body)) === log.args.digest) try { content = versionContent.parse(JSON.parse(body)) } catch {}
      return workspaceVersion.parse({ version, at: new Date(Number(block.timestamp)*1000).toISOString(), digest: log.args.digest, transaction: log.transactionHash, content })
    }))
    return Response.json(versions)
  } catch { return new Response(null, { status: 503 }) }
}
