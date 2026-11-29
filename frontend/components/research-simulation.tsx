'use client'

import { useEffect, useRef, useState } from 'react'
import { landing } from '@/locales/landing'

export function ResearchSimulation() {
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState(false)
  const [active, setActive] = useState(false)
  const [engaged, setEngaged] = useState(false)
  const display = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!display.current) return
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: .25 })
    observer.observe(display.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!active || selected || engaged || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep(current => (current + 1) % landing.stages.length)
    }, 5200)
    return () => window.clearInterval(timer)
  }, [active, selected, engaged])

  const stage = landing.stages[step]
  return <div className="landing-simulation" ref={display} data-stage={step} onMouseEnter={() => setEngaged(true)} onMouseLeave={() => setEngaged(false)}>
    <div className="simulation-controls" role="group" aria-label={landing.simulation}>
      {landing.stages.map((item, index) => <button key={item.label} type="button" aria-pressed={step === index}
        onClick={() => { setStep(index); setSelected(true) }}>
        {item.name}
      </button>)}
    </div>
    <div className="simulation-stage">
      <div className="simulation-art" aria-hidden="true">
        <div className="simulation-ring ring-outer" /><div className="simulation-ring ring-inner" />
        <div className="simulation-track"><i /><i /><i /><span /></div>
        <span className="simulation-core" />
      </div>
      <div className="simulation-copy" key={stage.label} aria-live={selected ? 'polite' : 'off'}>
        <span>{stage.context}</span>
        <h3>{stage.artifact}</h3>
        <p>{stage.detail}</p>
      </div>
    </div>
  </div>
}
