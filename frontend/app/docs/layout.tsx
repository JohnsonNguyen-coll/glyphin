import Link from 'next/link'
import type { ReactNode } from 'react'
import { DocsNavigation } from '@/components/docs-navigation'
import { DocsSearch } from '@/components/docs-search'
import { PublicFooter } from '@/components/public-footer'
import { t } from '@/locales'
import { docs } from '@/locales/docs'
import { landing } from '@/locales/landing'
import './docs.css'

export default function DocsLayout({ children }: { children: ReactNode }) {
  return <div className="landing-page docs-page">
    <a className="skip-link" href="#docs-main">{t.nav.skip}</a>
    <header className="docs-header">
      <nav className="landing-width docs-brandbar" aria-label={landing.nav}>
        <div className="docs-brand">
          <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
          <Link href="/docs" className="docs-brand-label">{docs.label}</Link>
        </div>
        <DocsSearch />
        <Link className="landing-button" href="/feed">{landing.launch}</Link>
      </nav>
    </header>
    <div className="landing-width docs-layout">
      <DocsNavigation />
      <main id="docs-main" tabIndex={-1}>{children}</main>
    </div>
    <PublicFooter onDocs />
  </div>
}
