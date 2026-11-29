'use client'

import { useEffect, useRef, useState } from 'react'
import { docs } from '@/locales/docs'

export function DocsContents() {
  const nav = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<string>(docs.sections[0].id)

  useEffect(() => {
    const sections = docs.sections.flatMap(({ id }) => {
      const section = document.getElementById(id)
      return section ? [section] : []
    }).reverse()
    let frame = 0
    function update() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const marker = Math.max(0, nav.current?.getBoundingClientRect().bottom ?? 0) + 36
        const visible = sections.find(section => section.getBoundingClientRect().top <= marker)
        setCurrent(visible?.id ?? docs.sections[0].id)
      })
    }
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    update()
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      cancelAnimationFrame(frame)
    }
  }, [])

  return <nav className="docs-contents" aria-label={docs.contents} ref={nav}>
    <div className="landing-width docs-contents-inner">
      <span className="docs-contents-title" aria-hidden="true">{docs.contents}</span>
      <ul>{docs.sections.map(section => <li key={section.id}>
        <a href={'#' + section.id} aria-current={current === section.id ? 'location' : undefined}>{section.tab}</a>
      </li>)}</ul>
    </div>
  </nav>
}
