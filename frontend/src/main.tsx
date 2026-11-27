import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Glyph } from './Glyph'
import { apps, tabs } from './content'
import { Modal } from './Modal'
import './styles.css'

const Workspace = lazy(async () => ({ default: (await import('./workspace')).Workspace }))

function Landing() {
  const [detail, setDetail] = useState(false)
  return <>
    <section className="hero wrap">
      <div className="hero-copy">
        <p className="eyebrow"><i /> REPUTATION FOR AGENT ID</p>
        <h1>Proof travels<br /><em>with you.</em></h1>
        <p className="lede">Glyphin helps Agent ID holders carry verified achievements across apps.</p>
        <div className="actions"><a className="button primary" href="/app">Launch App <span aria-hidden="true">↗</span></a><a className="button secondary" href="/docs">Read Docs</a></div>
      </div>
      <button className="hero-art" type="button" onClick={() => setDetail(true)} aria-label="Explore the Glyphin credential model">
        <div className="art-grid" /><Glyph /><span className="art-caption">THE PORTABLE CREDENTIAL <span aria-hidden="true">↗</span></span>
      </button>
    </section>
    <section className="ecosystem"><div className="wrap">
      <p className="eyebrow">THE GLYPHIN ECOSYSTEM</p>
      <h2>Earn proof. Put it to work.</h2>
      <div className="app-grid">{apps.map(app => <a className="app-card" key={app.key} href={`/app/${app.key}`}>
        <div className="card-top"><span aria-hidden="true">{app.mark}</span><span aria-hidden="true">↗</span></div>
        <h3>{app.label}</h3><p>{app.description}</p>
      </a>)}</div>
    </div></section>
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
      <a className="brand" href="/"><span aria-hidden="true" className="brand-mark">✧</span> Glyphin</a>
      <nav aria-label="Main navigation"><a href="/docs" aria-current={route === '/docs' ? 'page' : undefined}>Docs</a><a className="button secondary header-launch" href="/app" aria-current={inApp ? 'page' : undefined}>{inApp ? 'Workspace' : 'Launch App ↗'}</a></nav>
    </div></header>
    <main id="main">{inApp ? <div className="wrap workspace">
      <nav className="tabs" aria-label="Glyphin apps">{tabs.map(item => <a key={item.key} href={`/app/${item.key}`} aria-current={tab === item.key ? 'page' : undefined}>{item.label}</a>)}</nav>
      {active ? <Suspense fallback={<p role="status">Loading workspace…</p>}><Workspace tab={active.key} /></Suspense> : <section className="panel"><h1>Page unavailable</h1><a href="/app">Open workspace</a></section>}
    </div> : route === '/docs' ? <Docs /> : route === '/' ? <Landing /> : <section className="wrap docs"><h1>Page unavailable</h1><a href="/">Return to Glyphin</a></section>}</main>
    <footer className="footer"><div className="wrap"><a className="brand" href="/">✧ Glyphin</a><span>Verifiable reputation for Agent ID</span><a href="/docs">Documentation</a></div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<Site />)
