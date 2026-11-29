import Link from 'next/link'
import { t } from '@/locales'
import { docPages, docs, docsHref, type DocPage } from '@/locales/docs'

export function DocsArticle({ page }: { page: DocPage }) {
  const index = docPages.indexOf(page)
  const previous = docPages[index - 1]
  const next = docPages[index + 1]

  return <article className="docs-article">
    <header className="docs-article-header">
      <p className="docs-article-group">{docs.groups[page.group]}</p>
      <h1>{page.title}</h1>
      <p className="docs-description">{page.description}</p>
      {page.action && <Link className="docs-button" href={page.action.href}>{page.action.label}</Link>}
    </header>
    {page.sections.map(section => <section className="docs-section" key={section.heading}>
      <h2>{section.heading}</h2>
      {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      {section.steps && <ol className="docs-steps">{section.steps.map((step, index) => <li key={step.title}>
        <span className="docs-step-number" aria-hidden="true">{index + 1}</span>
        <div><h3>{step.title}</h3><p>{step.detail}</p></div>
      </li>)}</ol>}
      {section.entries && <dl className="docs-reference">{section.entries.map(entry => <div key={entry.label}>
        <dt>{entry.label}</dt><dd>{entry.detail}</dd>
      </div>)}</dl>}
    </section>)}
    <nav className="docs-pagination" aria-label={docs.pageNavigation}>
      {previous && <Link href={docsHref(previous.slug)} rel="prev"><span>{t.ui.previous}</span><strong>{previous.label}</strong></Link>}
      {next && <Link href={docsHref(next.slug)} rel="next"><span>{t.ui.next}</span><strong>{next.label}</strong></Link>}
    </nav>
  </article>
}
