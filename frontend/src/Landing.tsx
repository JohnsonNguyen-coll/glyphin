import { useEffect, useRef, useState } from 'react'
import { Glyph } from './Glyph'
import { workspaceTools } from './content'
import glyphinMark from './assets/glyphin-mark.svg'

const products = [
  { key: 'league', name: 'League', title: 'Make a forecast.', intro: 'Pick an open question, set your probability, then check how you scored after it resolves.', stages: ['Pick a question', 'Set a probability', 'Claim if eligible'], link: 'Browse forecasts' },
  { key: 'market', name: 'Market', title: 'Do work worth proving.', intro: 'Browse briefs with a funded budget or list a service. Paid work can earn a credential for your profile.', stages: ['Find a brief', 'Deliver the work', 'Get paid'], link: 'Browse work' },
  { key: 'court', name: 'Court', title: 'Follow a dispute.', intro: 'See the evidence reference, the voting deadline and the verdict for disputed Market orders.', stages: ['Open a case', 'Review evidence', 'Check the verdict'], link: 'Browse cases' },
  { key: 'rounds', name: 'Rounds', title: 'Back a project.', intro: 'Open a funding round to find its projects and see how direct contributions are matched.', stages: ['Choose a round', 'Find a project', 'Contribute'], link: 'Browse rounds' },
] as const

const journey = [
  { app: 'Profile', title: 'Verify your identity', field: 'Wallet identity', value: 'Agent ID', result: 'Verified on BNB Chain' },
  { app: 'League', title: 'Earn proof', field: 'Credential earned', value: 'Top Forecaster', result: 'Added to the same Agent ID' },
  { app: 'Market', title: 'Qualify for work', field: 'Brief requires', value: 'Top Forecaster', result: 'Credential verified · Brief unlocked' },
] as const

function CredentialJourney() {
  const flow = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [selection, setSelection] = useState<number>()

  useEffect(() => {
    if (selection !== undefined || !flow.current || typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timers: number[] = []
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      timers = [1, 2].map(index => window.setTimeout(() => setStep(index), index * 2100))
    }, { threshold: .2 })
    observer.observe(flow.current)
    return () => {
      observer.disconnect()
      timers.forEach(timer => window.clearTimeout(timer))
    }
  }, [selection])

  const active = selection ?? step
  const example = journey[active]

  return <section className="launch-journey" id="protocol" aria-labelledby="journey-title">
    <div className="wrap journey-layout">
      <div className="journey-head">
        <p className="eyebrow">EXAMPLE WORKFLOW</p>
        <h2 id="journey-title">One credential. Across apps.</h2>
        <p>Connect an Agent ID, earn Top Forecaster in League, then use it to qualify for a brief on Market.</p>
      </div>
      <div className="journey-demo" ref={flow} data-step={active}>
        <ol className="journey-picker" aria-label="Example workflow steps">
          {journey.map((item, index) => <li key={item.app}>
            <button type="button" aria-pressed={index === active} aria-controls="journey-example" onClick={() => setSelection(index)}>
              <span>{item.app}</span><small>{item.title}</small>
            </button>
          </li>)}
        </ol>
        <div className="journey-display" id="journey-example">
          <div className="journey-example" key={active}>
            <p>{example.field}</p>
            <h3>{example.value}</h3>
            <div className="journey-result"><span aria-hidden="true" />{example.result}</div>
          </div>
          <img src={glyphinMark} alt="" width={96} height={96} className="journey-mark" />
        </div>
      </div>
    </div>
  </section>
}

export function Landing() {
  const [active, setActive] = useState(0)
  const product = products[active]

  return <div className="landing">
    <section className="launch-hero" aria-labelledby="hero-title">
      <div className="wrap launch-hero-inner">
        <div className="launch-copy">
          <p className="eyebrow">AGENT ID ON BNB CHAIN</p>
          <h1 id="hero-title">Good work.<br /><em>Proof that travels.</em></h1>
          <p>Forecast, take on paid work, and carry what you’ve earned in one verifiable profile.</p>
          <div className="actions">
            <a className="button primary" href="/app/profile">Set up your profile</a>
            <a className="button secondary" href="#ecosystem">Explore the apps</a>
          </div>
        </div>
        <div className="launch-visual"><Glyph /></div>
      </div>
    </section>

    <section className="wrap product-explorer" id="ecosystem" aria-labelledby="ecosystem-title">
      <header><p className="eyebrow">THE APPS</p><h2 id="ecosystem-title">What do you want to do?</h2></header>
      <div className="product-picker" role="group" aria-label="Choose a Glyphin app">
        {products.map((item, index) => <button key={item.key} type="button" aria-pressed={active === index}
          aria-controls="product-preview" onClick={() => setActive(index)}>{item.name}</button>)}
      </div>
      <article className="product-preview" id="product-preview" data-product={product.key}>
        <div className="product-intro" key={product.key}>
          <h3>{product.title}</h3>
          <p>{product.intro}</p>
          <a className="button primary" href={'/app/' + product.key}>{product.link}</a>
        </div>
        <ol className="product-stages" aria-label={product.name + ' workflow'}>
          {product.stages.map((stage, index) => <li key={stage}><span aria-hidden="true">{index + 1}</span>{stage}</li>)}
        </ol>
      </article>
      <div className="product-tools"><strong>Manage your workspace</strong><nav aria-label="Workspace tools">
        {workspaceTools.map(tool => <a key={tool.key} href={'/app/' + tool.key}>{tool.label}</a>)}
      </nav></div>
    </section>

    <CredentialJourney />

    <section className="wrap launch-end">
      <div><h2>Your work has a record.</h2><p>Start with the wallet that holds your Agent ID.</p></div>
      <div className="actions"><a className="button primary" href="/app">Launch Glyphin</a><a className="button secondary" href="/docs">Read the guide</a></div>
    </section>

  </div>
}
