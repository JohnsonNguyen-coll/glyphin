import { getAddress, type Hex } from 'viem'
import { monitorIntent, monitorMessage } from '../../../../../backend/research/monitor-model'
import { officialTopic, UnsupportedSource } from '../../../../../backend/research/evidence'
import {
  currentMonitorCommand, monitorDirectory, monitorTaskDirectory, monitorView, saveMonitorCommand,
} from '../../../../../backend/research/monitor-store'
import { registryActions } from '@/lib/contracts/registry'
import { taskIdSchema, walletSchema } from '@/lib/data/catalog-schema'
import { chainReader, configuredRegistry } from '@/lib/data/catalog-server'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { requestOrigin } from '@/lib/data/request-origin'
import { z } from 'zod'

type Route = { params: Promise<{ id: string }> }
const signed = monitorIntent.extend({ owner: walletSchema, signature: z.string().regex(/^0x[0-9a-f]+$/i).max(4096) })

export async function GET(_: Request, { params }: Route) {
  const id = taskIdSchema.safeParse((await params).id)
  if (!id.success) return new Response(null, { status: 404 })
  const registry = configuredRegistry()
  const root = monitorDirectory()
  if (!registry || !root) return Response.json({ available: false })
  try {
    return Response.json(await monitorView(monitorTaskDirectory(root, registry, id.data)), { headers: { 'Cache-Control': 'no-store' } })
  } catch { return new Response(null, { status: 503 }) }
}

export async function PUT(request: Request, { params }: Route) {
  const id = taskIdSchema.safeParse((await params).id)
  if (!id.success) return new Response(null, { status: 404 })
  const registry = configuredRegistry()
  const root = monitorDirectory()
  if (!registry || !root) return new Response(null, { status: 503 })
  try {
    const body = await request.text()
    if (body.length > 10_000) return new Response(null, { status: 413 })
    const data = signed.parse(JSON.parse(body))
    const now = Date.now()
    if (data.issued < now - 180_000 || data.issued > now + 30_000) return new Response(null, { status: 403 })
    const owner = getAddress(data.owner)
    const source = officialTopic(data.source).url
    const task = BigInt(id.data)
    const [official, record, verified, eligible] = await Promise.all([
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' }),
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'tasks', args: [task] }),
      chainReader.verifyMessage({ address: owner, signature: data.signature as Hex,
        message: monitorMessage(requestOrigin(request), registry, id.data, owner, data) }),
      data.action === 'start' ? chainReader.readContract({ address: registry, abi: registryActions, functionName: 'isAgent', args: [owner] }) : true,
    ])
    if (getAddress(official) !== AGENT_ID_REGISTRY || getAddress(record[0]) !== owner || !record[3] || !verified || !eligible) {
      return new Response(null, { status: 403 })
    }
    const directory = monitorTaskDirectory(root, registry, id.data)
    const existing = await currentMonitorCommand(directory)
    if (existing && data.issued <= existing.issued) return new Response(null, { status: 409 })
    const previousRun = data.action === 'stop' ? existing?.action === 'start' ? existing.issued : existing?.previousRun : undefined
    await saveMonitorCommand(directory, { owner, action: data.action, days: data.days, issued: data.issued, source, previousRun })
    return Response.json(await monitorView(directory), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return new Response(null, { status: error instanceof SyntaxError || error instanceof UnsupportedSource || error instanceof z.ZodError ? 400 : 503 })
  }
}
