import { getAddress, keccak256, parseAbiItem, parseEventLogs, stringToHex, zeroAddress } from 'viem'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { chainReader, configuredRegistry, productFetch } from '@/lib/data/catalog-server'
import { taskIdSchema } from '@/lib/data/catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { manifestSchema, versionContent, workspaceVersion } from '@/lib/data/workspace-schema'
import { readPublicEvidence, savePublicEvidence } from '@/lib/data/public-evidence-store'
import { shareEvidenceMessage, shareEvidenceSchema } from '@/lib/data/public-evidence'
import { evidenceDigest } from '@/lib/data/source-evidence'
import { requestOrigin } from '@/lib/data/request-origin'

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
    const saved = isPublic ? await readPublicEvidence(address, id.data).catch(() => []) : []
    const shared = await Promise.all(saved.map(async item => {
      const version = BigInt(item.version)
      if (version > latest) return
      const digest = await chainReader.readContract({ address, abi: registryActions, functionName: 'evidence', args: [taskId, version], blockNumber: end })
      if (digest === item.digest) return workspaceVersion.parse({ ...item, version: Number(item.version) })
    }))
    const width = 1800n
    const events = await Promise.all(Array.from({length: 3}, async (_, index) => {
      const toBlock = end - BigInt(index) * width
      if (toBlock < 0n) return []
      const fromBlock = toBlock > width ? toBlock - width + 1n : 0n
      return chainReader.getLogs({ address, event, args: { taskId }, fromBlock, toBlock })
    })).catch(error => { if (shared.some(Boolean)) return []; throw error })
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
    const merged = new Map(versions.map(item => [item.version, item]))
    for (const item of shared) if (item) merged.set(item.version, { ...merged.get(item.version), ...item })
    return Response.json([...merged.values()].sort((a, b) => a.version - b.version).slice(-12))
  } catch { return new Response(null, { status: 503 }) }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = taskIdSchema.safeParse((await params).id)
  if (!id.success) return new Response(null, { status: 404 })
  const address = configuredRegistry()
  if (!address) return new Response(null, { status: 503 })
  try {
    const body = await request.text()
    if (body.length > 220_000) return new Response(null, { status: 413 })
    const intent = shareEvidenceSchema.parse(JSON.parse(body))
    const now = Date.now()
    if (intent.expires <= now || intent.expires > now + 190_000) return new Response(null, { status: 403 })
    const taskId = BigInt(id.data)
    const version = BigInt(intent.version)
    const owner = getAddress(intent.owner)
    const digest = evidenceDigest(intent.markdown)
    const [official, task, recorded, verified] = await Promise.all([
      chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
      chainReader.readContract({ address, abi: registryActions, functionName: 'tasks', args: [taskId] }),
      chainReader.readContract({ address, abi: registryActions, functionName: 'evidence', args: [taskId, version] }),
      chainReader.verifyMessage({ address: owner, signature: intent.signature as `0x${string}`,
        message: shareEvidenceMessage(requestOrigin(request), address, id.data, intent) }),
    ])
    if (getAddress(official) !== AGENT_ID_REGISTRY || getAddress(task[0]) !== owner || !task[3] || !verified || recorded !== digest) {
      return new Response(null, { status: 403 })
    }
    const [receipt, tip] = await Promise.all([chainReader.getTransactionReceipt({ hash: intent.transaction }), chainReader.getBlockNumber()])
    const anchor = parseEventLogs({ abi: registryActions, eventName: 'EvidenceAnchored', logs: receipt.logs }).some(log =>
      getAddress(log.address) === address && log.args.taskId === taskId && log.args.version === version && log.args.digest === digest)
    if (receipt.status !== 'success' || receipt.blockNumber + 1n > tip || !anchor) return new Response(null, { status: 409 })
    const block = await chainReader.getBlock({ blockHash: receipt.blockHash })
    await savePublicEvidence(address, id.data, {
      version: intent.version, transaction: intent.transaction, digest,
      at: new Date(Number(block.timestamp) * 1000).toISOString(), markdown: intent.markdown,
    })
    return new Response(null, { status: 204 })
  } catch (error) {
    return new Response(null, { status: error instanceof SyntaxError || error instanceof Error && error.name === 'ZodError' ? 400 : 503 })
  }
}
