import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { getAddress, zeroAddress, type Hex } from 'viem'
import { z } from 'zod'
import { chainReader, configuredRegistry } from '@/lib/data/catalog-server'
import { hashSchema, taskIdSchema, walletSchema } from '@/lib/data/catalog-schema'
import { verifiedReport } from '@/lib/data/paid-report-server'
import { registryActions } from '@/lib/contracts/registry'
import { requestOrigin } from '@/lib/data/request-origin'

const result = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] })
const failure = (message: string) => ({ ...result({ error: message }), isError: true })

export async function POST(request: Request) {
  const origin = requestOrigin(request)
  if (request.headers.get('origin') && request.headers.get('origin') !== origin) return new Response(null, { status: 403 })
  const server = new McpServer({ name: 'glyphin', version: '1.0.0' })
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  server.registerTool('glyphin_public_task', {
    description: 'Read confirmed on-chain metadata for a public Glyphin task ID.',
    inputSchema: { id: taskIdSchema },
    annotations: { readOnlyHint: true },
  }, async ({ id }) => {
    try {
      const registry = configuredRegistry()
      if (!registry) return failure('Research registry unavailable')
      const [owner, , digest, isPublic, version] = await chainReader.readContract({
        address: registry, abi: registryActions, functionName: 'tasks', args: [BigInt(id)],
      })
      return isPublic && owner !== zeroAddress ? result({ id, digest, version: String(version), registry }) : failure('Public task unavailable')
    } catch { return failure('Could not read task') }
  })
  server.registerTool('glyphin_read_delegated_report', {
    description: 'Read a report when the assistant wallet has an active on-chain read delegation. Sign the exact newline-joined message using the assistant wallet. Lines: Glyphin MCP report access, endpoint origin, report hash lowercase, owner lowercase, assistant lowercase, expiration in epoch milliseconds (within 180 seconds).',
    inputSchema: { report: hashSchema, owner: walletSchema, assistant: walletSchema, expires: z.number().int(), signature: z.string().regex(/^0x[0-9a-f]+$/i).max(4096) },
    annotations: { readOnlyHint: true },
  }, async ({ report, owner, assistant, expires, signature }) => {
    try {
      const registry = configuredRegistry()
      if (!registry || expires < Date.now() || expires > Date.now() + 185000) return failure('Access unavailable')
      const message = ['Glyphin MCP report access', origin, report, owner.toLowerCase(), assistant.toLowerCase(), String(expires)].join('\n')
      if (!await chainReader.verifyMessage({ address: getAddress(assistant), message, signature: signature as Hex })) return failure('Invalid assistant signature')
      if (getAddress(owner) === getAddress(assistant)) return failure('A separate assistant delegation is required')
      if (!await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'hasReadDelegation', args: [report, owner, assistant] })) return failure('Read delegation unavailable')
      const data = await verifiedReport(report, owner)
      return data.status === 'ready' ? result(data.document) : failure('Verified report unavailable')
    } catch { return failure('Could not read report') }
  })
  await server.connect(transport)
  const response = await transport.handleRequest(request)
  if (response.headers.get('content-type')?.includes('application/json')) {
    const body = await response.text()
    await transport.close()
    return new Response(body, { status: response.status, headers: response.headers })
  }
  return response
}
