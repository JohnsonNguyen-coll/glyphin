import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicFooter } from '@/components/public-footer'
import { t } from '@/locales'
import { docs } from '@/locales/docs'
import { landing } from '@/locales/landing'

export const metadata: Metadata = {
  title: docs.title,
  description: docs.description,
}

const sectionLinks: Partial<Record<(typeof docs.sections)[number]['id'], { label: string; href: string }>> = {
  quickstart: { label: docs.start, href: '/feed' },
  reports: { label: docs.exploreReports, href: '/reports' },
  mcp: { label: docs.openDelegation, href: '/settings/delegation' },
}

export default function DocsPage() {
  return <div className="landing-page docs-page">
    <a className="skip-link" href="#docs-main">{t.nav.skip}</a>
    <header className="docs-header">
      <nav className="landing-nav landing-width" aria-label={landing.nav}>
        <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
        <Link className="landing-button landing-nav-launch" href="/feed">{landing.launch}</Link>
      </nav>
    </header>
    <main id="docs-main" tabIndex={-1} className="landing-width docs-main">
      <header className="docs-intro">
        <h1>{docs.title}</h1>
        <p>{docs.description}</p>
      </header>
      <nav className="docs-contents" aria-label={docs.contents}>
        <ul>{docs.sections.map(section => <li key={section.id}><a href={'#' + section.id}>{section.title}</a></li>)}</ul>
      </nav>
      <div className="docs-sections">
        {docs.sections.map(section => {
          const link = sectionLinks[section.id]
          return <section className="docs-section" id={section.id} aria-labelledby={section.id + '-heading'} key={section.id}>
            <h2 id={section.id + '-heading'}>{section.title}</h2>
            {'paragraphs' in section && section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {'steps' in section && <ol className="docs-steps">{section.steps.map(step => <li key={step.title}>
              <h3>{step.title}</h3><p>{step.detail}</p>
            </li>)}</ol>}
            {link && <Link className="landing-button landing-button-outline" href={link.href}>{link.label}</Link>}
          </section>
        })}
      </div>
    </main>
    <PublicFooter onDocs />
  </div>
}
