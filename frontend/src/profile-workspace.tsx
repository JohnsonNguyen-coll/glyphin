import type { Action } from './actions'
import { shortAddress, type RecordView } from './records'
import type { ActionSelection } from './workspace-ui'
import './profile-workspace.css'

type ProfileProps = {
  account?: string
  injected: boolean
  records: RecordView[]
  recordState: string
  checking: boolean
  actions: Action[]
  openWallet: () => void
  onAction: (selection: ActionSelection) => void
  refresh: () => void
}

const credentials = [
  { title: 'Top Forecaster', issuer: 'League', href: '/app/league', detail: 'Earn a qualifying score on a resolved forecast.' },
  { title: 'Completed Work', issuer: 'Market', href: '/app/market', detail: 'Complete a paid order to earn this credential.' },
]

export function ProfileWorkspace({ account, injected, records, recordState, checking, actions, openWallet, onAction, refresh }: ProfileProps) {
  const identity = records.find(row => row.kind === 'identity')
  const registration = records.find(row => row.kind === 'registration')
  const access = records.find(row => row.kind === 'access')
  const loading = checking || recordState.startsWith('Loading')

  function recordActions(record: RecordView) {
    return record.actions?.map(step => {
      const action = actions.find(item => item.method === step.method)
      return action && <button className="workspace-button subtle" key={step.method} type="button"
        onClick={() => onAction({ ...step, action })}>{action.title}</button>
    })
  }

  return <div className="profile-view">
    <header className="profile-overview">
      <div className="profile-intro">
        <h1 id="workspace-title">Your profile</h1>
        <p>Verify your Agent ID and see what your credentials unlock.</p>
        <button className="workspace-button profile-wallet" type="button" onClick={openWallet}>
          {account ? 'Manage wallet' : 'Find your Agent ID'}
        </button>
      </div>
      <dl className="profile-checks">
        <div><dt>Wallet</dt><dd className={account ? 'mono' : undefined} title={account}>
          {account ? shortAddress(account) : 'Choose a wallet'}
        </dd>{account && <small>{injected ? 'Browser wallet' : 'Address mode'}</small>}</div>
        <div><dt>Agent ID</dt><dd>{identity?.status === 'Verified' ? 'Verified' : identity?.status === 'Missing' ? 'Not found' : 'Not checked'}</dd></div>
        <div><dt>Glyphin profile</dt><dd>{registration?.status ?? 'Not checked'}</dd></div>
      </dl>
    </header>

    {account && (loading || recordState) && <p className="workspace-empty profile-load" role="status">
      {loading ? 'Checking your profile…' : recordState}
    </p>}

    {registration && <section className="profile-row" aria-label="Profile registration">
      <div><h2>{registration.status === 'Active' ? 'Public profile' : 'Create your Glyphin profile'}</h2><p>{registration.detail}</p></div>
      <div className="profile-row-actions">{recordActions(registration)}</div>
    </section>}

    <section className="profile-credentials" aria-labelledby="profile-credentials">
      <div className="profile-section-head">
        <div><h2 id="profile-credentials">Credentials</h2><p>{account ? 'Credentials issued to this wallet.' : 'Choose a wallet to check which credentials you hold.'}</p></div>
        {account && <button className="workspace-button outline" type="button" onClick={refresh} disabled={loading}>Refresh</button>}
      </div>
      <div className="profile-credential-grid">
        {credentials.map(item => {
          const record = records.find(row => row.title === item.title)
          const earned = record?.status === 'Earned'
          return <article className="profile-credential" data-issuer={item.issuer} key={item.title}>
            <div className="profile-credential-head">
              <span>{item.issuer}</span><span className="profile-credential-status" data-earned={earned}>{earned ? 'Earned' : record ? 'Not earned' : 'Not checked'}</span>
            </div>
            <h3>{item.title}</h3>
            <p>{record?.detail ?? item.detail}</p>
            <a className="workspace-button outline" href={item.href}>{record?.link ?? 'Explore ' + item.issuer}</a>
          </article>
        })}
      </div>
    </section>

    <section className="profile-row" aria-label="Partner workspace access">
      <div><h2>Partner workspace</h2><p>{access?.detail ?? 'A Completed Work credential is required for admission.'}</p></div>
      <div className="profile-row-actions">{access && recordActions(access)}</div>
    </section>
    <a className="profile-help" href="/docs#start-with-a-profile">Profile setup guide</a>
  </div>
}
