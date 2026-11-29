import Link from 'next/link'
import { t } from '@/locales'
import { landing } from '@/locales/landing'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { ResearchSimulation } from './research-simulation'
import { WaterSurface } from './water-surface'

export function LandingPage() {
  return <div className="landing-page">
    <a className="skip-link" href="#landing-main">{t.nav.skip}</a>
    <header className="landing-header">
      <nav className="landing-nav landing-width" aria-label={landing.nav}>
        <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
        <a className="landing-nav-link" href="#workflow">{landing.workflow}</a>
        <Link className="landing-button landing-nav-launch" href="/feed">{landing.launch}</Link>
      </nav>
    </header>
    <main id="landing-main" tabIndex={-1}>
      <section className="landing-hero" aria-labelledby="landing-title">
        <WaterSurface />
        <div className="landing-width landing-hero-inner">
          <h1 id="landing-title">{landing.headline}<br /><span>{landing.headlineSecond}</span></h1>
          <p>{landing.subtitle}</p>
          <div className="landing-actions">
            <Link className="landing-button" href="/feed">{landing.launch}</Link>
            <a className="landing-button landing-button-outline" href="#workflow">{landing.workflow}</a>
          </div>
        </div>
      </section>
      <section className="landing-width landing-workflow" id="workflow" aria-labelledby="workflow-title">
        <div className="landing-section-head">
          <div><p className="landing-kicker">{landing.simulation}</p><h2 id="workflow-title">{landing.flowTitle}</h2></div>
          <p>{landing.flowText}</p>
        </div>
        <ResearchSimulation />
      </section>
      <section className="landing-width landing-explore" id="explore" aria-labelledby="explore-title">
        <div className="landing-section-head">
          <h2 id="explore-title">{landing.workspaceTitle}</h2>
          <p>{landing.workspaceText}</p>
        </div>
        <div className="landing-areas">
          {landing.areas.map(area => <Link className="landing-area" key={area.href} href={area.href}>
            <h3>{area.label}</h3>
            <p>{area.description}</p>
          </Link>)}
        </div>
      </section>
      <section className="landing-evidence" aria-labelledby="evidence-title">
        <div className="landing-width landing-evidence-inner">
          <div className="landing-evidence-copy">
            <h2 id="evidence-title">{landing.evidenceTitle}</h2>
            <p>{landing.evidenceText}</p>
            <Link className="landing-button landing-button-outline" href="/reports">{landing.evidenceLink}</Link>
          </div>
          <figure className="landing-report">
            <figcaption><span>{landing.exampleLabel}</span><strong>{landing.exampleTitle}</strong></figcaption>
            <dl>{landing.exampleDetails.map(item => <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.detail}</dd>
            </div>)}</dl>
          </figure>
        </div>
      </section>
      <section className="landing-width landing-close" aria-labelledby="closing-title">
        <h2 id="closing-title">{landing.closing}</h2>
        <Link className="landing-button" href="/feed">{landing.launch}</Link>
      </section>
    </main>
    <footer className="landing-footer">
      <div className="landing-width">
        <div className="landing-footer-main">
          <div className="landing-footer-brand">
            <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
            <p>{landing.footerAbout}</p>
          </div>
          <nav className="landing-footer-nav" aria-label={landing.footerNav}>
            <div>
              <h2>{landing.footerApp}</h2>
              <ul>{landing.areas.map(area => <li key={area.href}><Link href={area.href}>{area.label}</Link></li>)}</ul>
            </div>
            <div>
              <h2>{landing.footerResources}</h2>
              <ul>
                <li><a href="#workflow">{landing.workflow}</a></li>
                <li><a href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a></li>
              </ul>
            </div>
          </nav>
        </div>
        <p className="landing-footer-note">{t.footer.disclaimer}</p>
      </div>
    </footer>
  </div>
}
