import { captureEvidence, UnsupportedSource } from '../../../../backend/research/evidence'
import { capturePublishedArticle } from '../../../../backend/research/published-feed'

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url')
  if (!url || url.length > 2048) return new Response(null, { status: 400 })
  try {
    const result = await captureEvidence(url).catch(error => {
      if (error instanceof UnsupportedSource) return capturePublishedArticle(url)
      throw error
    })
    if (!result) return new Response(null, { status: 400 })
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return new Response(null, { status: 502 })
  }
}
