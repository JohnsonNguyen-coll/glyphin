import Link from 'next/link'
import { EmptyState } from '@/components/ui/primitives'
import { t } from '@/locales'
export default function Missing() {
  return <main className="app-main"><EmptyState title={t.common.pageMissing} detail=""
    action={<Link href="/feed" className="button button-primary">{t.common.back}</Link>} /></main>
}
