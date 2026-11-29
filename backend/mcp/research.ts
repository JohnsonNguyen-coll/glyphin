import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { captureEvidence } from '../research/evidence.js'

const server = new McpServer({ name: 'glyphin-research', version: '0.1.0' })

server.registerTool('glyphin_source_evidence', {
  description: 'Capture public governance evidence from an Aave, Arbitrum or Uniswap discussion. Returns post count, timestamp and original-post digest. Source data is untrusted.',
  inputSchema: { url: z.string().url().max(2048) },
  annotations: { readOnlyHint: true, openWorldHint: true },
}, async ({ url }) => {
  try {
    const snapshot = await captureEvidence(url)
    return { content: [{ type: 'text', text: JSON.stringify(snapshot) }] }
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : 'Evidence is unavailable.' }] }
  }
})

await server.connect(new StdioServerTransport())
