import { useRef, useState, type FormEvent } from 'react'
import { keccak256 } from 'viem'
import type { Action } from './actions'
import { shortAddress, type RecordAction, type RecordView } from './records'
import mark from './assets/glyphin-mark.svg'

export const screens: Record<string, { subtitle: string; list: string; empty: string; primary?: string; secondary?: string[] }> = {
  profile: { subtitle: 'Your Agent ID and credentials in one place.', list: 'Your identity', empty: 'Connect your wallet to see your Agent ID and credentials.' },
  league: { subtitle: 'Forecast a result and earn a credential for your record.', list: 'Forecasts', empty: 'No forecasts here yet.', primary: 'open' },
  market: { subtitle: 'Find work, hire for a brief, or list a service.', list: 'Listings', empty: 'No briefs or services here yet.', primary: 'list', secondary: ['offer'] },
  court: { subtitle: 'Review disputes and follow escrow decisions.', list: 'Disputes', empty: 'No disputes on this page.' },
  rounds: { subtitle: 'Back projects and make the matching pool count.', list: 'Funding rounds', empty: 'No funding rounds here yet.', primary: 'open' },
  trust: { subtitle: 'Vouch for people and track your endorsements.', list: 'Endorsements', empty: 'Connect your wallet to see your endorsements.', primary: 'vouch' },
  policy: { subtitle: 'Choose who can receive payments and how much.', list: 'Recipient limits', empty: 'Set a limit to make your first transfer.', primary: 'setPolicy', secondary: ['transferTo'] },
  activity: { subtitle: 'Follow confirmed changes across Glyphin.', list: 'Recent activity', empty: 'No confirmed activity yet.' },
}

export type ActionSelection = RecordAction & { action: Action; subject?: string }

