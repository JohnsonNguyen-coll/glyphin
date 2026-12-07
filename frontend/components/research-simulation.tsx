'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { landing } from '@/locales/landing'

const walkthrough = landing.walkthrough

export function ResearchSimulation() {
  const [step, setStep] = useState(0)
  const [inView, setInView] = useState(false)
  const [userControlled, setUserControlled] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const stage = walkthrough.steps[step]

  useEffect(() => {
    const element = panel.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= .4), { threshold: .4 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!inView || userControlled || step === walkthrough.steps.length - 1) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number

    function schedule() {
      window.clearTimeout(timer)
      if (!document.hidden && !reduced.matches) {
        timer = window.setTimeout(() => setStep(step + 1), 5000)
      }
    }

    schedule()
    document.addEventListener('visibilitychange', schedule)
    reduced.addEventListener('change', schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
      reduced.removeEventListener('change', schedule)
    }
  }, [inView, step, userControlled])

  return <div className="landing-simulation" ref={panel} onFocusCapture={() => setUserControlled(true)}>
    <nav className="simulation-steps" aria-label={landing.simulation}>
      {walkthrough.steps.map((item, index) => <button type="button" key={item.name}
        aria-current={step === index ? 'step' : undefined} aria-controls="research-walkthrough-preview"
        onClick={() => { setUserControlled(true); setStep(index) }}>
        <span aria-hidden="true">0{index + 1}</span>{item.name}
      </button>)}
    </nav>
    <div className="simulation-preview" id="research-walkthrough-preview" aria-live={userControlled ? 'polite' : 'off'} aria-atomic="true">
      <div className="simulation-content" key={stage.name}>
        <div className="simulation-summary">
          <span className="simulation-feature">{stage.feature}</span>
          <h3>{stage.title}</h3>
          <p>{stage.description}</p>
        </div>
        <dl className="simulation-facts">
          {stage.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
    </div>
    <div className="simulation-footer">
      <span>{walkthrough.note}</span>
      <Link className="landing-button landing-button-outline" href={stage.href}>{stage.link}</Link>
    </div>
  </div>
}
