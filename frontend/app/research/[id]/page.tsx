import { notFound } from 'next/navigation'
import { maxUint256 } from 'viem'
import { TaskWorkspace } from '@/components/task-workspace'

export default async function ResearchTaskPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ contract?: string }>;
}) {
  const [{ id }, { contract }] = await Promise.all([params, searchParams])
  if (!/^[1-9]\d{0,77}$/.test(id) || BigInt(id) > maxUint256) notFound()
  return <TaskWorkspace id={id} requestedContract={contract} />
}