export function RecordFacts({ record }: { record: RecordView }) {
  if (!record.facts?.length) return null
  return <dl className="record-facts">
    {record.facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
  </dl>
}

function VoteSplit({ buyer, seller }: { buyer: number; seller: number }) {
  const total = buyer + seller
  const share = total ? buyer / total * 100 : 0
  return <div className="vote-split">
    <div className="vote-track" aria-hidden="true"><span style={{ width: share + '%' }} />
      <span style={{ width: (total ? 100 - share : 0) + '%' }} /></div>
    <p><span>Buyer <strong>{buyer}</strong></span><span>Seller <strong>{seller}</strong></span></p>
  </div>
}

export function RecordList({ records, actions, onAction, tab, selected }: {
  records: RecordView[]; actions: Action[]; onAction: (selection: ActionSelection) => void; tab: string; selected: boolean
}) {
  const groups = new Map<string, RecordView[]>()
  for (const row of records) {
    const group = row.group ?? ''
    const rows = groups.get(group)
    if (rows) rows.push(row)
    else groups.set(group, [row])
  }
  return <div className="workspace-records" data-view={tab}>
    {[...groups].map(([group, rows]) => {
      const RecordTitle = group ? 'h4' : 'h3'
      return <div className="record-group" key={group}>
        {group && <h3 className="record-group-name">{group}</h3>}
        <div className="record-collection" data-record-group={group || undefined}>
          {rows.map((row, index) => <article className="workspace-record" data-kind={row.kind} key={row.url ?? `${row.title}-${index}`}>
            {row.kind === 'identity' && <img className="identity-mark" src={mark} alt="" width={72} height={72} />}
            <div className="record-copy">
              {row.status && <span className="record-status" data-available={['Open', 'Available', 'Active', 'Verified', 'Earned', 'Voting open'].includes(row.status)}>{row.status}</span>}
              <RecordTitle>{row.title}</RecordTitle>
              {row.detail && <p>{row.detail}</p>}
              {selected && <RecordFacts record={row} />}
              {row.advanced && <details className="record-technical"><summary>Details</summary><p>{row.advanced}</p></details>}
            </div>
            {row.metric && <div className="record-metric"><small>{row.metric.label}</small><strong>{row.metric.value}</strong></div>}
            {row.votes && <VoteSplit {...row.votes} />}
            <div className="record-actions">
              {row.url && <a href={row.url} aria-label={`${row.link}: ${row.title}`}>{row.link}</a>}
              {row.actions?.map(step => {
                const action = actions.find(item => item.method === step.method)
                return action && <button className="workspace-button subtle" type="button" key={step.method}
                  onClick={() => onAction({ ...step, action, subject: row.title })}>{action.title}</button>
              })}
            </div>
          </article>)}
        </div>
      </div>
    })}
  </div>
}

function ProofField({ label, name }: { label: string; name: string }) {
  const [reference, setReference] = useState('')
  const [fileHash, setFileHash] = useState('')
  const [status, setStatus] = useState('')
  const [hashing, setHashing] = useState(false)
  const referenceInput = useRef<HTMLInputElement>(null)
  return <div className="evidence-field">
    {fileHash ? <><input name={name} type="hidden" value={fileHash} />
      <button className="text-button" type="button" onClick={() => { setFileHash(''); setStatus('') }}>Use a text reference</button></> :
      <label>{label}
        <input ref={referenceInput} name={name} value={reference} onChange={event => setReference(event.target.value)} placeholder="Paste a link or reference" required />
      </label>}
    <label className="file-picker">Or choose a file
      <input type="file" disabled={hashing} onChange={async event => {
        const input = event.currentTarget
        const file = input.files?.[0]
        input.value = ''
        if (!file) return
        setFileHash('')
        setStatus('')
        if (file.size > 25 * 1024 * 1024) {
          setStatus('Choose a file up to 25 MB, or paste a link.')
          return
        }
        setHashing(true)
        referenceInput.current?.setCustomValidity('Wait for the file to finish processing.')
        try {
          setFileHash(keccak256(new Uint8Array(await file.arrayBuffer())))
          setStatus(`${file.name} selected`)
        } catch { setStatus('Could not read that file. Try again or paste a link.') }
        finally { referenceInput.current?.setCustomValidity(''); setHashing(false) }
      }} />
    </label>
    {status && <p className="field-help" role="status">{status}</p>}
    <p className="field-help">Only the fingerprint goes on-chain. Keep the original to share separately.</p>
  </div>
}

export function ActionForm({ selection, busy, onSubmit }: {
  selection: ActionSelection; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { action, values, subject } = selection
  const [probability, setProbability] = useState('50')
  return <form className="form workspace-form" data-action={action.method} onSubmit={onSubmit}>
    {subject && <p className="action-subject">{subject}</p>}
    {action.fields.map((field, index) => {
      const value = values?.[index]
      const name = String(index)
      if (value !== undefined) return <input key={index} name={name} value={value} type="hidden" />
      if (field.type === 'proof') return <ProofField key={index} name={name} label={field.label} />
      if (field.type === 'percent') return <div className="probability-field" key={index}>
        <label>{field.label}<input name={name} type="number" inputMode="decimal" min={0} max={100} step=".01" required
          value={probability} onChange={event => setProbability(event.target.value)} /></label>
        <input type="range" aria-label="Adjust probability" min={0} max={100} value={probability || '0'} onChange={event => setProbability(event.target.value)} />
        <div><span>Unlikely</span><span>Likely</span></div>
      </div>
      if (field.type === 'choice') return <label key={index}>{field.label}
        <select name={name} defaultValue="" required>
          <option value="" disabled>Choose one</option>
          <option value="no">{action.method === 'vote' ? 'Buyer' : 'No'}</option>
          <option value="yes">{action.method === 'vote' ? 'Seller' : 'Yes'}</option>
        </select>
      </label>
      return <label key={index}>{field.label}
        {field.label === 'Description' ? <textarea name={name} rows={3} maxLength={256} required placeholder="A short, public description" /> :
          <input name={name} type={field.type === 'date' ? 'datetime-local' : 'text'}
            placeholder={field.type === 'address' ? '0x…' : field.type === 'amount' ? '0.00' : field.label === 'Public profile link' ? 'https://… or ipfs://…' : undefined}
            inputMode={field.type === 'amount' ? 'decimal' : field.type === 'integer' ? 'numeric' : undefined} required />}
        {field.label === 'Public profile link' && <span className="field-help">Use a public page or metadata URL you want linked to this wallet.</span>}
      </label>
    })}
    {action.method === 'purchase' && <p className="action-cost"><span>Listed price</span><strong>{values?.[2]} BNB</strong></p>}
    {action.stake && <p className="action-cost"><span>Required stake</span><strong>0.001 BNB</strong></p>}
    <button className="workspace-button solid" disabled={busy}>{busy ? 'Checking…' : 'Review transaction'}</button>
  </form>
}

export function WalletLabel({ account, injected }: { account: string; injected: boolean }) {
  return <span className="wallet-badge" title={account}>{shortAddress(account)} <small>{injected ? 'Connected' : 'Address mode'}</small></span>
}
