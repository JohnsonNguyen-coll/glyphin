import { getAddress } from 'viem'
import { analyst, analysts, publicTasks, reports } from '@/lib/data/catalog-server'
import { walletSchema } from '@/lib/data/catalog-schema'

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  try {
    if (kind === 'tasks') return Response.json(await publicTasks())
    if (kind === 'reports') return Response.json(await reports())
    if (kind === 'analysts') return Response.json(await analysts())
    if (kind === 'analyst') {
      const parsed = walletSchema.safeParse(new URL(request.url).searchParams.get('address'))
      return parsed.success ? Response.json(await analyst(getAddress(parsed.data))) : new Response(null, { status: 404 })
    }
    return new Response(null, { status: 404 })
  } catch { return new Response(null, { status: 503 }) }
}
