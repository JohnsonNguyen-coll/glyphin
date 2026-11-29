import { getResearchIndex } from '@/lib/data/research-index'
export async function GET() { return Response.json((await getResearchIndex()).metrics) }
