import { useState } from 'react'
import type { Action } from './actions'
import type { RecordView } from './records'
import { RecordFacts, type ActionSelection } from './workspace-ui'

type BoardProps = { records: RecordView[]; actions: Action[]; onAction: (selection: ActionSelection) => void; selected: boolean }

function RecordButtons({ record, actions, onAction }: Omit<BoardProps, 'records' | 'selected'> & { record: RecordView }) {
  return <div className="board-actions">
    {record.actions?.map((step, index) => {
      const action = actions.find(item => item.method === step.method)
      return action && <button type="button" key={step.method} className={`workspace-button ${index ? 'outline' : 'solid'}`}
        onClick={() => onAction({ ...step, action, subject: record.title })}>{action.title}</button>
    })}
    {record.url && <a className="board-link" href={record.url} aria-label={`${record.link}: ${record.title}`}>{record.link}</a>}
  </div>
}

function RecordDetails({ value }: { value?: string }) {
  return value && <details className="record-technical"><summary>On-chain details</summary><p>{value}</p></details>
}


const forecastTabs = ['All', 'Open', 'Awaiting result', 'Resolved'] as const
type ForecastFilter = typeof forecastTabs[number]

export function ForecastBoard({ records, actions, onAction, selected }: BoardProps) {
  const [filter, setFilter] = useState<ForecastFilter>('All')
  const rounds = records.filter(record => record.kind === 'forecast')
  const leaders = records.filter(record => record.group === 'Leaderboard')
  const matches = (record: RecordView, status: ForecastFilter) => status === 'All' ||
    record.status === status || status === 'Open' && record.status === 'Forecast submitted'
  const visible = rounds.filter(record => matches(record, filter))
  const [featured, ...others] = visible

  return <div className="forecast-board">
    {!selected && <div className="board-tabs" aria-label="Filter forecasts" role="group">
      {forecastTabs.map(status => <button key={status} type="button" aria-pressed={status === filter} onClick={() => setFilter(status)}>
        {status} <span>{rounds.filter(record => matches(record, status)).length}</span>
      </button>)}
    </div>}
    <div className="forecast-layout">
      <div>
        {featured ? <article className="forecast-feature">
          <div className="forecast-feature-main">
            <span className="board-status" data-active={matches(featured, 'Open')}>{featured.status}</span>
            <h3>{featured.title}</h3>
            {(featured.status === 'Resolved' || !selected) && <p>{featured.detail}</p>}
            {selected && <RecordFacts record={featured} />}
            <RecordButtons record={featured} actions={actions} onAction={onAction} />
            <RecordDetails value={featured.advanced} />
          </div>
          {featured.metric && <dl className="forecast-result">
            <dt>{featured.metric.label}</dt>
            <dd>{featured.metric.value}</dd>
          </dl>}
        </article> : <div className="workspace-empty"><h3>{filter === 'Open' ? 'No open rounds' : 'No forecasts in this view'}</h3>
          <p>Choose another status to see the other rounds on this page.</p>
          {filter !== 'All' && <button className="workspace-button subtle" type="button" onClick={() => setFilter('All')}>Show all forecasts</button>}
        </div>}
        {others.length > 0 && <ul className="forecast-list">
          {others.map((record, index) => <li key={record.url ?? index}>
            <div>
              <span className="board-status" data-active={matches(record, 'Open')}>{record.status}</span>
              <h3>{record.title}</h3>
              <p>{record.metric ? `${record.metric.label} ${record.metric.value} · ` : ''}{record.detail}</p>
            </div>
            <RecordButtons record={record} actions={actions} onAction={onAction} />
          </li>)}
        </ul>}
        {leaders.length > 0 && <section className="forecast-leaders" aria-label="Leaderboard">
          <h3>Leaderboard</h3>
          <ol className="forecast-list">{leaders.map((row, index) => <li key={row.advanced ?? index}>
            <strong>{row.title}</strong><span>{row.detail}</span><RecordDetails value={row.advanced} />
          </li>)}</ol>
        </section>}
      </div>
      <aside className="forecast-credential">
        <h3>Top Forecaster</h3>
        <p>A qualifying forecast earns a credential you can use to accept gated briefs in Market.</p>
        <a className="board-link" href="/app/profile">View your credentials</a>
      </aside>
    </div>
  </div>
}

const marketTabs = ['Work briefs', 'Services', 'My work'] as const
type MarketFilter = typeof marketTabs[number]

const orderProgress = ['Open', 'In progress', 'Delivered', 'Paid']
function OrderProgress({ status }: { status?: string }) {
  const current = orderProgress.indexOf(status ?? '')
  if (current < 0) return null
  return <ol className="order-progress" aria-label="Order progress">
    {orderProgress.map((step, index) => <li key={step} aria-current={index === current ? 'step' : undefined}
      data-reached={index <= current}>{step}</li>)}
  </ol>
}

export function MarketBoard({ records, actions, onAction, selected }: BoardProps) {
  const [filter, setFilter] = useState<MarketFilter>('Work briefs')
  const [onlyOpen, setOnlyOpen] = useState(false)
  const matches = (record: RecordView, category: MarketFilter) =>
    category === 'My work' ? record.owned : record.kind === (category === 'Work briefs' ? 'brief' : 'service')
  const active = (record: RecordView) => record.status === 'Open' || record.status === 'Available'
  const visible = records.filter(record => record.kind !== 'balance' &&
    (selected || matches(record, filter) && (filter === 'My work' || !onlyOpen || active(record))))
  const balance = records.find(record => record.kind === 'balance')

  return <div className="market-board">
    {balance && <div className="market-balance">
      <div><p>{balance.title}</p><strong>{balance.metric?.value}</strong></div>
      <RecordButtons record={balance} actions={actions} onAction={onAction} />
    </div>}
    {!selected && <div className="market-toolbar">
      <div className="board-tabs" aria-label="Marketplace view" role="group">
        {marketTabs.map(category => <button key={category} type="button" aria-pressed={category === filter} onClick={() => setFilter(category)}>
          {category} <span>{records.filter(record => matches(record, category)).length}</span>
        </button>)}
      </div>
      {filter !== 'My work' && <label className="market-toggle"><input type="checkbox" checked={onlyOpen} onChange={event => setOnlyOpen(event.target.checked)} /> Open only</label>}
    </div>}
    {visible.length > 0 ? <div className="market-directory" data-view={selected ? 'detail' : filter === 'Services' ? 'services' : 'briefs'}>
      {visible.map((record, index) => <article className="market-entry" key={record.url ?? `${record.title}-${index}`}>
        <div className="market-entry-copy">
          <span className="board-status" data-active={active(record)}>{record.status}</span>
          <h3>{record.title}</h3>
          <p>{record.detail}</p>
          {selected && <OrderProgress status={record.status} />}
          {selected && <RecordFacts record={record} />}
          <RecordDetails value={record.advanced} />
        </div>
        {record.metric && <div className="market-price"><span>{record.metric.label}</span><strong>{record.metric.value}</strong></div>}
        <RecordButtons record={record} actions={actions} onAction={onAction} />
      </article>)}
    </div> : <div className="workspace-empty"><h3>{filter === 'My work' ? 'No work linked to this wallet' : 'No listings match this view'}</h3>
      <p>{filter === 'My work' ? 'Connect the wallet you use for orders and services.' : onlyOpen ? 'Include closed listings to see past work and services.' : 'Try another marketplace tab or clear your search.'}</p>
      {onlyOpen && filter !== 'My work' && <button className="workspace-button subtle" type="button" onClick={() => setOnlyOpen(false)}>Include closed listings</button>}
    </div>}
  </div>
}
