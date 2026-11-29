export function GET() {
  const value = process.env.GLYPHIN_MCP_ENDPOINT
  try {
    const endpoint = value ? new URL(value) : undefined
    return Response.json({ endpoint: endpoint?.protocol === 'https:' && !endpoint.username && !endpoint.password && !endpoint.search ? endpoint.href : null })
  } catch { return Response.json({ endpoint: null }) }
}
