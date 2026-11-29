import { TriangleAlert } from 'lucide-react'
import { t } from '@/lib/i18n'
export function RiskBanner() {
  return <aside className="risk-banner" aria-label={t.risk.title}><TriangleAlert size={18} aria-hidden="true" /><div><strong>{t.risk.title}</strong><p>{t.risk.text}</p></div></aside>
}
