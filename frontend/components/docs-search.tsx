'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { docPages, docs, docsHref, docsSectionId } from '@/locales/docs'

const searchIndex = docPages.flatMap(page => page.sections.map(section => ({
  title: section.heading,
  page: page.label,
  href: docsHref(page.slug) + '#' + docsSectionId(section.heading),
  keywords: [page.label, page.title, section.heading].join(' ').toLowerCase(),
  text: [
    ...(section.paragraphs ?? []),
    ...(section.steps ?? []).map(step => step.title + ' ' + step.detail),
    ...(section.entries ?? []).map(entry => entry.label + ' ' + entry.detail),
    section.code,
    section.note,
  ].join(' ').toLowerCase(),
})))

export function DocsSearch() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const results = words.length ? searchIndex
    .filter(item => words.every(word => item.keywords.includes(word) || item.text.includes(word)))
    .map(item => ({ ...item, score: words.filter(word => item.keywords.includes(word)).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 7) : []
  const visible = open && words.length > 0

  function close() {
    setQuery('')
    setOpen(false)
  }

  return <form className="docs-search" role="search" aria-label={docs.searchLabel}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.currentTarget.querySelector('input')?.focus()
        setOpen(false)
      }
    }}
    onSubmit={event => {
      event.preventDefault()
      if (results[0]) {
        router.push(results[0].href)
        close()
      }
    }}>
    <input type="search" aria-label={docs.searchLabel} placeholder={docs.searchPlaceholder} value={query}
      maxLength={100} onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setOpen(true) }} />
    {visible && <div className="docs-search-results">
      {results.length ? <ul aria-label={docs.searchResults}>{results.map(result => <li key={result.href}>
        <Link href={result.href} onClick={close}><strong>{result.title}</strong><span>{result.page}</span></Link>
      </li>)}</ul> : <p role="status">{docs.searchEmpty}</p>}
    </div>}
  </form>
}
