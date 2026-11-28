import { useState } from 'react'
import { Glyph } from './Glyph'
import { Modal } from './Modal'
import { workspaceTools } from './content'
import Threads from './components/Threads'

const products = [
  { key: 'league', name: 'League', title: 'Make a forecast.', intro: 'Pick an open question, set your probability, then check how you scored after it resolves.', stages: ['Pick a question', 'Set a probability', 'Claim if eligible'], link: 'Browse forecasts' },
  { key: 'market', name: 'Market', title: 'Do work worth proving.', intro: 'Browse briefs with a funded budget or list a service. Paid work can earn a credential for your profile.', stages: ['Find a brief', 'Deliver the work', 'Get paid'], link: 'Browse work' },
  { key: 'court', name: 'Court', title: 'Follow a dispute.', intro: 'See the evidence reference, the voting deadline and the verdict for disputed Market orders.', stages: ['Open a case', 'Review evidence', 'Check the verdict'], link: 'Browse cases' },
  { key: 'rounds', name: 'Rounds', title: 'Back a project.', intro: 'Open a funding round to find its projects and see how direct contributions are matched.', stages: ['Choose a round', 'Find a project', 'Contribute'], link: 'Browse rounds' },
] as const

const journey = [
  { title: 'Verify your identity', detail: 'Use the BNB Chain wallet that holds your Agent ID. Create your Glyphin profile once.', href: '/app/profile', link: 'Set up your profile' },
  { title: 'Earn a credential', detail: 'Submit a forecast in League. When it resolves, a qualifying score unlocks Top Forecaster.', href: '/app/league', link: 'Find a forecast' },
  { title: 'Use it on Market', detail: 'Open a brief that requires Top Forecaster. Market checks the credential against the same Agent ID.', href: '/app/market', link: 'Find a brief' },
]

export function Landing() {
  const [detail, setDetail] = useState(false)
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
        <div className="launch-visual">
          <div className="launch-signal" aria-hidden="true">
            <Threads color="#9273ff" accentColor="#f7c890" lineCount={38} amplitude={1.15} angle={18} speed={.45} opacity={.7} enableMouseInteraction={false} />
          </div>
          <div className="launch-identity">
            <Glyph />
            <button type="button" onClick={() => setDetail(true)}>What is Agent ID?</button>
          </div>
          <div className="launch-caption"><span>League</span><span>Top Forecaster</span><span>Market</span></div>
        </div>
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

    <section className="launch-journey" id="protocol" aria-labelledby="journey-title">
      <div className="wrap">
        <div className="journey-head"><h2 id="journey-title">From your first forecast<br /> to your first brief.</h2>
          <p>One way to turn a result on League into access to paid work.</p></div>
        <ol className="journey-stages">
          {journey.map((step, index) => <li key={step.title}>
            <span className="journey-number" aria-hidden="true">0{index + 1}</span><h3>{step.title}</h3>
            <p>{step.detail}</p><a href={step.href}>{step.link}</a>
          </li>)}
        </ol>
      </div>
    </section>

    <section className="wrap launch-end">
      <div><h2>Your work has a record.</h2><p>Start with the wallet that holds your Agent ID.</p></div>
      <div className="actions"><a className="button primary" href="/app">Launch Glyphin</a><a className="button secondary" href="/docs">Read the guide</a></div>
    </section>

    {detail && <Modal title="One ID across Glyphin" onClose={() => setDetail(false)}>
      <p>Your Agent ID links your BNB Chain wallet to your Glyphin profile. Apps can check the credentials you earn on League or Market.</p>
      <a className="button primary" href="/app/profile">Explore your profile</a>
    </Modal>}
  </div>
}
