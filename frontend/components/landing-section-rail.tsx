'use client'

import { useEffect, useRef, useState } from 'react'
import { landing } from '@/locales/landing'

const sections = Object.entries(landing.sectionLabels)
const tourInterval = 10_000

export function LandingSectionRail() {
  const track = useRef<HTMLDivElement>(null)
  const tourButton = useRef<HTMLButtonElement>(null)
  const [active, setActive] = useState(0)
  const [touring, setTouring] = useState(false)

  useEffect(() => {
    const main = document.getElementById('landing-main')
    const stops = sections.map(([id]) => document.getElementById(id))
    let frame = 0

    function measure() {
      frame = 0
      const readingLine = Math.min(160, window.innerHeight * 0.3)
      const tops = stops.map(section => section?.getBoundingClientRect().top ?? Infinity)
      const atBottom = window.scrollY > 0
        && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      const nextIndex = tops.findIndex(top => top > readingLine)
      const index = atBottom || nextIndex === -1 ? sections.length - 1 : Math.max(0, nextIndex - 1)
      const next = tops[index + 1]
      const fraction = Number.isFinite(next)
        ? Math.max(0, Math.min(1, (readingLine - tops[index]) / (next - tops[index])))
        : 0

      track.current?.style.setProperty('--section-progress', String((index + fraction) / (sections.length - 1)))
      setActive(index)
    }

    function scheduleMeasure() {
      if (!frame) frame = requestAnimationFrame(measure)
    }

    const resize = new ResizeObserver(scheduleMeasure)
    if (main) resize.observe(main)
    window.addEventListener('scroll', scheduleMeasure, { passive: true })
    window.addEventListener('resize', scheduleMeasure)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', scheduleMeasure)
      window.removeEventListener('resize', scheduleMeasure)
    }
  }, [])

  useEffect(() => {
    if (!touring) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    function stop() { setTouring(false) }
    function stopOnPointer(event: PointerEvent) {
      if (!tourButton.current?.contains(event.target as Node)) stop()
    }
    function stopOnKey(event: KeyboardEvent) {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape', 'Tab'].includes(event.key)
        && event.target !== tourButton.current) stop()
    }

    const timeout = window.setTimeout(() => {
      const next = sections[active + 1]
      if (next && !motion.matches && !document.hidden) {
        document.getElementById(next[0])?.scrollIntoView({ behavior: 'smooth' })
      } else {
        stop()
      }
    }, tourInterval)

    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('pointerdown', stopOnPointer)
    window.addEventListener('keydown', stopOnKey)
    document.addEventListener('visibilitychange', stop)
    motion.addEventListener('change', stop)
    return () => {
      window.clearTimeout(timeout)
      window.removeEventListener('wheel', stop)
      window.removeEventListener('pointerdown', stopOnPointer)
      window.removeEventListener('keydown', stopOnKey)
      document.removeEventListener('visibilitychange', stop)
      motion.removeEventListener('change', stop)
    }
  }, [active, touring])

  function toggleTour() {
    if (touring) {
      setTouring(false)
      return
    }
    if (active === sections.length - 1) {
      document.getElementById(sections[0][0])?.scrollIntoView({ behavior: 'smooth' })
    }
    setTouring(true)
  }

  return <nav className="landing-section-rail" aria-label={landing.sectionNav}>
    <div className="landing-section-stops" ref={track}>
      <span className="landing-section-track" aria-hidden="true"><span /></span>
      {sections.map(([id, label], index) => <a className="landing-section-stop" key={id} href={'#' + id}
        aria-current={index === active ? 'location' : undefined} onClick={() => setTouring(false)}>
        <span className="landing-section-label">{label}</span>
      </a>)}
    </div>
    <button className="landing-section-tour" type="button" ref={tourButton} aria-label={landing.tourLabel}
      aria-pressed={touring} onClick={toggleTour}>{landing.tour}</button>
  </nav>
}
