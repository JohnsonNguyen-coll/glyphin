'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { DocsSearch } from '@/components/docs-search'
import { docPages, docs, docsHref, type DocPage } from '@/locales/docs'

export function DocsNavigation() {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (pathname !== '/docs') return
    function redirectOldSection() {
      const slug = window.location.hash.slice(1)
      if (slug !== 'overview' && docPages.some(page => page.slug === slug)) router.replace(docsHref(slug))
    }
    redirectOldSection()
    window.addEventListener('hashchange', redirectOldSection)
    return () => window.removeEventListener('hashchange', redirectOldSection)
  }, [pathname, router])

  return <aside className="docs-sidebar" data-open={open}>
    <DocsSearch />
    <button className="docs-menu-button" type="button" aria-expanded={open} aria-controls="docs-topics"
      onClick={() => setOpen(value => !value)}>{docs.topics}</button>
    <nav id="docs-topics" aria-label={docs.navigation}>
      {(Object.keys(docs.groups) as DocPage['group'][]).map(group => <div className="docs-nav-group" key={group}>
        <h2 className="docs-nav-title" id={'docs-nav-' + group}>{docs.groups[group]}</h2>
        <ul aria-labelledby={'docs-nav-' + group}>{docPages.filter(page => page.group === group).map(page => {
          const href = docsHref(page.slug)
          return <li key={page.slug}><Link href={href} aria-current={pathname === href ? 'page' : undefined}
            onClick={() => setOpen(false)}>{page.label}</Link></li>
        })}</ul>
      </div>)}
    </nav>
  </aside>
}
