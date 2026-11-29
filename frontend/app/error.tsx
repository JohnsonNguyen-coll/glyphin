'use client'
import { ErrorState } from '@/components/ui/primitives'
import { t } from '@/lib/i18n'
export default function Error({ reset }: { reset: () => void }) { return <ErrorState detail={t.common.unexpected} onRetry={reset} /> }
