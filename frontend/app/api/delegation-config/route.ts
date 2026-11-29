import { requestOrigin } from '@/lib/data/request-origin'

export function GET(request: Request) {
  const value = process.env.GLYPHIN_MCP_ENDPOINT
  const headers = { 'Cache-Control': 'no-store' }
  try {
    const endpoint = value ? new URL(value) : undefined
    if (endpoint?.protocol === 'https:' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash) {
      return Response.json({ endpoint: endpoint.href, local: false }, { headers })
    }
    const incoming = new URL(requestOrigin(request))
    const local = !value && process.env.NODE_ENV === 'development' && incoming.protocol === 'http:'
      && ['127.0.0.1', 'localhost', '[::1]'].includes(incoming.hostname)
    return Response.json({ endpoint: local ? new URL('/api/mcp', incoming).href : null, local }, { headers })
  } catch { return Response.json({ endpoint: null, local: false }, { headers }) }
}
