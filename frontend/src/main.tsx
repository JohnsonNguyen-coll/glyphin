import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Glyph } from './Glyph'
import { apps, tabs, workspaceTools } from './content'
import { Modal } from './Modal'
import Aurora from './components/Aurora'
import { IdentityOrbit } from './components/IdentityOrbit'
import { SpotlightCard } from './components/SpotlightCard'
import glyphinMark from './assets/glyphin-mark.svg'
import './styles.css'
import './landing.css'

const Workspace = lazy(async () => ({ default: (await import('./workspace')).Workspace }))
const steps = [
  ['Create a profile', 'Connect the wallet that holds your Agent ID.'],
  ['Earn a credential', 'Build a record through forecasts or paid work.'],
  ['Use it across apps', 'Qualify wherever the credential is accepted.'],
]
const auroraColors = ['#25336e', '#4942a0', '#286f96']

function Brand() {
  return <a className="brand" href="/"><img src={glyphinMark} width="32" height="32" alt="" />Glyphin</a>
}

function Footer() {
  return <footer className="footer">
    <div className="wrap footer-grid">
      <div className="footer-brand"><Brand /><p>Portable credentials for Agent ID on BNB Chain.</p></div>
      <nav aria-label="Apps"><h2>Apps</h2>
        {apps.map(app => <a key={app.key} href={`/app/${app.key}`}>{app.label}</a>)}
      </nav>
      <nav aria-label="Workspace"><h2>Workspace</h2>
        {workspaceTools.map(tool => <a key={tool.key} href={`/app/${tool.key}`}>{tool.label}</a>)}
      </nav>
      <nav aria-label="Resources"><h2>Resources</h2>
        <a href="/docs">Documentation</a>
        <a href="/#protocol">How it works</a>
        <a href="/app">Launch App</a>
      </nav>
    </div>
  </footer>
}

function Landing() {
  const [detail, setDetail] = useState(false)
  const [paused, setPaused] = useState(false)
  return <>
    <section className="hero-region" data-paused={paused} aria-labelledby="hero-title">
      <div className="landing-aurora" aria-hidden="true">
        <Aurora colorStops={auroraColors} amplitude={1.25} blend={.55} height={.52} speed={.65}
          opacity={.8} layers={2} dpr={.85} mouseInteraction={false} intro={false} paused={paused} />
      </div>
      <div className="hero wrap">
        <div className="hero-copy">
          <p className="eyebrow">BUILT ON BNB CHAIN</p>
          <h1 id="hero-title">One Agent ID.<br /><em>Portable proof.</em></h1>
          <p className="lede">Build a reputation with Agent ID. Take what you earn in one app into the next.</p>
          <div className="actions"><a className="button primary" href="/app">Launch App</a><a className="button secondary" href="#ecosystem">Explore Apps</a></div>
        </div>
        <IdentityOrbit paused={paused} onIdentity={() => setDetail(true)} />
        <button className="motion-toggle" type="button" onClick={() => setPaused(value => !value)}>
          {paused ? 'Resume motion' : 'Pause motion'}
        </button>
      </div>
    </section>
    <section className="ecosystem" id="ecosystem" aria-labelledby="ecosystem-title"><div className="wrap">
      <h2 className="section-heading" id="ecosystem-title">Glyphin apps</h2>
      <p className="section-intro">Four apps, one profile. Explore what you can do in each.</p>
      <div className="app-grid">{apps.map(app => <SpotlightCard key={app.key} href={`/app/${app.key}`}>
        <h3>{app.label}</h3><p>{app.intro}</p>
      </SpotlightCard>)}</div>
      <section className="workspace-tools" aria-labelledby="workspace-tools-title">
        <h3 id="workspace-tools-title">Workspace tools</h3>
        <ul>{workspaceTools.map(tool => <li key={tool.key}><a href={`/app/${tool.key}`}>
          {tool.label}
        </a></li>)}</ul>
      </section>
    </div></section>
    <section className="protocol" id="protocol" aria-labelledby="protocol-title">
      <div className="wrap protocol-inner">
        <div className="protocol-heading">
          <h2 id="protocol-title">How it works</h2>
          <p>Agent ID ties your achievements to one reusable profile.</p>
        </div>
        <ol className="steps">{steps.map(([step, description], index) => <li key={step}>
          <span className="step-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <h3>{step}</h3><p>{description}</p>
        </li>)}</ol>
        <div className="credential-example">
          <div>
            <h3>From forecast to paid work</h3>
            <p>Earn Top Forecaster in League, then use it to qualify for a Market brief that requires it.</p>
          </div>
          <div className="credential-route" aria-label="Example credential route">
            <a href="/app/league"><span>Earn in</span>League</a>
            <div><span>Credential</span>Top Forecaster</div>
            <a href="/app/market"><span>Use in</span>Market</a>
          </div>
        </div>
      </div>
    </section>
    {detail && <Modal title="One ID across Glyphin" onClose={() => setDetail(false)}><div className="modal-glyph"><Glyph paused={paused} /></div><p>Agent ID identifies your profile. Apps can verify the credentials you earn and use them to unlock new opportunities.</p><a className="button primary" href="/app/profile">Explore your profile</a></Modal>}
  </>
}

