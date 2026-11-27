import { useEffect, useState, type FormEvent } from 'react'
import { formatEther, getAddress, isAddress, numberToHex, type Address, type Hex } from 'viem'
import { agentIDBalance, createGlyphin, deployment, type Glyphin } from '../../backend/sdk/index.js'
import { actions, parseAction, privileged } from './actions'
import { apps } from './content'
import { Modal } from './Modal'
import { loadRecords, type RecordView } from './records'

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on?(event: string, handler: (data: unknown) => void): void
  removeListener?(event: string, handler: (data: unknown) => void): void
}
type Preview = ReturnType<Glyphin['prepare']> & { title: string; args: readonly unknown[]; payout?: string }
const copy = <T,>(value: unknown) => value as T
const error = (value: unknown) => value instanceof Error ? (copy<{ shortMessage?: string }>(value).shortMessage ?? value.message) : String(value)
const provider = () => copy<{ ethereum?: Provider }>(window).ethereum

const descriptions: Record<string, string> = {
  profile: 'Register a profile using the wallet that holds your Agent ID. Check credentials before carrying them into another app.',
  trust: 'Review staked endorsements and the points they contribute as they age.',
  policy: 'Set recipient-specific limits with an expiry. Those limits apply to transfers through Policy Vault.',
  activity: 'Review confirmed events from Glyphin contracts.',
}
for (const app of apps) descriptions[app.key] = app.description

