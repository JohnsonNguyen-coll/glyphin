'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, FileText, Newspaper, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useConnection, useConnect, useConnectors, useDisconnect } from 'wagmi'
import { useAgentIdentity } from '@/lib/data/hooks'
import type { AgentIdentity } from '@/lib/data/types'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { t } from '@/lib/i18n'
import { Badge, Button, StatusDot } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/overlays'
import { AddressChip } from '@/components/ui/address-chip'

const routes = [
  { href: '/feed', label: t.nav.feed, icon: Newspaper },
  { href: '/research', label: t.nav.research, icon: BookOpen },
  { href: '/reports', label: t.nav.reports, icon: FileText },
  { href: '/analysts', label: t.nav.analysts, icon: Users },
]

export function AgentIdPill({ identity, loading, error }: { identity?: AgentIdentity; loading?: boolean; error?: boolean }) {
  if (error) return <Badge tone="caution">{t.wallet.unknown}</Badge>
  if (loading) return <Badge>{t.wallet.checking}</Badge>
  if (identity?.status === 'held') return <span className="badge agent-pill"><StatusDot label={identity.name || t.wallet.verified} tone="positive" /></span>
  return <a className="badge agent-pill" href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>
}

function WalletControl() {
  const { address } = useConnection()
  const { mutate: connect, isPending, isError, reset } = useConnect()
  const connectors = useConnectors()
  const { mutate: disconnect } = useDisconnect()
  const identity = useAgentIdentity()
  return <div className="wallet-control">
    <AgentIdPill identity={identity.data} loading={!!address && identity.isPending} error={identity.isError} />
    <Modal title={t.wallet.select} description={t.wallet.description}
      trigger={<Button variant="secondary">{address ? address.slice(0, 6) + '…' + address.slice(-4) : t.wallet.connect}</Button>}
      onOpenChange={open => { if (open) reset() }}>
      {address ? <div className="wallet-list"><AddressChip address={address} /><Button variant="secondary" onClick={() => disconnect()}>{t.wallet.disconnect}</Button></div>
        : <div className="wallet-list">{connectors.length
          ? connectors.map(connector => <Button key={connector.uid} disabled={isPending} onClick={() => connect({ connector })}>{isPending ? t.wallet.connecting : connector.name}</Button>)
          : <p>{t.wallet.unavailable}</p>}
        {isError && <p role="alert">{t.wallet.failure}</p>}</div>}
    </Modal>
  </div>
}

function Navigation({ mobile = false }: { mobile?: boolean }) {
  const current = usePathname()
  return <nav className={mobile ? 'mobile-nav' : 'desktop-nav'} aria-label={mobile ? t.nav.mobile : t.nav.main}>
    {routes.map(({ href, label, icon: Icon }) => {
      const active = current === href || current === '/' && href === '/feed'
      return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{mobile && <Icon size={18} aria-hidden="true" />}{label}</Link>
    })}
  </nav>
}

export function Shell({ children, initialTheme }: { children: ReactNode; initialTheme: 'dark' | 'light' }) {
  const [theme, setTheme] = useState(initialTheme)
  const themeLabel = theme === 'dark' ? t.system.light : t.system.dark
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    document.cookie = 'glyphin-theme=' + next + '; Path=/; Max-Age=31536000; SameSite=Lax'
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main">{t.nav.skip}</a>
    <header className="topbar">
      <Link className="wordmark" href="/feed"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
      <Navigation />
      <div className="top-actions"><WalletControl /><Button variant="ghost" className="theme-button" onClick={toggleTheme}>{themeLabel}</Button></div>
    </header>
    <main id="main" className="app-main" tabIndex={-1}>{children}</main>
    <footer className="app-footer"><p>{t.footer.disclaimer}</p><Link href="/design-system">{t.nav.system}</Link></footer>
    <Navigation mobile />
  </div>
}
