import Link from 'next/link'
import { t } from '@/locales'
import { landing } from '@/locales/landing'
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
      <section className="landing-width landing-close">
        <h2>{landing.closing}</h2>
        <Link className="landing-button" href="/feed">{landing.browseFeed}</Link>
      </section>
    </main>
    <footer className="landing-width landing-footer"><Link className="wordmark" href="/">{t.brand}</Link><p>{t.footer.disclaimer}</p></footer>
  </div>
}
