import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import type { EIP1193Provider } from 'viem'
import type { ResearchStory } from '../../backend/research/feed'
import type { EvidenceSnapshot } from '../../backend/research/evidence'
import mark from './assets/glyphin-mark.svg'
import './research.css'

const fmt = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })
const registry = import.meta.env.VITE_RESEARCH_REGISTRY as string | undefined
const missionsKey = 'glyphin.research.missions.v1'
const Profile = lazy(async () => ({ default: (await import('./ResearchProfile')).ResearchProfile }))
const appTabs = [
  { href: '/app', label: 'Discover' },
  { href: '/app/research/new', label: 'New research' },
  { href: '/app/research', label: 'My research' },
  { href: '/app/profile', label: 'Profile' },
]
type Draft = { localId: string; question: string; source: string; days: number; isPublic: boolean; tx?: string; task?: string; snapshots?: EvidenceSnapshot[] }

function getMissions(): Draft[] {
  try {
    const saved = JSON.parse(localStorage.getItem(missionsKey) ?? '[]')
    return Array.isArray(saved) ? saved : []
  }
  catch { return [] }
}

function Nav({ route }: { route: string }) {
  const isApp = route !== '/'
  return <header className="rs-nav" data-app={isApp}><div>
    <a className="rs-brand" href="/"><img src={mark} alt="" />Glyphin</a>
    <nav aria-label="Main navigation">
      {isApp ? appTabs.map(({ href, label }) => <a key={href} href={href} aria-current={route === href ? 'page' : undefined}>{label}</a>)
        : <><a href="#workflow">How it works</a><a href="/app">Discover</a></>}
    </nav>
    {!isApp && <a className="rs-button rs-primary" href="/app">Explore Glyphin</a>}
  </div></header>
}

function Home() {
  return <>
    <section className="rs-hero rs-wrap">
      <div className="rs-intro"><p className="rs-kicker">Crypto research</p>
        <h1>Follow the story.<br /><em>Trace the evidence.</em></h1>
        <p>Start with a headline, a wallet or a hunch. Give an agent a question and see what the data reveals as the story develops.</p>
        <div className="rs-actions"><a className="rs-button rs-primary" href="/app">Explore stories</a>
          <a className="rs-button rs-secondary" href="#workflow">See how it works</a></div>
      </div>
      <figure className="rs-signal" aria-label="A research signal connecting sources to evidence">
        <div className="rs-grid" /><div className="rs-orbit rs-orbit-one" /><div className="rs-orbit rs-orbit-two" /><div className="rs-orbit rs-orbit-three" />
        <div className="rs-core" aria-hidden="true"><span /><span /><span /><span /><span /></div>
        <span className="rs-coordinate rs-coordinate-news">Source</span><span className="rs-coordinate rs-coordinate-data">Data</span>
        <span className="rs-coordinate rs-coordinate-result">Evidence</span>
      </figure>
    </section>
    <div className="rs-workflow" id="workflow"><section className="rs-wrap">
      <h2>From headline to evidence.</h2>
      <div className="rs-workflow-grid">
        <article><h3>Read the source</h3><p>Discover governance proposals and follow the discussion back to the people publishing it.</p></article>
        <article><h3>Ask a question</h3><p>Turn a story into a research brief with a question and a time window.</p></article>
        <article><h3>Own the research</h3><p>Register your brief using Agent ID. Evidence can be anchored to the task as findings develop.</p></article>
      </div>
      <a className="rs-button rs-primary" href="/app">Open research desk</a>
    </section></div>
  </>
}

