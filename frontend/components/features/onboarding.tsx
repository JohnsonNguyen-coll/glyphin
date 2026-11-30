'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useConnection } from 'wagmi'
import { useSavedBriefs } from '@/lib/data/briefs'
import { ProgressBar } from '@/components/ui/research-primitives'
import { Badge, Button, Card, buttonStyles } from '@/components/ui/primitives'
import { t } from '@/locales'

export function Onboarding() {
  const [dismissed, setDismissed] = useState(false)
  const [followed, setFollowed] = useState(false)
  const { address } = useConnection()
  const tasks = useSavedBriefs()
  const made = tasks.data?.some(item => !!item.task) === true
  useEffect(() => {
    try {
      if (localStorage.getItem('glyphin.onboarding.dismissed') === 'true') setDismissed(true)
      const prefix = 'glyphin.follow.' + address?.toLowerCase() + '.'
      setFollowed(!!address && Object.keys(localStorage).some(key => key.startsWith(prefix) && localStorage.getItem(key) === 'true'))
    } catch { setFollowed(false) }
  }, [address])
  const flags = [made, followed]
  if (dismissed) return null
  return <Card className="onboarding-card">
    <div className="section-heading"><h2>{t.product.onboarding}</h2><Button variant="ghost" onClick={() => {
      setDismissed(true); try { localStorage.setItem('glyphin.onboarding.dismissed', 'true') } catch {}
    }}>{t.product.dismiss}</Button></div>
    <ProgressBar label={t.product.onboarding} value={flags.filter(Boolean).length} max={flags.length} />
    <ol className="show-controls">
      <li><a className={buttonStyles({ variant: 'secondary' })} href="#feed-results">{t.product.onboard.create}</a></li>
      <li><Link className={buttonStyles({ variant: 'secondary' })} href="/tasks">{t.product.onboard.follow}</Link></li>
    </ol>
    {made && <Badge tone="positive">{t.product.founding}</Badge>}
  </Card>
}
