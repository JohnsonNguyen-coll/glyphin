import { ReportPublish } from '@/components/features/report-publish'
import { taskIdSchema } from '@/lib/data/catalog-schema'

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ task?: string; version?: string }> }) {
  const params = await searchParams
  const task = taskIdSchema.safeParse(params.task)
  const version = taskIdSchema.safeParse(params.version)
  const seed = task.success && version.success && BigInt(version.data) < 2n ** 64n
    ? { task: task.data, version: version.data } : undefined
  return <ReportPublish seed={seed} />
}
