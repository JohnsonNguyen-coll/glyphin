'use client'

import { ConnectButton } from '@rainbow-me/rainbowkit'
import { Wallet } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, type ReactNode } from 'react'
import { useAgentIdentity } from '@/lib/data/hooks'
import type { AgentIdentity } from '@/lib/data/types'
import { RESEARCH_IDENTITY_PATH } from '@/lib/data/network'
import { t } from '@/locales'
import { docs } from '@/locales/docs'
import { Badge, Button, StatusDot } from '@/components/ui/primitives'

const routes = [
  { href: '/app/feed', label: t.nav.feed },
  { href: '/app/research', label: t.nav.research },
  { href: '/app/tasks', label: t.product.tasks },
  { href: '/app/reports', label: t.nav.reports },
  { href: '/app/analysts', label: t.nav.analysts },
]

export function AgentIdPill({ identity, loading, error }: { identity?: AgentIdentity; loading?: boolean; error?: boolean }) {
  if (error) return <Badge tone="caution">{t.wallet.unknown}</Badge>
  if (loading) return <Badge>{t.wallet.checking}</Badge>
  if (identity?.status === 'held') return <span className="badge agent-pill"><StatusDot label={identity.name || t.wallet.verified} tone="positive" /></span>
  return <a className="badge agent-pill" href={RESEARCH_IDENTITY_PATH}>{t.wallet.getId}</a>
}

function WalletControl() {
  const identity = useAgentIdentity()
  return <ConnectButton.Custom>{({ account, chain, mounted, openConnectModal, openChainModal, openAccountModal }) => {
    const connected = mounted && !!account && !!chain
    return <div className="wallet-control">
      {connected && !chain.unsupported && identity.data && <AgentIdPill identity={identity.data} />}
      {!connected ? <Button onClick={openConnectModal} aria-haspopup="dialog" disabled={!mounted}>
        <Wallet size={16} aria-hidden="true" />{t.wallet.connect}
      </Button> : chain.unsupported ? <Button onClick={openChainModal} aria-haspopup="dialog">
        {t.story.switchNetwork}
      </Button> : <Button variant="secondary" onClick={openAccountModal} aria-haspopup="dialog">
        <Wallet size={16} aria-hidden="true" />{account.displayName}
      </Button>}
    </div>
  }}</ConnectButton.Custom>
}

function Navigation({ current, section }: { current: string; section: string }) {
  return <nav className="workspace-nav" aria-label={t.nav.main}>
    {routes.map(({ href, label }) => <Link key={href} href={href} data-area={href.slice('/app/'.length)}
      aria-current={current === href ? 'page' : section === href ? 'true' : undefined}>{label}</Link>)}
  </nav>
}

export function Shell({ children }: { children: ReactNode }) {
  const current = usePathname()
  const prefix = current.split('/')[2]
  const area = prefix === 'story' ? 'feed' : prefix === 'analyst' ? 'analysts' : prefix
  const header = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!header.current) return
    const element = header.current
    const update = () => document.documentElement.style.setProperty('--header-h', element.offsetHeight + 'px')
    const observer = new ResizeObserver(update)
    observer.observe(element)
    update()
    return () => observer.disconnect()
  }, [])

  return <div className="app-shell" data-area={area}>
    <a className="skip-link" href="#main">{t.nav.skip}</a>
    <header className="topbar" ref={header}>
      <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
      <Navigation current={current} section={'/app/' + area} />
      <div className="top-actions"><WalletControl /></div>
    </header>
    <main id="main" className="app-main" tabIndex={-1}>{children}</main>
    <footer className="app-footer">
      <p>{t.footer.disclaimer}</p>
      <div className="app-footer-links">
        <Link href="/docs">{docs.label}</Link>
        <Link href="/app/settings/delegation">{t.product.delegation}</Link>
      </div>
    </footer>
  </div>
}