const docs = [
  ['Start with a profile', 'Use a configured BNB Chain deployment or local fork with the wallet that holds your Agent ID. A profile is unique per eligible address. Metadata is public, so use a public URI without private information.'],
  ['League and Market', 'League stores probability in basis points and uses Brier loss. A loss of 0.04 or below qualifies for Top Forecaster. Market can require that exact credential issued by League. Accepted work uses native-currency escrow and completed jobs can grant a work credential.'],
  ['Court and Rounds', 'Court selects eligible jurors from a configured panel and allocates Market escrow after voting closes. Rounds combines direct contributions and a normalized quadratic match across projects. Evidence hashes, votes and contributions are public.'],
  ['Trust and spending policies', 'Trust uses staked endorsements with time decay. Policy Vault enforces limits on its own native-currency transfer path. Review chain, contract, recipient and amount before any wallet confirmation.'],
  ['Integrate and verify', 'The TypeScript SDK and Solidity interfaces expose Agent ID eligibility, trust scores and issuer-specific credential checks. The MCP service reads chain data and prepares transaction payloads for user review. See the repository README for wallet, indexer, roles, deployment and verification commands.'],
]

function Docs() {
  return <section className="wrap docs"><p className="eyebrow">GLYPHIN DOCUMENTATION</p><h1>Build with proof.</h1>
    {docs.map(([title, body]) => <article key={title}><h2>{title}</h2><p>{body}</p></article>)}
    <a className="button primary" href="/app">Launch App</a></section>
}

function Site() {
  const route = window.location.pathname.replace(/\/$/, '') || '/'
  const inApp = route === '/app' || route.startsWith('/app/')
  const tab = route.split('/')[2] || 'profile'
  const active = tabs.find(item => item.key === tab)
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="header"><div className="wrap header-inner">
      <Brand />
      <nav aria-label="Main navigation">
        {route === '/' && <><a className="landing-nav" href="#ecosystem">Apps</a><a className="landing-nav" href="#protocol">How it works</a></>}
        <a href="/docs" aria-current={route === '/docs' ? 'page' : undefined}>Docs</a>
        {!inApp && <a className="button secondary header-launch" href="/app">Launch App</a>}
      </nav>
    </div></header>
    <main id="main">{inApp ? <div className="wrap workspace">
      <nav className="tabs" aria-label="Glyphin apps">{tabs.map(item => <a key={item.key} href={`/app/${item.key}`} aria-current={tab === item.key ? 'page' : undefined}>{item.label}</a>)}</nav>
      {active ? <Suspense fallback={<p role="status">Loading workspace…</p>}><Workspace tab={active.key} /></Suspense> : <section className="panel"><h1>Page unavailable</h1><a href="/app">Open workspace</a></section>}
    </div> : route === '/docs' ? <Docs /> : route === '/' ? <Landing /> : <section className="wrap docs"><h1>Page unavailable</h1><a href="/">Return to Glyphin</a></section>}</main>
    <Footer />
  </>
}

createRoot(document.getElementById('root')!).render(<Site />)
