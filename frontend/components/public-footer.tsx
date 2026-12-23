import Link from 'next/link'
import { t } from '@/locales'
import { docs } from '@/locales/docs'
import { landing } from '@/locales/landing'
import { RESEARCH_IDENTITY_PATH } from '@/lib/data/network'

export function PublicFooter({ onDocs = false }: { onDocs?: boolean }) {
  return <footer className="landing-footer">
    <div className="landing-width">
      <div className="landing-footer-main">
        <div className="landing-footer-brand">
          <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
          <p>{landing.footerAbout}</p>
          <a href="https://www.arc.io/" target="_blank" rel="noreferrer">Built on Arc</a>
        </div>
        <nav className="landing-footer-nav" aria-label={landing.footerNav}>
          <div>
            <h2>{landing.footerApp}</h2>
            <ul>{landing.areas.map(area => <li key={area.href}><Link href={area.href}>{area.label}</Link></li>)}</ul>
          </div>
          <div>
            <h2>{landing.footerResources}</h2>
            <ul>
              <li><a href={onDocs ? '/#workflow' : '#workflow'}>{landing.workflow}</a></li>
              <li><Link href="/docs" aria-current={onDocs ? 'page' : undefined}>{docs.label}</Link></li>
              <li><a href={RESEARCH_IDENTITY_PATH}>{t.wallet.getId}</a></li>
            </ul>
          </div>
        </nav>
      </div>
      <p className="landing-footer-note">{t.footer.disclaimer}</p>
    </div>
  </footer>
}