function ResearchFeed() {
  const [feed, setFeed] = useState<{ stories: ResearchStory[]; unavailable: string[] }>()
  const [error, setError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [source, setSource] = useState('All sources')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const abort = new AbortController()
    fetch('/api/research/feed', { signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error('The source feed is unavailable')
      setFeed(await response.json())
    }).catch(() => { if (!abort.signal.aborted) setError(true) })
    return () => abort.abort()
  }, [refresh])

  const sources = ['All sources', ...new Set(feed?.stories.map(story => story.source))]
  const stories = feed?.stories.filter(story => (source === 'All sources' || story.source === source)
    && story.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) ?? []
  return <section className="rs-wrap rs-desk">
    <header><p className="rs-kicker">Research desk</p><h1>Discover</h1><p>Read the latest governance discussions from their original sources.</p></header>
    <div className="rs-filters">
      <div className="rs-tabs" role="group" aria-label="Filter sources">{sources.map(name =>
        <button type="button" key={name} aria-pressed={source === name} onClick={() => setSource(name)}>{name}</button>)}</div>
      <input aria-label="Search stories" placeholder="Search stories" value={query} onChange={event => setQuery(event.target.value)} />
    </div>
    {error ? <div className="rs-empty" role="status"><h2>Sources are temporarily unavailable</h2><p>You can retry or start research from a link you already have.</p>
      <button type="button" className="rs-button rs-secondary" onClick={() => { setError(false); setRefresh(value => value + 1) }}>Retry sources</button></div>
      : !feed ? <p className="rs-empty" role="status">Loading stories…</p>
        : <>{feed.unavailable.length > 0 && <p role="status" className="rs-source-notice">Refresh unavailable for {feed.unavailable.join(', ')}.</p>}
          {stories.length ? <div className="rs-stories">{stories.map(story => <article key={story.url}>
            <div className="rs-story-meta"><span>{story.source}</span><time dateTime={story.publishedAt}>{fmt.format(new Date(story.publishedAt))}</time></div>
            <h2><a href={story.url} target="_blank" rel="noreferrer">{story.title}</a></h2>
            <a className="rs-button rs-secondary" href={`/app/research/new?${new URLSearchParams({ source: story.url, title: story.title })}`}>Research this</a>
          </article>)}</div> : <p className="rs-empty" role="status">No stories match this search.</p>}</>}
  </section>
}

type SpeechCapture = { start(): void; stop(): void; lang: string; onresult?: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror?: () => void; onend?: () => void }

function ResearchComposer() {
  const [initial] = useState(() => new URLSearchParams(location.search))
  const [question, setQuestion] = useState('')
  const [source, setSource] = useState(initial.get('source') ?? '')
  const [days, setDays] = useState(7)
  const [isPublic, setPublic] = useState(false)
  const [message, setMessage] = useState('')
  const [speech, setSpeech] = useState<SpeechCapture>()
  const speechWindow = window as unknown as { SpeechRecognition?: new () => SpeechCapture; webkitSpeechRecognition?: new () => SpeechCapture }
  const Recognizer = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
  useEffect(() => () => speech?.stop(), [speech])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!question.trim()) { setMessage('Enter a research question.'); return }
    if (source && !/^https?:\/\//i.test(source)) { setMessage('Use an HTTP or HTTPS source link.'); return }
    try {
      const draft = { localId: crypto.randomUUID(), question: question.trim(), source: source.trim(), days, isPublic }
      localStorage.setItem(missionsKey, JSON.stringify([draft, ...getMissions()]))
      window.location.assign('/app/research?saved=1')
    } catch { setMessage('This browser could not save the draft.') }
  }

  function dictate() {
    if (speech) { speech.stop(); return }
    if (!Recognizer) return
    const capture = new Recognizer()
    capture.lang = navigator.language
    capture.onresult = event => setQuestion(previous => `${previous} ${event.results[0][0].transcript}`.trim())
    capture.onerror = () => { setMessage('Voice input is unavailable. You can type your question.'); setSpeech(undefined) }
    capture.onend = () => setSpeech(undefined)
    try { capture.start(); setSpeech(capture) }
    catch { setMessage('Voice input could not start.') }
  }

  return <section className="rs-wrap rs-desk">
    <header><h1>New research</h1><p>Define a question, add a source, and choose a research window.</p></header>
    <form className="rs-form rs-composer" onSubmit={submit}>
      {initial.get('title') && <p>{initial.get('title')}</p>}
      <label>Research question<textarea required maxLength={1200} rows={4} value={question} onChange={event => setQuestion(event.target.value)} placeholder="What happened to liquidity after the governance vote?" /></label>
      {Recognizer && <button type="button" className="rs-button rs-secondary" onClick={dictate}>{speech ? 'Stop recording' : 'Dictate question'}</button>}
      <label>Source link <span>Optional</span><input type="url" maxLength={2048} value={source} onChange={event => setSource(event.target.value)} placeholder="https://…" /></label>
      <div className="rs-form-row"><label>Research window<select value={days} onChange={event => setDays(Number(event.target.value))}>
        <option value={1}>1 day</option><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option>
      </select></label><label className="rs-check"><input type="checkbox" checked={isPublic} onChange={event => setPublic(event.target.checked)} /> Allow on-chain follows</label></div>
      <button type="submit" className="rs-button rs-primary">Save draft</button>
      {message && <p role="status">{message}</p>}
    </form>
  </section>
}

