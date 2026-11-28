import { useEffect, useRef, useState } from 'react'
import { Glyph } from './Glyph'
import { workspaceTools } from './content'

const products = [
  { key: 'league', name: 'League', title: 'Make a forecast.', intro: 'Pick an open question, set your probability, then check how you scored after it resolves.', stages: ['Pick a question', 'Set a probability', 'Claim if eligible'], link: 'Browse forecasts' },
  { key: 'market', name: 'Market', title: 'Do work worth proving.', intro: 'Browse briefs with a funded budget or list a service. Paid work can earn a credential for your profile.', stages: ['Find a brief', 'Deliver the work', 'Get paid'], link: 'Browse work' },
  { key: 'court', name: 'Court', title: 'Follow a dispute.', intro: 'See the evidence reference, the voting deadline and the verdict for disputed Market orders.', stages: ['Open a case', 'Review evidence', 'Check the verdict'], link: 'Browse cases' },
  { key: 'rounds', name: 'Rounds', title: 'Back a project.', intro: 'Open a funding round to find its projects and see how direct contributions are matched.', stages: ['Choose a round', 'Find a project', 'Contribute'], link: 'Browse rounds' },
] as const

function CredentialJourney() {
  const flow = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!flow.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .35) return
      setVisible(true)
      observer.disconnect()
    }, { threshold: .35 })
    observer.observe(flow.current)
    return () => observer.disconnect()
  }, [])

  return <section className="launch-journey" id="protocol" aria-labelledby="journey-title">
    <div className="wrap journey-layout">
      <div className="journey-head">
        <p className="eyebrow">EXAMPLE WORKFLOW</p>
        <h2 id="journey-title">One credential. Across apps.</h2>
        <p>Earn Top Forecaster in League. Market checks the credential on the same Agent ID to unlock a brief.</p>
      </div>
      <figure className="credential-scene" ref={flow} data-entered={visible} aria-label="Illustration of a League credential unlocking a Market brief">
        <div className="credential-deck">
          <div className="credential-slide">
            <article className="credential-sheet credential-profile">
              <p className="credential-app">Profile</p>
              <h3>Agent ID</h3>
              <p className="credential-status">Wallet verified on BNB Chain</p>
            </article>
          </div>
          <div className="credential-slide">
            <article className="credential-sheet credential-forecast">
              <p className="credential-app">League</p>
              <dl className="credential-score"><dt>Brier loss</dt><dd>0.0324</dd></dl>
              <div className="credential-gauge" aria-hidden="true"><span /></div>
              <p className="credential-threshold">Qualifies at 0.04 or below</p>
            </article>
          </div>
          <div className="credential-slide">
            <article className="credential-sheet credential-award">
              <p className="credential-app">Credential issued</p>
              <h3>Top Forecaster</h3>
              <p className="credential-status">Linked to the same Agent ID</p>
            </article>
          </div>
          <div className="credential-slide">
            <article className="credential-sheet credential-brief">
              <p className="credential-app">Market</p>
              <h3>Research brief</h3>
              <p className="credential-requirement">Requires Top Forecaster</p>
              <p className="credential-unlocked">Eligible to accept</p>
            </article>
          </div>
        </div>
        <div className="credential-handoff" aria-hidden="true">
          <div className="credential-trail" />
          <div className="credential-pass"><strong>Top Forecaster</strong><small>Linked to Agent ID</small></div>
        </div>
      </figure>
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
