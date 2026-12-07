import Link from 'next/link'
import { Suspense } from 'react'
import { t } from '@/locales'
import { docs } from '@/locales/docs'
import { landing } from '@/locales/landing'
import { briefingTopics } from '../../backend/research/news'
import { PublicFooter } from './public-footer'
import { ResearchSimulation } from './research-simulation'
import { WaterSurface } from './water-surface'
import { LandingBriefing, LandingBriefingSkeleton } from './landing-briefing'
import { LandingSectionRail } from './landing-section-rail'

export function LandingPage() {
  return <div className="landing-page">
    <a className="skip-link" href="#landing-main">{t.nav.skip}</a>
    <header className="landing-header">
      <nav className="landing-nav landing-width" aria-label={landing.nav}>
        <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
        <div className="landing-nav-links">
          <a className="landing-nav-link" href="#workflow">{landing.workflow}</a>
          <Link className="landing-nav-link" href="/docs">{docs.label}</Link>
        </div>
        <Link className="landing-button landing-nav-launch" href="/app/feed">{landing.launch}</Link>
      </nav>
    </header>
    <main id="landing-main" tabIndex={-1}>
      <LandingSectionRail />
      <section className="landing-hero" id="intro" aria-labelledby="landing-title">
        <WaterSurface />
        <div className="landing-width landing-hero-inner">
          <div className="landing-hero-copy">
            <h1 id="landing-title">{landing.headline}<br /><span>{landing.headlineSecond}</span></h1>
            <p>{landing.subtitle}</p>
            <div className="landing-actions">
              <Link className="landing-button" href="/app/feed">{landing.launch}</Link>
              <Link className="landing-button landing-button-outline" href="/app/research">{landing.ask}</Link>
            </div>
          </div>
          <Suspense fallback={<LandingBriefingSkeleton />}><LandingBriefing /></Suspense>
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
          {landing.areas.map(area => <Link className="landing-area" data-area={area.href.split('/').at(-1)} key={area.href} href={area.href}>
            <h3>{area.label}</h3>
            <p>{area.description}</p>
          </Link>)}
        </div>
      </section>
      <section className="landing-evidence" id="evidence" aria-labelledby="evidence-title">
        <div className="landing-width landing-evidence-inner">
          <div className="landing-evidence-copy">
            <h2 id="evidence-title">{landing.evidenceTitle}</h2>
            <p>{landing.evidenceText}</p>
            <Link className="landing-button landing-button-outline" href="/app/reports">{landing.evidenceLink}</Link>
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
      <section className="landing-close" id="start" aria-labelledby="closing-title">
        <WaterSurface variant="closing" />
        <div className="landing-width landing-close-inner">
          <div className="landing-close-copy">
            <h2 id="closing-title">{landing.closing} <span>{landing.closingAccent}</span></h2>
            <p>{landing.closingDetail}</p>
            <Link className="landing-button" href="/app/feed">{landing.launch}</Link>
          </div>
          <nav className="landing-close-topics" aria-label={landing.closingTopics}>
            <h3>{landing.closingTopics}</h3>
            {briefingTopics.map(topic => <Link data-topic={topic} key={topic} href={'/app/feed?category=' + topic}>
              {t.home.categories[topic]}
            </Link>)}
          </nav>
        </div>
      </section>
    </main>
    <PublicFooter />
  </div>
}
