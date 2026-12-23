'use client'
import Link from 'next/link'
import { useEffect, useRef, type ReactNode } from 'react'
import { useConnection, useSwitchChain } from 'wagmi'
import { arcTestnet } from 'viem/chains'
import { useAgentIdentity } from '@/lib/data/hooks'
import { RESEARCH_IDENTITY_PATH } from '@/lib/data/network'
import { useWalletDialog } from '@/components/wallet-dialog'
import { Badge, Button, Card, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/feedback'
import { t } from '@/locales'

export function Gate({ requires, children }: { requires: 'wallet' | 'network' | 'agentId'; children: ReactNode }) {
  const { address, chainId, status } = useConnection()
  const identity = useAgentIdentity()
  const connect = useWalletDialog()
  const network = useSwitchChain()
  const toast = useToast()
  const waiting = useRef(false)
  const held = identity.data?.status === 'held'
  useEffect(() => {
    if (held && waiting.current) { waiting.current = false; toast({ title: t.wallet.verified }) }
  }, [held, toast])
  if (status === 'reconnecting' || status === 'connecting') return <LoadingState />
  if (!address) return <Card className="feature-gate"><h2>{t.wallet.connect}</h2><p>{t.product.gateWallet}</p>
    <div className="show-controls"><Button onClick={connect}>{t.wallet.connect}</Button><Link href="/app/feed" className={buttonStyles({ variant: 'secondary' })}>{t.product.guest}</Link></div></Card>
  if (requires !== 'wallet' && chainId !== arcTestnet.id) return <Card className="feature-gate"><h2>{t.story.switchNetwork}</h2><p>{t.wallet.wrongChain}</p>
    <Button disabled={network.isPending} onClick={() => network.mutate({ chainId: arcTestnet.id })}>{t.story.switchNetwork}</Button>
    {network.isError && <p role="alert">{t.story.networkFailed}</p>}</Card>
  if (requires === 'agentId') {
    if (identity.isPending) return <LoadingState />
    if (identity.isError) return <ErrorState detail={t.wallet.unknown} onRetry={() => void identity.refetch()} />
    if (!held) return <Card className="feature-gate"><h2>{t.tracking.gateTitle}</h2><p>{t.product.gateAgent}</p>
      <p>{t.product.claimPath}</p><div className="show-controls">
        <a className={buttonStyles({ variant: 'secondary' })} href={RESEARCH_IDENTITY_PATH}>{t.wallet.getId}</a>
        <Button disabled={identity.isFetching} onClick={() => { waiting.current = true; void identity.refetch() }}>{t.product.claimCheck}</Button>
      </div></Card>
  }
  return children
}

export function AgentLabel({ name }: { name?: string | null }) {
  return <Badge>{name || t.wallet.verified}</Badge>
}
