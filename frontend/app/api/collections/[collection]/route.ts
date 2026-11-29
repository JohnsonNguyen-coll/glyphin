import type { Analyst, Report, ResearchBrief } from '@/lib/data/types'

export async function GET(_: Request, { params }: { params: Promise<{ collection: string }> }) {
  const { collection } = await params
  if (!['research', 'reports', 'analysts'].includes(collection)) return new Response(null, { status: 404 })
  const records: (ResearchBrief | Report | Analyst)[] = []
  return Response.json(records)
}
