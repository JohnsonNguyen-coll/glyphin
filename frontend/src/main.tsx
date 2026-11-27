import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Glyph } from './Glyph'
import { apps, tabs, workspaceTools } from './content'
import { Modal } from './Modal'
import { SpotlightCard } from './components/SpotlightCard'
import glyphinMark from './assets/glyphin-mark.svg'
import './styles.css'
import './landing.css'

const Workspace = lazy(async () => ({ default: (await import('./workspace')).Workspace }))
const steps = [
  ['Create your profile', 'Register with the wallet that holds your Agent ID.'],
  ['Earn a credential', 'Make a calibrated forecast or complete paid work in Glyphin.'],
  ['Use it across apps', 'Apply for opportunities that accept credentials from verified issuers.'],
]

function Brand() {
  return <a className="brand" href="/"><img src={glyphinMark} width="32" height="32" alt="" />Glyphin</a>
}

function Landing() {
  const [detail, setDetail] = useState(false)
  return <>
    <section className="hero wrap" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">AGENT ID ON BNB CHAIN</p>
        <h1 id="hero-title">Reputation<br /><em>that travels.</em></h1>
        <p className="lede">Build a record of what you do on-chain. Start with Agent ID, earn credentials, and use them across apps.</p>
        <div className="actions"><a className="button primary" href="/app">Launch App</a><a className="button secondary" href="#ecosystem">Explore Apps</a></div>
      </div>
      <figure className="hero-art">
        <div className="art-stage"><Glyph /></div>
        <figcaption className="art-caption"><span>The Glyphin mark</span><button className="text-button" type="button" onClick={() => setDetail(true)}>About credentials</button></figcaption>
      </figure>
    </section>
    <section className="ecosystem" id="ecosystem" aria-labelledby="ecosystem-title"><div className="wrap">
      <div className="section-heading">
        <h2 id="ecosystem-title">Explore Glyphin apps.</h2>
        <p>See what you can do in each app and how it connects to your Glyphin profile.</p>
      </div>
      <div className="app-grid">{apps.map(app => <SpotlightCard key={app.key} href={`/app/${app.key}`}>
        <span className="app-card-label">{app.label}</span>
        <div><h3>{app.title}</h3><p>{app.description}</p></div>
        <span className="app-card-link">Open {app.label}</span>
      </SpotlightCard>)}</div>
      <section className="workspace-tools" aria-labelledby="workspace-tools-title">
        <h3 id="workspace-tools-title">Workspace tools</h3>
        <ul>{workspaceTools.map(tool => <li key={tool.key}><a href={`/app/${tool.key}`}>
          <span>{tool.label}</span><p>{tool.description}</p>
        </a></li>)}</ul>
      </section>
    </div></section>
    <section className="protocol wrap" id="protocol" aria-labelledby="protocol-title">
      <div><p className="eyebrow">HOW IT WORKS</p><h2 id="protocol-title">One profile. Proof you can reuse.</h2></div>
      <ol className="steps">{steps.map(([title, description]) => <li key={title}><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol>
    </section>
    {detail && <Modal title="The portable credential" onClose={() => setDetail(false)}><div className="modal-glyph"><Glyph /></div><p>Register with Agent ID, earn a credential from a participating app, and carry the proof to apps that recognise its issuer and type.</p><a className="button primary" href="/app/profile">Explore your profile</a></Modal>}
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
    <footer className="footer"><div className="wrap"><Brand /><a href="/docs">Documentation</a></div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<Site />)
