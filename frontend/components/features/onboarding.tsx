'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useConnection } from 'wagmi'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useSavedBriefs } from '@/lib/data/briefs'
import { useWalletDialog } from '@/components/wallet-dialog'
import { ProgressBar } from '@/components/ui/research-primitives'
import { Badge, Button, Card, buttonStyles } from '@/components/ui/primitives'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { t } from '@/locales'

export function Onboarding() {
  const [dismissed, setDismissed] = useState(false)
  const [followed, setFollowed] = useState(false)
  const { address } = useConnection()
  const identity = useAgentIdentity()
  const tasks = useSavedBriefs()
  const connect = useWalletDialog()
  const made = tasks.data?.some(item => !!item.task) === true
  useEffect(() => {
    try {
      if (localStorage.getItem('glyphin.onboarding.dismissed') === 'true') setDismissed(true)
      const prefix = 'glyphin.follow.' + address?.toLowerCase() + '.'
      setFollowed(!!address && Object.keys(localStorage).some(key => key.startsWith(prefix) && localStorage.getItem(key) === 'true'))
    } catch { setFollowed(false) }
  }, [address])
  const flags = [!!address, identity.data?.status === 'held', made, followed]
  if (dismissed) return null
  return <Card className="onboarding-card">
    <div className="section-heading"><h2>{t.product.onboarding}</h2><Button variant="ghost" onClick={() => {
      setDismissed(true); try { localStorage.setItem('glyphin.onboarding.dismissed', 'true') } catch {}
    }}>{t.product.dismiss}</Button></div>
    <ProgressBar label={t.product.onboarding} value={flags.filter(Boolean).length} max={flags.length} />
    {!address ? <p>{t.product.onboard.automatic}</p>
      : identity.isError ? <div className="show-controls"><span role="status">{t.wallet.unknown}</span>
        <Button variant="ghost" onClick={() => void identity.refetch()}>{t.common.retry}</Button></div>
      : identity.isPending ? <p role="status">{t.wallet.checking}</p>
      : identity.data?.status === 'held' ? <p role="status">{t.wallet.verified}</p>
      : <div className="show-controls"><p role="status">{t.product.onboard.missing}</p>
        <a className={buttonStyles({ variant: 'ghost' })} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a></div>}
    <ol className="show-controls">
      {!address && <li><Button variant="secondary" onClick={connect}>{t.wallet.connect}</Button></li>}
      <li><a className={buttonStyles({ variant: 'secondary' })} href="#feed-results">{t.product.onboard.create}</a></li>
      <li><Link className={buttonStyles({ variant: 'secondary' })} href="/app/tasks">{t.product.onboard.follow}</Link></li>
    </ol>
    {made && <Badge tone="positive">{t.product.founding}</Badge>}
  </Card>
}
