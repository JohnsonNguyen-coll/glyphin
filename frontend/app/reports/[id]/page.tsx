import { ReportDetail } from '@/components/features/reports'
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) { return <ReportDetail id={(await params).id} /> }
