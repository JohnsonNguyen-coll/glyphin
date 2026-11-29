import { createServer } from 'node:http'
import { researchEvidence } from './evidence.js'
import { researchFeed } from './feed.js'

const port = Number(process.env.GLYPHIN_RESEARCH_PORT ?? 8788)
const handlers = new Map([['/api/research/feed', researchFeed], ['/api/research/evidence', researchEvidence]])
createServer((request, response) => {
  const handler = handlers.get((request.url ?? '').split('?')[0])
  if (!handler) { response.writeHead(404).end(); return }
  void handler(request, response).catch(() => {
    if (response.headersSent) response.end()
    else response.writeHead(500).end()
  })
}).listen(port, '127.0.0.1', () => console.log(`Glyphin research API on http://127.0.0.1:${port}`))
