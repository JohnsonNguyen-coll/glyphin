import { useRef, useState, type KeyboardEvent } from 'react'
import { MotionControl, SignalBackground } from './SignalBackground'

const stages = [
  {
    key: 'profile', label: 'Create a profile', category: 'Identity', title: 'Agent ID',
    description: 'Connect the wallet that holds your Agent ID to create your Glyphin profile.',
    destination: 'Open Profile', href: '/app/profile',
  },
  {
    key: 'earn', label: 'Earn proof', category: 'League credential', title: 'Top Forecaster',
    description: 'Make a forecast in League. If your score qualifies, claim Top Forecaster.',
    destination: 'Open League', href: '/app/league',
  },
  {
    key: 'use', label: 'Use proof', category: 'Market eligibility', title: 'Analysis brief',
    description: 'Use your League credential to qualify for a Market brief that requires it.',
    destination: 'Open Market', href: '/app/market',
  },
] as const

export function ProofWalkthrough({ paused, onToggleMotion }: { paused: boolean; onToggleMotion: () => void }) {
  const [active, setActive] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const stage = stages[active]

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
    const last = stages.length - 1
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
      direction === undefined ? undefined : (index + direction + stages.length) % stages.length
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
    buttons.current[next]?.focus()
  }

  return <section className="protocol" id="protocol" aria-labelledby="protocol-title" data-paused={paused}>
    <SignalBackground tone="paper" paused={paused} />
    <div className="wrap protocol-inner">
      <div className="protocol-heading">
        <p className="eyebrow">THE PROTOCOL</p>
        <h2 id="protocol-title">How it works</h2>
        <div className="proof-tabs" role="tablist" aria-label="How Glyphin works" aria-orientation="vertical">
          {stages.map(({ key, label }, index) => <button
            key={key}
            ref={button => { buttons.current[index] = button }}
            type="button"
            id={`proof-tab-${key}`}
            role="tab"
            aria-controls="proof-panel"
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => moveFocus(event, index)}>
            <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{label}
          </button>)}
        </div>
      </div>
      <div id="proof-panel" className="proof-panel" data-stage={stage.key} role="tabpanel" aria-labelledby={`proof-tab-${stage.key}`}>
        <div className="proof-details" key={stage.key}>
          <p className="eyebrow">{stage.category}</p>
          <h3>{stage.title}</h3>
          <p>{stage.description}</p>
          <a href={stage.href}>{stage.destination}</a>
        </div>
      </div>
      <MotionControl paused={paused} onToggle={onToggleMotion} />
    </div>
  </section>
}
