'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useReducedMotion } from 'framer-motion'
import { landing } from '@/locales/landing'

const example = landing.walkthroughExample

function SourcePreview() {
  return <article className="walkthrough-card walkthrough-source">
    <div className="walkthrough-card-bar"><span>{example.publisher}</span><span>{example.sourceType}</span></div>
    <h4>{example.sourceTitle}</h4>
    <p>{example.sourceSummary}</p>
    <a className="walkthrough-card-link" href={example.sourceUrl} target="_blank" rel="noreferrer">{example.openProposal}</a>
  </article>
}

function TaskPreview() {
  return <article className="walkthrough-card walkthrough-task">
    <div className="walkthrough-card-bar"><span>{example.taskTitle}</span><span className="walkthrough-tag">{example.taskIdentity}</span></div>
    <h4>{example.question}</h4>
    <div className="walkthrough-fields">
      <div><span>{example.taskSource}</span><strong>{example.publisher}</strong></div>
      <div><span>{example.taskCheck}</span><strong>{example.taskCheckValue}</strong></div>
    </div>
  </article>
}

function EvidencePreview() {
  return <article className="walkthrough-card walkthrough-evidence">
    <div className="walkthrough-card-bar"><span>{example.evidenceTitle}</span><span className="walkthrough-tag">{example.proposalId}</span></div>
    <h4>{example.result}</h4>
    <ul className="walkthrough-receipts">
      {example.receipts.map(receipt => <li key={receipt.network}>
        <a href={receipt.url} target="_blank" rel="noreferrer">
          <span><strong>{receipt.network}</strong><small>{receipt.result}</small></span>
          <span>{example.receiptLink}</span>
        </a>
      </li>)}
    </ul>
  </article>
}

const previews = [SourcePreview, TaskPreview, EvidencePreview]

export function ResearchSimulation() {
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState(false)
  const [active, setActive] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const reduceMotion = useReducedMotion()
  const display = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!display.current) return
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: .25 })
    observer.observe(display.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!active || selected || hovered || focused || reduceMotion) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep(current => (current + 1) % landing.stages.length)
    }, 5200)
    return () => window.clearInterval(timer)
  }, [active, selected, hovered, focused, reduceMotion])

  const stage = landing.stages[step]
  const Preview = previews[step]
  return <div className="landing-simulation" ref={display} data-stage={step}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <div className="simulation-controls" role="group" aria-label={landing.simulation}>
      {landing.stages.map((item, index) => <button key={item.label} type="button" aria-pressed={step === index}
        onClick={() => { setStep(index); setSelected(true) }}>
        {item.name}
      </button>)}
    </div>
    <div className="simulation-stage">
      <div className="simulation-copy" key={stage.label} aria-live={selected ? 'polite' : 'off'}>
        <span>{stage.context}</span>
        <h3>{stage.artifact}</h3>
        <p>{stage.detail}</p>
        <Link className="landing-button landing-button-outline simulation-action" href={stage.href}>{stage.action}</Link>
      </div>
      <div className="simulation-art">
        <div className="walkthrough-frame" key={stage.label}>
          <Preview />
        </div>
      </div>
    </div>
  </div>
}
