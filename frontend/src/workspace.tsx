import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import { formatEther, getAddress, isAddress, numberToHex, type Address, type Hex } from 'viem'
import { agentIDBalance, createGlyphin, deployment, type Glyphin } from '../../backend/sdk/index.js'
import { actions, parseAction, privileged, type Action } from './actions'
import { Modal } from './Modal'
import { loadRecords, type RecordView } from './records'
import { ActionForm, RecordList, WalletLabel, screens, type ActionSelection } from './workspace-ui'
import { ForecastBoard, MarketBoard } from './workspace-boards'
import { WorkspaceGuide } from './workspace-guide'
import { ProfileWorkspace } from './profile-workspace'

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on?(event: string, handler: (data: unknown) => void): void
  removeListener?(event: string, handler: (data: unknown) => void): void
}
type Preview = ReturnType<Glyphin['prepare']> & {
  title: string; subject?: string; args: readonly unknown[]; payout?: string; fields: [string, string][]
}
const copy = <T,>(value: unknown) => value as T
const error = (value: unknown) => value instanceof Error ? (copy<{ shortMessage?: string }>(value).shortMessage ?? value.message) : String(value)
const provider = () => copy<{ ethereum?: Provider }>(window).ethereum

export function Workspace({ tab }: { tab: string }) {
  const [api, setApi] = useState<Glyphin>()
  const [configState, setConfigState] = useState('')
  const [checking, setChecking] = useState(true)
  const [account, setAccount] = useState<Address>()
  const [injected, setInjected] = useState(false)
  const [addressInput, setAddressInput] = useState('')
  const [records, setRecords] = useState<RecordView[]>([])
  const [recordState, setRecordState] = useState('')
  const [selection, setSelection] = useState<ActionSelection>()
  const [walletOpen, setWalletOpen] = useState(false)
  const [pending, setPending] = useState<ActionSelection>()
  const [more, setMore] = useState(false)
  const [query, setQuery] = useState('')
  const [activityModule, setActivityModule] = useState('')
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [failure, setFailure] = useState(false)
  const [hash, setHash] = useState<Hex>()
  const [revision, setRevision] = useState(0)
  const [operator, setOperator] = useState(false)
  const walletVersion = useRef(0)
  const selected = window.location.pathname.split('/')[3] ?? ''
  const pageParam = Number(new URLSearchParams(window.location.search).get('page'))
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1
  const title = tab[0].toUpperCase() + tab.slice(1)
  const screen = screens[tab]
  const role = privileged[tab]
  const availableActions = [...(actions[tab] ?? []), ...(operator && role ? role.actions : [])]
  const quickActions = [screen.primary, ...(screen.secondary ?? [])]
    .flatMap(method => availableActions.filter(action => action.method === method))
  const advancedActions = tab === 'trust' ? availableActions.filter(action => ['release', 'enforceSlash', 'decide'].includes(action.method)) : []
  const walletNeeded = ['profile', 'trust', 'policy'].includes(tab) && !account
  const Board = tab === 'league' ? ForecastBoard : tab === 'market' ? MarketBoard : undefined
  const activityModules = tab === 'activity' ? [...new Set(records.filter(row => row.kind === 'event').map(row => row.detail))].sort() : []
  const filtered = records.filter(row => (!activityModule || row.detail === activityModule) && (row.kind === 'balance' ||
    `${row.title} ${row.detail} ${row.status ?? ''} ${row.group ?? ''} ${row.metric?.value ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())))
  const walletTitle = tab === 'profile' ? 'Find your Agent ID' : 'Connect wallet'

  useEffect(() => {
    setOperator(false)
    if (!api || !account || !role) return
    let active = true
    api.read(role.module, role.role).then(owner => {
      if (active && typeof owner === 'string') setOperator(owner.toLowerCase() === account.toLowerCase())
    }).catch(() => {})
    return () => { active = false }
  }, [api, account, role])

  useEffect(() => {
    try {
      const selection = sessionStorage.getItem('glyphin-wallet')
      if (selection === 'injected') {
        void provider()?.request({ method: 'eth_accounts' }).then(data => {
          const [first] = copy<string[]>(data)
          if (first && isAddress(first)) {
            setAccount(getAddress(first))
            setInjected(true)
          }
        }).catch(() => {})
      } else if (selection && isAddress(selection)) {
        setAccount(getAddress(selection))
        setAddressInput(selection)
      }
    } catch { /* Wallet selection still works when session storage is disabled. */ }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const endpoint = import.meta.env.VITE_DEPLOYMENT_URL || '/deployment.local.json'
    async function check() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
          setConfigState('No Glyphin deployment configured.')
          return
        }
        const glyphin = createGlyphin(deployment(await response.json()))
        await glyphin.verify()
        if (!controller.signal.aborted) {
          setApi(glyphin)
          setConfigState(glyphin.chain.name)
        }
      } catch (problem) {
        if (!controller.signal.aborted) setConfigState(`Cannot reach Glyphin: ${error(problem)}`)
      } finally { if (!controller.signal.aborted) setChecking(false) }
    }
    void check()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const wallet = provider()
    if (!injected || !wallet) return
    const changed = (data: unknown) => {
      const addresses = copy<string[]>(data)
      const first = addresses[0]
      setAccount(first && isAddress(first) ? getAddress(first) : undefined)
      walletVersion.current++
      setPreview(undefined)
      setSelection(undefined)
    }
    const chainChanged = () => { walletVersion.current++; setPreview(undefined) }
    wallet.on?.('accountsChanged', changed)
    wallet.on?.('chainChanged', chainChanged)
    return () => {
      wallet.removeListener?.('accountsChanged', changed)
      wallet.removeListener?.('chainChanged', chainChanged)
    }
  }, [injected])

  useEffect(() => {
    if (checking || !api && tab !== 'profile') return
    if (walletNeeded) {
      setRecords([])
      setRecordState('')
      return
    }
    const controller = new AbortController()
    setRecordState('Loading from BNB Chain…')
    setRecords([])
    const result = api ? loadRecords(api, tab, account, selected, controller.signal, page) :
      agentIDBalance(account!).then(balance => ({ more: false, rows: [{
        kind: 'identity' as const, title: 'Agent ID', status: balance > 0n ? 'Verified' : 'Missing',
        detail: balance > 0n ? 'Verified on BNB Smart Chain.' : 'This wallet does not hold Agent ID.',
      }] }))
    result
      .then(({ rows, more }) => {
        if (controller.signal.aborted) return
        setRecords(rows)
        setMore(!!more)
        setRecordState('')
      })
      .catch(problem => {
        if (!controller.signal.aborted) setRecordState(`Could not load records: ${error(problem)}`)
      })
    return () => controller.abort()
  }, [api, account, selected, tab, revision, page, walletNeeded, checking])

  function notice(message: string, failed = false) {
    setStatus(message)
    setFailure(failed)
  }

  function openWallet() {
    notice('')
    setWalletOpen(true)
  }

  function choose(selection: ActionSelection) {
    if (!api) return
    notice('')
    if (account) setSelection(selection)
    else {
      setPending(selection)
      setWalletOpen(true)
    }
  }

  function closeWallet() {
    setWalletOpen(false)
    setPending(undefined)
    notice('')
  }

  function walletReady() {
    if (pending) setSelection(pending)
    closeWallet()
  }

  async function connect() {
    try {
      const wallet = provider()
      if (!wallet) throw new Error('No browser wallet found. You can continue with your Binance Agentic Wallet address below.')
      const [first] = copy<string[]>(await wallet.request({ method: 'eth_requestAccounts' }))
      if (!first || !isAddress(first)) throw new Error('Wallet did not return an account')
      setAccount(getAddress(first))
      setInjected(true)
      try { sessionStorage.setItem('glyphin-wallet', 'injected') } catch { /* Optional UI preference. */ }
      walletReady()
    } catch (problem) { notice(error(problem), true) }
  }

  function useAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAddress(addressInput.trim()) || BigInt(addressInput.trim()) === 0n) return notice('Enter your own valid wallet address', true)
    setAccount(getAddress(addressInput.trim()))
    setInjected(false)
    try { sessionStorage.setItem('glyphin-wallet', addressInput.trim()) } catch { /* Optional UI preference. */ }
    walletReady()
  }

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || !account || !selection || busy) return
    const { action, subject } = selection
    const walletAtStart = walletVersion.current
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setHash(undefined)
    notice('Checking transaction…')
    try {
      const { args, value } = parseAction(action, form)
      const call = api.prepare(action.module, action.method, args, account, value)
      await api.client.call({ account, to: call.to, data: call.data, value })
      let payout: string | undefined
      if (action.method === 'withdraw') {
        const amount = await api.read(action.module, action.module === 'Market' ? 'withdrawable' : 'credit', [account]) as bigint
        payout = `${formatEther(amount)} BNB to ${account}`
      } else if (action.module === 'Market' && ['approve', 'refund'].includes(action.method)) {
        const [buyer, seller, amount] = await api.read('Market', 'orders', [args[0]]) as [Address, Address, bigint]
        payout = `Credit ${formatEther(amount)} BNB to ${action.method === 'approve' ? seller : buyer}`
      } else if (action.module === 'Rounds' && action.method === 'claim') {
        const [round, project] = await Promise.all([
          api.read('Rounds', 'rounds', [args[0]]) as Promise<[Address, bigint, bigint, number, bigint, boolean]>,
          api.read('Rounds', 'projects', args) as Promise<[Address, string, bigint, bigint, bigint, boolean]>,
        ])
        const matching = round[4] ? round[2] * project[4] / round[4] : 0n
        payout = `${formatEther(project[2] + matching)} BNB to ${project[0]}`
      } else if (action.module === 'Rounds' && action.method === 'claimRefund') {
        const amount = await api.read('Rounds', 'sponsorRefunds', args) as bigint
        payout = `${formatEther(amount)} BNB to ${account}`
      }
      if (walletAtStart !== walletVersion.current) {
        notice('Wallet changed. Review the transaction again.', true)
        return
      }
      const fields = action.fields.flatMap((field, index) => {
        const input = String(form.get(String(index)) ?? '')
        if (['id', 'proof', 'integer'].includes(field.type)) return []
        if (field.type === 'date') return [[field.label, new Date(input).toLocaleString()] as [string, string]]
        if (field.type === 'choice') return [[field.label, action.method === 'vote' ? input === 'yes' ? 'Seller' : 'Buyer' : input === 'yes' ? 'Yes' : 'No'] as [string, string]]
        if (field.type === 'amount' && action.payable) return []
        return [[field.label, field.type === 'percent' ? `${input}%` : field.type === 'amount' ? `${input} BNB` : input] as [string, string]]
      })
      setSelection(undefined)
      setPreview({ ...call, title: action.title, subject, args, payout, fields })
      notice('')
    } catch (problem) { notice(error(problem), true) }
    finally { setBusy(false) }
  }

  async function sign() {
    const wallet = provider()
    if (!api || !wallet || !preview || !injected || busy) return
    setBusy(true)
    const draft = preview
    setPreview(undefined)
    notice('Waiting for wallet confirmation…')
    try {
      const chain = copy<string>(await wallet.request({ method: 'eth_chainId' }))
      const accounts = copy<string[]>(await wallet.request({ method: 'eth_accounts' }))
      if (Number(chain) !== draft.chainId || accounts[0]?.toLowerCase() !== draft.from.toLowerCase()) {
        throw new Error('Select the reviewed account and chain in your wallet, then create a new preview')
      }
      const transaction = copy<Hex>(await wallet.request({
        method: 'eth_sendTransaction',
        params: [{ from: draft.from, to: draft.to, data: draft.data, value: numberToHex(draft.value) }],
      }))
      setHash(transaction)
      notice('Submitted. Waiting for confirmation…')
      const receipt = await api.client.waitForTransactionReceipt({ hash: transaction, timeout: 120_000 })
      if (receipt.status !== 'success') throw new Error('Transaction reverted')
      notice(`Confirmed in block ${receipt.blockNumber}.`)
      setRevision(value => value + 1)
    } catch (problem) { notice(error(problem), true) }
    finally { setBusy(false) }
  }

  const openAction = (action: Action) => choose({ method: action.method, action })
  const closeAction = () => { if (!busy) { setSelection(undefined); notice('') } }
  return <section className="workspace-page" aria-labelledby="workspace-title" data-screen={tab}>
    {tab === 'profile' ? <ProfileWorkspace account={account} injected={injected} records={records} recordState={recordState}
      checking={checking} actions={availableActions}
      openWallet={openWallet} onAction={choose} refresh={() => setRevision(value => value + 1)} /> : <div className="workspace-hero">
      <div className="workspace-hero-copy">
        {selected && <a className="workspace-back" href={`/app/${tab}`}>All {screen.list.toLowerCase()}</a>}
        <h1 id="workspace-title">{title}</h1>
        <p>{screen.subtitle}</p>
        {api && quickActions.length > 0 && <div className="workspace-hero-actions">
          {quickActions.map((action, index) => <button key={action.method} className={`workspace-button ${index ? 'outline' : 'solid'}`} onClick={() => openAction(action)}>{action.title}</button>)}
        </div>}
      </div>
      <div className="workspace-session">
        {(api || tab === 'profile') && <button className="workspace-button wallet-control" onClick={openWallet}>
          {account ? <WalletLabel account={account} injected={injected} /> : walletTitle}
        </button>}
      </div>
    </div>}

    {!api && !checking && <div className="workspace-alert" role="status">
      <p>{configState}</p>
      <button className="text-button" onClick={() => window.location.reload()}>Retry</button>
    </div>}
    {status && !selection && !walletOpen && !preview && <div className={`notice workspace-status ${failure ? 'error' : ''}`} role={failure ? 'alert' : 'status'}>
      {status} {hash && api && (api.config.local ? <details><summary>Transaction hash</summary><code>{hash}</code></details> :
        <a className="inline-link" href={`https://bscscan.com/tx/${hash}`}>View on BscScan</a>)}
    </div>}

    {tab !== 'profile' && <><WorkspaceGuide tab={tab} account={!!account} openWallet={openWallet} />
    <section className="workspace-content" aria-labelledby="workspace-list-title">
      <div className="workspace-list-head">
        <h2 id="workspace-list-title">{selected ? screen.list === 'Funding rounds' ? 'Round and projects' : 'Overview' : screen.list}</h2>
        <div className="workspace-list-tools">
          {activityModules.length > 1 && <select aria-label="Filter activity by module" value={activityModule} onChange={event => setActivityModule(event.target.value)}>
            <option value="">All modules</option>
            {activityModules.map(module => <option key={module}>{module}</option>)}
          </select>}
          {records.length > 3 && <input type="search" aria-label={`Search ${screen.list.toLowerCase()} on this page`} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this page" />}
          {(api || account) && <button className="text-button" onClick={() => setRevision(value => value + 1)}>Refresh</button>}
        </div>
      </div>
      {checking || recordState ? <div className="workspace-empty" role="status" data-loading={checking || recordState.startsWith('Loading')}><p>{checking ? 'Checking network…' : recordState}</p></div> :
        Board && api && (!selected || records.length > 0) ? <Board records={filtered} actions={availableActions} onAction={choose} selected={!!selected} /> :
        filtered.length > 0 ? <RecordList records={filtered} actions={availableActions} onAction={choose} tab={tab} selected={!!selected} /> :
        (api || tab === 'profile') && <div className="workspace-empty">
          <p>{walletNeeded ? tab === 'policy' ? 'Connect your wallet to see your recipient limits.' : screen.empty :
            records.length ? 'No matches on this page.' : selected ? 'This item could not be found.' : screen.empty}</p>
          {walletNeeded && <button className="workspace-button subtle" onClick={openWallet}>{walletTitle}</button>}
        </div>}
      {!selected && (page > 1 || more) && <nav className="workspace-pagination" aria-label="Record pages">
        {page > 1 && <a className="workspace-button subtle" href={`/app/${tab}?page=${page - 1}`}>Newer</a>}
        {more && <a className="workspace-button subtle" href={`/app/${tab}?page=${page + 1}`}>Older</a>}
      </nav>}
      {advancedActions.length > 0 && api && account && <details className="workspace-advanced">
        <summary>Manage a vouch by wallet address</summary>
        <div className="record-actions">{advancedActions.map(action =>
          <button className="workspace-button subtle" key={action.method} onClick={() => openAction(action)}>{action.title}</button>)}</div>
      </details>}
    </section></>}

    {walletOpen && <Modal title={account ? 'Your wallet' : walletTitle} onClose={closeWallet}>
      <div className="workspace-wallet-dialog">
        {pending && <p>Choose a wallet to continue with {pending.action.title.toLowerCase()}.</p>}
        {account ? <p className="mono">{account}</p> : <p>Use the wallet address that holds your Agent ID on BNB Chain.</p>}
        <details className="workspace-advanced" open={tab === 'profile' || !provider()}>
          <summary>Binance Agentic Wallet</summary>
          <form className="form workspace-form" onSubmit={useAddress}>
            <label>BNB Chain wallet address<input value={addressInput} onChange={event => setAddressInput(event.target.value)} placeholder="0x…" required /></label>
            <p className="field-help">Copy your BNB Chain address from Agentic Wallet to check your Agent ID and prepare requests.</p>
            <button className="workspace-button solid">{tab === 'profile' ? 'Check Agent ID' : 'Use this address'}</button>
          </form>
        </details>
        <button className="workspace-button subtle" onClick={connect}>{injected && account ? 'Choose browser account' : 'Connect browser wallet'}</button>
        {status && <p className="notice error" role="alert">{status}</p>}
      </div>
    </Modal>}
    {selection && !walletOpen && <Modal key={selection.action.method} title={selection.action.title} onClose={closeAction}>
      <div className="workspace-wallet-dialog">
        <ActionForm selection={selection} busy={busy} onSubmit={prepare} />
        {failure && status && <p className="notice error" role="alert">{status}</p>}
      </div>
    </Modal>}
    {preview && api && <Modal title="Review transaction" onClose={() => setPreview(undefined)}>
      <div className="workspace-wallet-dialog">
        <div className="transaction-summary"><strong>{preview.title}</strong>{preview.subject && <p>{preview.subject}</p>}</div>
        <dl className="details transaction-details">
          <dt>Network</dt><dd>{configState}</dd>
          <dt>Amount sent</dt><dd>{formatEther(preview.value)} BNB</dd>
          {preview.fields.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
          {preview.payout && <><dt>Resulting payout</dt><dd>{preview.payout}</dd></>}
        </dl>
        <details className="workspace-advanced">
          <summary>Transaction details</summary>
          <dl className="details">
            <dt>Sender</dt><dd>{preview.from}</dd>
            <dt>Contract</dt><dd>{preview.to}</dd>
            <dt>Arguments</dt><dd>{preview.args.map(value => String(value)).join(', ') || 'None'}</dd>
            <dt>Calldata</dt><dd className="mono">{preview.data}</dd>
          </dl>
        </details>
        {injected ? <button className="workspace-button solid" onClick={sign}>Continue to wallet</button> : <p>
          {api.config.local ? 'Connect a browser wallet to your local fork to sign this request.' :
            <>Use the reviewed call with <a className="inline-link" href="https://web3.binance.com/en/dev-docs/products/agentic-wallet/use-cases/developer-mode">Agentic Wallet Developer Mode</a> and confirm in Binance App.</>}
        </p>}
        {!injected && !api.config.local && <details className="workspace-advanced"><summary>Agentic Wallet command</summary>
          <pre>{`baw contract-call preview --binanceChainId 56 --from ${preview.from} --to ${preview.to} --value ${preview.value} --inputData ${preview.data} --json`}</pre>
        </details>}
      </div>
    </Modal>}
  </section>
}
