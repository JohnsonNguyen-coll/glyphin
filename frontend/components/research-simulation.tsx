'use client'

import Link from 'next/link'
import { useState } from 'react'
import { landing } from '@/locales/landing'

const walkthrough = landing.walkthrough

export function ResearchSimulation() {
  const [step, setStep] = useState(0)
  const stage = walkthrough.steps[step]

  return <div className="landing-simulation">
    <nav className="simulation-steps" aria-label={landing.simulation}>
      {walkthrough.steps.map((item, index) => <button type="button" key={item.name}
        aria-current={step === index ? 'step' : undefined} aria-controls="research-walkthrough-preview"
        onClick={() => setStep(index)}>
        <span aria-hidden="true">0{index + 1}</span>{item.name}
      </button>)}
    </nav>
    <div className="simulation-preview" id="research-walkthrough-preview" aria-live="polite" aria-atomic="true">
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
      <div className="simulation-actions">
        <Link className="landing-button landing-button-outline" href={stage.href}>{stage.link}</Link>
        <button type="button" className="landing-button"
          onClick={() => setStep((step + 1) % walkthrough.steps.length)}>
          {step === walkthrough.steps.length - 1 ? walkthrough.restart : walkthrough.next}
        </button>
      </div>
    </div>
  </div>
}
