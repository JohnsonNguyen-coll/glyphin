import { z } from 'zod'
import { getNewsDiscovery } from '../../../../backend/research/news'

const input = z.object({ question: z.string().trim().min(1).max(1200) })

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 })
  const body = await request.text().catch(() => '')
  if (body.length > 8192) return new Response(null, { status: 413 })
  let value: unknown
  try { value = JSON.parse(body) }
  catch { return new Response(null, { status: 400 }) }
  const parsed = input.safeParse(value)
  if (!parsed.success) return new Response(null, { status: 400 })
  try {
    return Response.json(await getNewsDiscovery(parsed.data.question), { headers: { 'Cache-Control': 'no-store' } })
  } catch { return new Response(null, { status: 503 }) }
}
