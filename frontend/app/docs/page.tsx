import type { Metadata } from 'next'
import Link from 'next/link'
import { DocsContents } from '@/components/docs-contents'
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
      <nav className="landing-width docs-brandbar" aria-label={landing.nav}>
        <div className="docs-brand">
          <Link className="wordmark" href="/"><span className="wordmark-glyph" aria-hidden="true" />{t.brand}</Link>
          <Link href="/docs" className="docs-brand-label" aria-current="page">{docs.label}</Link>
        </div>
        <Link className="docs-button" href="/feed">{landing.launch}</Link>
      </nav>
    </header>
    <main id="docs-main" tabIndex={-1}>
      <header className="docs-intro">
        <div className="landing-width docs-hero">
          <div className="docs-hero-copy">
            <h1>{docs.title}</h1>
            <p>{docs.description}</p>
            <a className="docs-button" href="#quickstart">{docs.jumpToStart}</a>
          </div>
          <figure className="docs-pipeline">
            <figcaption>{docs.pipeline.title}</figcaption>
            <ol>{docs.pipeline.stages.map(stage => <li key={stage.label}>
              <span>{stage.label}</span><strong>{stage.text}</strong>
            </li>)}</ol>
          </figure>
        </div>
      </header>
      <DocsContents />
      <div className="landing-width docs-sections">
        {docs.sections.map(section => {
          const link = sectionLinks[section.id]
          return <section className="docs-section" id={section.id} aria-labelledby={section.id + '-heading'} key={section.id}>
            <h2 id={section.id + '-heading'}>{section.title}</h2>
            <div className="docs-section-content">
              {'paragraphs' in section && section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              {'steps' in section && <ol className="docs-steps">{section.steps.map((step, index) => <li key={step.title}>
                <span className="docs-step-number" aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div>
              </li>)}</ol>}
              {'note' in section && <aside className="docs-note"><h3>{section.note.title}</h3><p>{section.note.detail}</p></aside>}
              {'records' in section && <dl className="docs-reference">{section.records.map(record => <div key={record.label}>
                <dt>{record.label}</dt><dd>{record.detail}</dd>
              </div>)}</dl>}
              {'modules' in section && <dl className="docs-reference">{section.modules.map(module => <div key={module.path}>
                <dt><code>{module.path}</code></dt><dd>{module.detail}</dd>
              </div>)}</dl>}
              {link && <Link className="docs-button docs-button-secondary" href={link.href}>{link.label}</Link>}
            </div>
          </section>
        })}
      </div>
    </main>
    <PublicFooter onDocs />
  </div>
}
