import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Glyph } from './Glyph'
import { apps, tabs, workspaceTools } from './content'
import { Modal } from './Modal'
import Aurora from './components/Aurora'
import { IdentityOrbit } from './components/IdentityOrbit'
import { ProofWalkthrough } from './components/ProofWalkthrough'
import glyphinMark from './assets/glyphin-mark.svg'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import './landing.css'

const Workspace = lazy(async () => ({ default: (await import('./workspace')).Workspace }))
const auroraColors = ['#153e34', '#367c61', '#78a961']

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
        <a href="/#protocol">Protocol walkthrough</a>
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
      <div className="hero wrap">
        <div className="hero-copy">
          <p className="eyebrow">AGENT ID / BNB CHAIN</p>
          <h1 id="hero-title">Build a reputation <em>you can reuse.</em></h1>
          <p className="lede">Earn credentials for what you do on-chain. Use them across Glyphin to qualify for work and other opportunities.</p>
          <div className="actions"><a className="button primary" href="/app">Launch App</a><a className="button secondary" href="#ecosystem">Explore Apps</a></div>
        </div>
        <div className="hero-visual">
          <div className="landing-aurora" aria-hidden="true">
            <Aurora colorStops={auroraColors} amplitude={1.4} blend={.7} height={.65} speed={.65}
              opacity={.8} layers={2} dpr={.85} mouseInteraction={false} intro={false} paused={paused} />
          </div>
          <IdentityOrbit paused={paused} onIdentity={() => setDetail(true)} />
          <button className="motion-toggle" type="button" onClick={() => setPaused(value => !value)}>
            {paused ? 'Resume motion' : 'Pause motion'}
          </button>
        </div>
      </div>
    </section>
    <section className="ecosystem" id="ecosystem" aria-labelledby="ecosystem-title">
      <div className="wrap ecosystem-inner">
        <div>
          <p className="eyebrow">THE ECOSYSTEM</p>
          <h2 id="ecosystem-title">Four apps.<br />One profile.</h2>
          <section className="workspace-tools" aria-labelledby="workspace-tools-title">
            <h3 id="workspace-tools-title">Workspace tools</h3>
            <ul>{workspaceTools.map(tool => <li key={tool.key}><a href={`/app/${tool.key}`}>{tool.label}</a></li>)}</ul>
          </section>
        </div>
        <ul className="app-directory" aria-label="Glyphin apps">
          {apps.map(app => <li key={app.key}>
            <a href={`/app/${app.key}`}><h3>{app.label}</h3><p>{app.intro}</p></a>
          </li>)}
        </ul>
      </div>
    </section>
    <ProofWalkthrough paused={paused} />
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
    <header className="header"><div className="wrap header-inner" data-workspace={inApp}>
      <Brand />
      <nav aria-label="Main navigation">
        {route === '/' && <><a className="landing-nav" href="#ecosystem">Ecosystem</a><a className="landing-nav" href="#protocol">Protocol</a></>}
        <a href="/docs" aria-current={route === '/docs' ? 'page' : undefined}>Docs</a>
      </nav>
      {!inApp && <a className="button primary header-launch" href="/app">Launch App</a>}
    </div></header>
    <main id="main">{inApp ? <div className="wrap workspace">
      <nav className="tabs" aria-label="Glyphin apps">{tabs.map(item => <a key={item.key} href={`/app/${item.key}`} aria-current={tab === item.key ? 'page' : undefined}>{item.label}</a>)}</nav>
      {active ? <Suspense fallback={<p role="status">Loading workspace…</p>}><Workspace tab={active.key} /></Suspense> : <section className="panel"><h1>Page unavailable</h1><a href="/app">Open workspace</a></section>}
    </div> : route === '/docs' ? <Docs /> : route === '/' ? <Landing /> : <section className="wrap docs"><h1>Page unavailable</h1><a href="/">Return to Glyphin</a></section>}</main>
    <Footer />
  </>
}

createRoot(document.getElementById('root')!).render(<Site />)