export function Workspace({ tab }: { tab: string }) {
  const [api, setApi] = useState<Glyphin>()
  const [configState, setConfigState] = useState('Checking deployment configuration…')
  const [account, setAccount] = useState<Address>()
  const [injected, setInjected] = useState(false)
  const [addressInput, setAddressInput] = useState('')
  const [records, setRecords] = useState<RecordView[]>([])
  const [recordState, setRecordState] = useState('')
  const [actionIndex, setAction] = useState(0)
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [failure, setFailure] = useState(false)
  const [hash, setHash] = useState<Hex>()
  const [revision, setRevision] = useState(0)
  const [operator, setOperator] = useState(false)
  const selected = window.location.pathname.split('/')[3] ?? ''
  const title = tab[0].toUpperCase() + tab.slice(1)
  const role = privileged[tab]
  const availableActions = [...(actions[tab] ?? []), ...(operator && role ? role.actions : [])]
  const action = availableActions[actionIndex] ?? availableActions[0]

  useEffect(() => {
    setOperator(false)
    setAction(0)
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
          setConfigState('No deployment configured. Set VITE_DEPLOYMENT_URL or configure a local BNB Chain fork.')
          return
        }
        const glyphin = createGlyphin(deployment(await response.json()))
        await glyphin.verify()
        if (!controller.signal.aborted) {
          setApi(glyphin)
          setConfigState(glyphin.config.local ? 'BNB Chain local fork · no mainnet transactions' : 'BNB Smart Chain · chain 56')
        }
      } catch (problem) {
        if (!controller.signal.aborted) setConfigState(`Deployment check failed: ${error(problem)}`)
      }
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
      setPreview(undefined)
    }
    const chainChanged = () => setPreview(undefined)
    wallet.on?.('accountsChanged', changed)
    wallet.on?.('chainChanged', chainChanged)
    return () => {
      wallet.removeListener?.('accountsChanged', changed)
      wallet.removeListener?.('chainChanged', chainChanged)
    }
  }, [injected])

  useEffect(() => {
    if (!api && tab !== 'profile') return
    if (['profile', 'trust'].includes(tab) && !account) {
      setRecords([])
      setRecordState('Connect your wallet or enter your own Agentic Wallet address.')
      return
    }
    const controller = new AbortController()
    setRecordState(api ? 'Reading deployment…' : 'Reading Agent ID on BNB Chain…')
    setRecords([])
    const result = api ? loadRecords(api, tab, account, selected, controller.signal) :
      agentIDBalance(account!).then(balance => [{
        title: 'Agent ID · BNB Smart Chain',
        detail: balance > 0n ? 'Verified on-chain for this address' : 'This address does not hold Agent ID',
      }])
    result
      .then(rows => {
        if (controller.signal.aborted) return
        setRecords(rows)
        setRecordState(rows.length ? '' : 'No records yet.')
      })
      .catch(problem => {
        if (!controller.signal.aborted) setRecordState(`Could not load records: ${error(problem)}`)
      })
    return () => controller.abort()
  }, [api, account, selected, tab, revision])

  function notice(message: string, failed = false) {
    setStatus(message)
    setFailure(failed)
  }

  async function connect() {
    try {
      const wallet = provider()
      if (!wallet) throw new Error('No browser wallet found. You can prepare a request for Agentic Wallet using your own address.')
      const [first] = copy<string[]>(await wallet.request({ method: 'eth_requestAccounts' }))
      if (!first || !isAddress(first)) throw new Error('Wallet did not return an account')
      setAccount(getAddress(first))
      setInjected(true)
      try { sessionStorage.setItem('glyphin-wallet', 'injected') } catch { /* Optional UI preference. */ }
      notice('')
    } catch (problem) { notice(error(problem), true) }
  }

  function useAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAddress(addressInput.trim()) || BigInt(addressInput.trim()) === 0n) return notice('Enter your own valid wallet address', true)
    setAccount(getAddress(addressInput.trim()))
    setInjected(false)
    try { sessionStorage.setItem('glyphin-wallet', addressInput.trim()) } catch { /* Optional UI preference. */ }
    notice('')
  }

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || !account || !action || busy) return
    setBusy(true)
    setHash(undefined)
    notice('Simulating transaction…')
    try {
      const { args, value } = parseAction(action, new FormData(event.currentTarget))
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
      setPreview({ ...call, title: action.title, args, payout })
      notice('Simulation succeeded. Review the transaction.')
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

  return <section aria-labelledby="workspace-title">
    <div className="workspace-heading"><h1 id="workspace-title">{title}</h1><p>{descriptions[tab]}</p></div>
    <div className="workspace-controls">
      <div className="toolbar network-toolbar">
        <p className="notice" role="status">{configState}</p>
        {(api || tab === 'profile') && <div className="actions">
          <button className="button secondary" onClick={connect}>{injected && account ? 'Change wallet' : 'Connect browser wallet'}</button>
          <button className="button secondary" onClick={() => setRevision(value => value + 1)}>Refresh data</button>
        </div>}
      </div>
      {(api || tab === 'profile') && <form className="toolbar wallet-toolbar" onSubmit={useAddress}>
        <label htmlFor="wallet-address">Your Agentic Wallet address</label>
        <input id="wallet-address" className="wallet-address" value={addressInput} onChange={event => setAddressInput(event.target.value)} placeholder="0x…" required />
        <button className="button secondary">Use address</button>
      </form>}
      {account && <p className="mono">{account}</p>}
    </div>
    {status && <p className={`notice workspace-status ${failure ? 'error' : ''}`} role={failure ? 'alert' : 'status'}>{status} {hash && api && (api.config.local ? <code>{hash}</code> : <a className="inline-link" href={`https://bscscan.com/tx/${hash}`}>View on BscScan</a>)}</p>}
    <div className="workspace-grid">
      <section className="panel"><h2>{tab === 'activity' ? 'Confirmed events' : 'On-chain records'}</h2>
        {selected && <a className="inline-link" href={`/app/${tab}`}>Back to {title}</a>}
        <p role="status">{api || tab === 'profile' ? recordState : 'Connect a verified deployment to see records.'}</p>
        <div className="record-list">{records.map((record, index) => <article key={`${record.title}-${index}`} className="record">
          <h3>{record.title}</h3><p>{record.detail}</p>{record.url && <a href={record.url}>{record.link}</a>}
        </article>)}</div>
      </section>
      {action && <section className="panel"><h2>Actions</h2>
        {api && account ? <>
          <div className="form"><label>Choose an action<select value={actionIndex} onChange={event => setAction(Number(event.target.value))}>
            {availableActions.map((item, index) => <option key={item.method} value={index}>{item.title}</option>)}
          </select></label></div>
          <form className="form" key={action.method} onSubmit={prepare}>
            {action.fields.map((field, index) => <label key={index}>{field.label}
              {field.type === 'choice' ? <select name={String(index)} defaultValue="yes"><option value="yes">Yes</option><option value="no">No</option></select> :
                <input name={String(index)} type={field.type === 'date' ? 'datetime-local' : 'text'} defaultValue={field.type === 'id' && index === 0 ? selected : undefined} inputMode={['amount', 'percent'].includes(field.type) ? 'decimal' : undefined} required />}
            </label>)}
            {action.stake && <p>Stake 0.001 BNB.</p>}
            <button className="button primary" disabled={busy}>Preview transaction</button>
          </form>
        </> : <p>Connect a verified deployment and your wallet to prepare a transaction.</p>}
      </section>}
    </div>
    {preview && api && <Modal title={preview.title} onClose={() => setPreview(undefined)}>
      <dl className="details">
        <dt>Network</dt><dd>{api.chain.name} ({preview.chainId})</dd>
        <dt>Sender</dt><dd>{preview.from}</dd>
        <dt>Contract</dt><dd>{preview.to}</dd>
        <dt>Native value</dt><dd>{formatEther(preview.value)} BNB</dd>
        {preview.payout && <><dt>Resulting payout</dt><dd>{preview.payout}</dd></>}
        <dt>Arguments</dt><dd>{preview.args.map(value => String(value)).join(', ') || 'None'}</dd>
        <dt>Calldata</dt><dd className="mono">{preview.data}</dd>
      </dl>
      {injected ? <button className="button primary" onClick={sign}>Review in browser wallet</button> : <p>
        {api.config.local ? 'Use a browser wallet connected to your local fork to sign this request.' :
          <>Use the reviewed sender and calldata with <a className="inline-link" href="https://web3.binance.com/en/dev-docs/products/agentic-wallet/use-cases/developer-mode">Agentic Wallet Developer Mode</a>, then confirm in Binance App.</>}
      </p>}
      {!injected && !api.config.local && <pre aria-label="Agentic Wallet preview command">{`baw contract-call preview --binanceChainId 56 --from ${preview.from} --to ${preview.to} --value ${preview.value} --inputData ${preview.data} --json`}</pre>}
    </Modal>}
  </section>
}
