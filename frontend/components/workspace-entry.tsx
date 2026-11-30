'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { useConnection } from 'wagmi'
import { Shell } from '@/components/shell'
import { Button, buttonStyles } from '@/components/ui/primitives'
import { useWalletDialog } from '@/components/wallet-dialog'
import { useAgentIdentity } from '@/lib/data/hooks'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { t } from '@/locales'

export function WorkspaceEntry({ children }: { children: ReactNode }) {
  const { address, status } = useConnection()
  const identity = useAgentIdentity()
  const openWallet = useWalletDialog()
  const copy = t.product.entry
  const connecting = status === 'connecting' || status === 'reconnecting'
  const held = !!address && !identity.isError && identity.data?.status === 'held'

  if (held && !connecting) return <Shell>{children}</Shell>

  return <div className="app-shell workspace-entry">
    <header className="workspace-entry-header">
      <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
      <Link href="/docs">{copy.guide}</Link>
    </header>
    <main className="workspace-entry-main">
      <section className="card workspace-entry-card" aria-labelledby="workspace-entry-title">
        <h1 id="workspace-entry-title">{copy.title}</h1>
        {connecting ? <p role="status">{t.wallet.connecting}</p>
          : !address ? <><p>{copy.description}</p><div className="show-controls">
            <Button onClick={openWallet}>{t.wallet.select}</Button>
            <a className={buttonStyles({ variant: 'ghost' })} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>
          </div></>
          : identity.isFetching || identity.isPending ? <p role="status">{t.wallet.checking}</p>
          : identity.isError ? <><p role="alert">{copy.checkFailed}</p><div className="show-controls">
            <Button onClick={() => void identity.refetch()}>{t.common.retry}</Button>
            <Button variant="secondary" onClick={openWallet}>{copy.manageWallet}</Button>
          </div></>
          : <><p role="status">{copy.missing}</p><div className="show-controls">
            <Button onClick={openWallet}>{copy.manageWallet}</Button>
            <a className={buttonStyles({ variant: 'ghost' })} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>
            <Button variant="ghost" onClick={() => void identity.refetch()}>{t.product.claimCheck}</Button>
          </div></>}
      </section>
    </main>
  </div>
}
