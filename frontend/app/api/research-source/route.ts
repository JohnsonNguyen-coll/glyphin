import { captureEvidence, UnsupportedSource } from '../../../../backend/research/evidence'

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url')
  if (!url || url.length > 2048) return new Response(null, { status: 400 })
  try {
    return Response.json(await captureEvidence(url), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return new Response(null, { status: error instanceof UnsupportedSource ? 400 : 502 })
  }
}
