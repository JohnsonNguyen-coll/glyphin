import type { MouseEvent, ReactNode } from 'react'

// Adapted from React Bits Spotlight Card by David Haz.
// The application-local component keeps the pointer-tracked radial fill and static keyboard focus.
// See ../../THIRD_PARTY_NOTICES.md for the license.
export function SpotlightCard({ href, children }: { href: string; children: ReactNode }) {
  function positionLight(event: MouseEvent<HTMLAnchorElement>) {
    const card = event.currentTarget
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--spotlight-x', `${event.clientX - rect.left}px`)
    card.style.setProperty('--spotlight-y', `${event.clientY - rect.top}px`)
  }

  return <a className="app-card spotlight-card" href={href} onMouseMove={positionLight}>
    <span className="spotlight-card-light" aria-hidden="true" />
    <div className="app-card-content">{children}</div>
  </a>
}
