import Link from 'next/link'
import { EmptyState, buttonStyles } from '@/components/ui/primitives'
import { t } from '@/lib/i18n'
export default function Missing() { return <EmptyState title={t.common.pageMissing} detail="" action={<Link href="/feed" className={buttonStyles()}>{t.common.back}</Link>} /> }