function ResearchDesk() {
  const [drafts, setDrafts] = useState(getMissions)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState(() => new URLSearchParams(location.search).get('saved') === '1' ? 'Draft saved on this device.' : '')

  function save(next: Draft[]) {
    localStorage.setItem(missionsKey, JSON.stringify(next))
    setDrafts(next)
  }

  async function register(draft: Draft) {
    setBusy(draft.localId)
    setMessage('')
    try {
      if (!registry) throw new Error('Research registration is unavailable until the contract is deployed.')
      const [viem, { bsc }, { abi, BNB_RPC, OFFICIAL_AGENT_ID }] = await Promise.all([
        import('viem'), import('viem/chains'), import('../../backend/sdk/index'),
      ])
      const { createPublicClient, createWalletClient, custom, decodeEventLog, getAddress, http, keccak256, stringToHex } = viem
      const address = getAddress(registry)
      const provider = (window as unknown as { ethereum?: EIP1193Provider }).ethereum
      if (!provider && !draft.tx) throw new Error('Open Glyphin with a compatible wallet that holds your Agent ID.')
      const client = createPublicClient({ chain: bsc, transport: http(BNB_RPC) })
      const identity = await client.readContract({ address, abi: abi.ResearchRegistry, functionName: 'agentID' })
      if (identity.toLowerCase() !== OFFICIAL_AGENT_ID) throw new Error('The research contract uses a different Agent ID registry.')
      let tx = draft.tx as `0x${string}` | undefined
      if (!tx && provider) {
        const wallet = createWalletClient({ chain: bsc, transport: custom(provider) })
        const [account] = await wallet.requestAddresses()
        if (!account) throw new Error('Choose a wallet to continue.')
        if (await wallet.getChainId() !== bsc.id) throw new Error('Switch your wallet to BNB Smart Chain.')
        const brief = JSON.stringify([draft.localId, draft.question, draft.source, draft.days, draft.isPublic])
        const { request } = await client.simulateContract({ address, abi: abi.ResearchRegistry, functionName: 'createTask',
          account, args: [keccak256(stringToHex(brief)), draft.isPublic, '0x0000000000000000000000000000000000000000'] })
        tx = await wallet.writeContract(request)
        save(drafts.map(item => item.localId === draft.localId ? { ...item, tx } : item))
      }
      if (!tx) throw new Error('Transaction missing.')
      const receipt = await client.waitForTransactionReceipt({ hash: tx, confirmations: 2, timeout: 60_000 })
      if (receipt.status !== 'success') {
        save(drafts.map(item => item.localId === draft.localId ? { ...item, tx: undefined } : item))
        throw new Error('Registration reverted. You can try again.')
      }
      for (const log of receipt.logs.filter(log => log.address.toLowerCase() === address.toLowerCase())) {
        const event = decodeEventLog({ abi: abi.ResearchRegistry, data: log.data, topics: log.topics })
        if (event.eventName !== 'TaskCreated') continue
        save(drafts.map(item => item.localId === draft.localId ? { ...item, tx, task: event.args.taskId.toString() } : item))
        setMessage('Research brief registered on BNB Chain.')
        return
      }
      throw new Error('The transaction did not emit a research task.')
    } catch (error) { setMessage(error instanceof Error ? error.message.split('\n')[0] : 'Registration failed.') }
    finally { setBusy('') }
  }

  async function checkSource(draft: Draft) {
    setBusy(draft.localId)
    setMessage('Checking the original discussion…')
    try {
      const response = await fetch(`/api/research/evidence?${new URLSearchParams({ url: draft.source })}`)
      if (!response.ok) throw new Error((await response.json()).error)
      const snapshot: EvidenceSnapshot = await response.json()
      save(drafts.map(item => item.localId === draft.localId ? { ...item, snapshots: [...(item.snapshots ?? []).slice(-19), snapshot] } : item))
      setMessage('Source checked. The latest evidence is available in Saved research.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'The original source could not be checked.') }
    finally { setBusy('') }
  }

  return <section className="rs-wrap rs-desk">
    <header><h1>My research</h1><p>Open your briefs and compare the evidence you've collected.</p></header>
    {message && <p className="rs-message" role="status">{message}</p>}
      <section className="rs-missions" aria-label="Saved research">
        {!drafts.length && <div className="rs-empty"><p>Your saved briefs will appear here.</p><a className="rs-button rs-primary" href="/app/research/new">Start a brief</a></div>}
        {!registry && !!drafts.length && <p>Registration becomes available after the research contract is deployed.</p>}
        {drafts.map(draft => <article key={draft.localId}>
          <p className="rs-kicker">{draft.task ? `Task ${draft.task}` : draft.tx ? 'Registration submitted' : 'Draft on this device'}</p>
          <h3>{draft.question}</h3><p>{draft.days} {draft.days === 1 ? 'day' : 'days'}</p>
          {draft.source && <button className="rs-button rs-secondary" type="button" disabled={!!busy} onClick={() => void checkSource(draft)}>Check source</button>}
          {(draft.task || draft.tx) && <a className="rs-button rs-secondary" href={`https://bscscan.com/tx/${draft.tx}`} target="_blank" rel="noreferrer">View transaction</a>}
          {!draft.task && registry && <button className="rs-button rs-secondary" type="button" disabled={!!busy} onClick={() => void register(draft)}>{busy === draft.localId ? 'Checking transaction…' : draft.tx ? 'Check registration' : 'Register with Agent ID'}</button>}
          {!!draft.snapshots?.length && <SourceEvidence snapshots={draft.snapshots} />}
        </article>)}
      </section>
  </section>
}

function SourceEvidence({ snapshots }: { snapshots: EvidenceSnapshot[] }) {
  const latest = snapshots.at(-1)!
  const previous = snapshots.at(-2)
  const changes = previous && [
    previous.originalDigest !== latest.originalDigest && 'The original post content changed.',
    previous.postCount !== latest.postCount && `Post count changed from ${previous.postCount} to ${latest.postCount}.`,
    previous.lastPostAt !== latest.lastPostAt && 'The latest discussion timestamp changed.',
    previous.title !== latest.title && 'The discussion title changed.',
  ].filter(Boolean)
  return <section className="rs-evidence" aria-label="Source evidence">
    <h4>Source evidence</h4>
    <a href={latest.url} target="_blank" rel="noreferrer">{latest.title}</a>
    <p>{latest.postCount} {latest.postCount === 1 ? 'post' : 'posts'} · Checked <time dateTime={latest.capturedAt}>{new Date(latest.capturedAt).toLocaleString()}</time></p>
    {changes ? changes.length ? <ul>{changes.map(change => <li key={String(change)}>{change}</li>)}</ul>
      : <p>No change since the previous check.</p> : <p>Baseline captured. Check the source again to compare.</p>}
    <details><summary>Evidence digest</summary><code>{latest.originalDigest}</code></details>
  </section>
}

export function ResearchSite({ route }: { route: string }) {
  return <div className="rs-site">
    <a className="skip" href="#main">Skip to content</a>
    <Nav route={route} />
    <main id="main">{route === '/' ? <Home /> : route === '/app' ? <ResearchFeed />
      : route === '/app/profile' ? <Suspense fallback={<p className="rs-wrap rs-desk" role="status">Loading profile…</p>}><Profile /></Suspense>
        : route === '/app/research/new' ? <ResearchComposer /> : <ResearchDesk />}</main>
    <footer className="rs-footer"><div className="rs-wrap"><a className="rs-brand" href="/"><img src={mark} alt="" />Glyphin</a>
      <nav aria-label="Footer"><a href="/app">Discover</a><a href="/app/research">My research</a></nav></div></footer>
  </div>
}
