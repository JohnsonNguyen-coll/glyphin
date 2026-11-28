import { formatEther, isAddress, zeroHash, type Address } from 'viem'
import { COMPLETED_WORK, TOP_FORECASTER, type Glyphin } from '../../backend/sdk/index.js'

export type RecordAction = { method: string; values?: Record<number, string> }
export type RecordView = {
  title: string; detail: string; status?: string; group?: string; url?: string; link?: string
  advanced?: string; actions?: RecordAction[]
  kind?: 'identity' | 'registration' | 'access' | 'forecast' | 'brief' | 'service' | 'balance' | 'case' | 'fund' | 'project' | 'score' | 'limit' | 'event'
  owned?: boolean
  metric?: { value: string; label: string }
  facts?: { label: string; value: string }[]
  votes?: { buyer: number; seller: number }
}

const stamp = (seconds: bigint) => new Date(Number(seconds) * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const copy = <T,>(value: unknown) => value as T
export const shortAddress = (address: string) => address.length === 42 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address
const same = (left?: string, right?: string) => !!left && !!right && left.toLowerCase() === right.toLowerCase()
const targets = (id: bigint, methods: string[]): RecordAction[] => methods.map(method => ({ method, values: { 0: String(id) } }))

export type EventRow = { event: string; hash: string; block: string; module: string; args?: Record<string, string> }
async function activity(api: Glyphin, signal: AbortSignal, module?: string, limit = 30) {
  if (!api.config.indexer) return null
  const url = new URL('/events', api.config.indexer)
  url.searchParams.set('limit', String(limit))
  if (module) url.searchParams.set('module', module)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Activity is temporarily unavailable.')
  return copy<{ events: EventRow[] }>(await response.json()).events
}

const activityNames: Record<string, string> = {
  Registered: 'Profile created', RoundOpened: 'Forecast opened', ForecastSubmitted: 'Forecast submitted',
  RoundResolved: 'Forecast resolved', ListingChanged: 'Work brief updated', OfferChanged: 'Service updated',
  OfferPurchased: 'Service purchased', OrderChanged: 'Order updated', CaseOpened: 'Dispute opened',
  JurySelected: 'Juror selected', Verdict: 'Verdict finalized', FundingOpened: 'Funding round opened',
  ProjectEntered: 'Project entered', Contributed: 'Contribution made', FundingFinalized: 'Funding finalized',
  AllocationClaimed: 'Funding claimed', PolicyUpdated: 'Recipient limit updated', PolicyTransfer: 'Transfer completed',
}

export async function loadRecords(api: Glyphin, tab: string, account: Address | undefined, selectedId: string, signal: AbortSignal, page = 1): Promise<{ rows: RecordView[]; more?: boolean }> {
  const read = api.read
  const now = ['league', 'market', 'court', 'rounds', 'trust', 'policy'].includes(tab)
    ? (await api.client.getBlock()).timestamp : 0n
  const offset = BigInt(page - 1) * 20n
  const ids = (count: bigint) => {
    if (selectedId) return /^[1-9]\d{0,17}$/.test(selectedId) && BigInt(selectedId) <= count ? [BigInt(selectedId)] : []
    const remaining = count > offset ? count - offset : 0n
    return Array.from({ length: Number(remaining > 20n ? 20n : remaining) }, (_, index) => remaining - BigInt(index))
  }
  const hasMore = (count: bigint) => !selectedId && count > offset + 20n
  const recent = (module: string) => activity(api, signal, module, 500).catch(() => null)

  if (tab === 'profile' && account) {
    const [agent, profile, metadata, top, completed, admitted] = await Promise.all([
      api.isAgent(account), api.isProfile(account), read('PassportRegistry', 'metadata', [account]),
      api.hasCredential(account, TOP_FORECASTER, api.config.contracts.League),
      api.hasCredential(account, COMPLETED_WORK, api.config.contracts.Market),
      read('WorkAccess', 'admitted', [account]),
    ])
    return { rows: [
      { kind: 'identity', title: 'Agent ID', detail: agent ? 'Verified on BNB Chain.' : 'Connect the wallet that holds your Agent ID.', status: agent ? 'Verified' : 'Missing' },
      { kind: 'registration', title: 'Glyphin profile', detail: profile ? String(metadata) : 'Create a profile to use Glyphin apps.', status: profile ? 'Active' : 'Setup needed',
        actions: agent || profile ? [{ method: profile ? 'update' : 'register' }] : [] },
      { group: 'Credentials', title: 'Top Forecaster', detail: top ? 'Issued by League.' : 'Qualify in a League forecast.', status: top ? 'Earned' : undefined, link: 'Explore League', url: '/app/league' },
      { group: 'Credentials', title: 'Completed Work', detail: completed ? 'Issued by Market.' : 'Earn this credential on a paid order.', status: completed ? 'Earned' : undefined, link: 'Explore Market', url: '/app/market' },
      { kind: 'access', title: 'Partner workspace', detail: admitted ? 'Your admission is recorded.' : completed ? 'You qualify with Completed Work.' : 'Requires Completed Work.', actions: completed && !admitted ? [{ method: 'enter' }] : [] },
    ] }
  }

  if (tab === 'league') {
    const count = copy<bigint>(await read('League', 'count'))
    const roundIds = ids(count)
    const rows: RecordView[] = await Promise.all(roundIds.map(async id => {
      const [question, closes, settles, delay, feed, threshold, resolved, outcome] = copy<[string, bigint, bigint, bigint, Address, bigint, boolean, boolean]>(await read('League', 'rounds', [id]))
      const submitted = !!account && !!await read('League', 'submitted', [id, account])
      const score = submitted && resolved ? Number(await read('League', 'loss', [id, account])) / 1e8 : null
      const methods: string[] = []
      if (!submitted && now < closes && !resolved) methods.push('forecast')
      if (!resolved && now >= settles) methods.push('resolve')
      if (score !== null && score <= .04) methods.push('claim')
      return {
        kind: 'forecast', title: question, status: resolved ? 'Resolved' : now < closes ? submitted ? 'Forecast submitted' : 'Open' : 'Awaiting result',
        detail: resolved ? score !== null ? `Your Brier loss: ${score}` : 'Forecast complete' : `Closes ${stamp(closes)} · Settles ${stamp(settles)}`,
        metric: resolved ? { value: outcome ? 'Yes' : 'No', label: 'Outcome' } : undefined,
        advanced: `Oracle ${feed} · Threshold ${threshold} in feed units · Window ${delay}s`,
        facts: [
          { label: 'Forecast cutoff', value: stamp(closes) },
          { label: 'Settlement from', value: stamp(settles) },
          { label: 'Yes when oracle value reaches', value: `${threshold} feed units` },
          { label: 'Oracle observation window', value: `${delay} seconds from settlement` },
          { label: 'Oracle contract', value: feed },
        ],
        url: selectedId ? undefined : `/app/league/${id}`, link: 'View round', actions: targets(id, methods),
      }
    }))
    if (selectedId && rows[0]?.status === 'Resolved') {
      const [id] = roundIds
      const events = await recent('League')
      const holders = new Set(events?.filter(event => event.event === 'ForecastSubmitted' && event.args?.id === String(id))
        .map(event => event.args?.holder).filter((holder): holder is Address => !!holder && isAddress(holder)))
      const scores = (await Promise.allSettled([...holders].map(async holder => {
        if (!await read('League', 'submitted', [id, holder])) return null
        return { holder, loss: Number(await read('League', 'loss', [id, holder])) / 1e8 }
      }))).flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : [])
      scores.sort((a, b) => a.loss - b.loss || a.holder.localeCompare(b.holder))
      rows.push(...scores.map(({ holder, loss }) => ({
        group: 'Leaderboard', title: `Rank ${scores.findIndex(score => score.loss === loss) + 1} · ${shortAddress(holder)}`, detail: `Brier loss ${loss}`, advanced: holder,
      })))
    }
    if (!selectedId) rows.sort((a, b) => Number(b.status === 'Open') - Number(a.status === 'Open'))
    return { rows, more: hasMore(count) }
  }

  if (tab === 'market' || tab === 'court') {
    const count = copy<bigint>(await read('Market', 'listingCount'))
    const profile = tab === 'market' && account ? await api.isProfile(account) : false
    const records = await Promise.all(ids(count).map(async id => {
      const [buyer, brief, price, gated, active] = copy<[Address, string, bigint, boolean, boolean]>(await read('Market', 'listings', [id]))
      if (tab === 'court') {
        const [, seller, closes, buyerVotes, sellerVotes, final, share, proof] = copy<[Address, Address, bigint, number, number, boolean, number, string]>(await read('Court', 'cases', [id]))
        if (!closes) return null
        const methods: string[] = []
        if (!final && now < closes) {
          if (same(account, buyer) || same(account, seller)) methods.push('evidence')
          if (account && await read('Court', 'selected', [id, account]) && !await read('Court', 'voted', [id, account])) methods.push('vote')
        }
        if (!final && now >= closes) methods.push('finalize')
        return { kind: 'case' as const, title: brief || 'Work dispute', status: final ? 'Finalized' : now < closes ? 'Voting open' : 'Ready for verdict',
          votes: { buyer: buyerVotes, seller: sellerVotes },
          facts: [{ label: 'Evidence hash', value: proof }, { label: 'Voting cutoff', value: stamp(closes) }],
          detail: final ? '' : `Voting closes ${stamp(closes)}`,
          metric: final ? { value: `${share / 100}%`, label: 'Awarded to seller' } : undefined,
          advanced: `Buyer ${buyer} · Seller ${seller} · Evidence ${proof}`,
          link: selectedId ? 'View Market order' : 'View dispute',
          url: selectedId ? `/app/market/${id}` : `/app/court/${id}`, actions: targets(id, methods) }
      }
      const [, seller,, deadline, state, proof] = copy<[Address, Address, bigint, bigint, number, string]>(await read('Market', 'orders', [id]))
      const methods: string[] = []
      const buyerOwns = same(account, buyer)
      const sellerOwns = same(account, seller)
      if (active) {
        if (buyerOwns) methods.push('cancel')
        else if (!account || profile && (!gated || await read('Market', 'eligible', [id, account]))) methods.push('accept')
      } else if (state === 1) {
        if (now >= deadline) methods.push('refund')
        else if (sellerOwns) methods.push('deliver')
      } else if (state === 2) {
        if (buyerOwns || now >= deadline) methods.push('approve')
        if (buyerOwns && now < deadline) methods.push('dispute')
      } else if (state === 4 && sellerOwns) methods.push('claimWork')
      return {
        kind: 'brief' as const, owned: buyerOwns || sellerOwns,
        title: brief, status: active ? 'Open' : ['Cancelled', 'In progress', 'Delivered', 'Disputed', 'Paid', 'Refunded', 'Split'][state],
        metric: { value: `${formatEther(price)} BNB`, label: 'Budget' },
        facts: [
          { label: 'To accept', value: gated ? 'Active profile + Top Forecaster' : 'Active Glyphin profile' },
          { label: 'Payment', value: 'Held in escrow until settlement' },
          ...(deadline ? [{ label: 'Order deadline', value: stamp(deadline) }] : []),
        ],
        detail: active ? gated ? 'Top Forecaster required' : 'Open to registered profiles' : deadline && state <= 2 ? `Due ${stamp(deadline)}` : buyerOwns ? 'Your brief' : 'Escrow order',
        advanced: `Client ${buyer}${deadline ? ` · Seller ${seller}` : ''}${proof !== zeroHash ? ` · Evidence ${proof}` : ''}`,
        link: 'View brief', url: selectedId ? undefined : `/app/market/${id}`, actions: targets(id, methods),
      }
    }))
    const rows: RecordView[] = records.filter(record => record !== null)
    let offerCount = 0n
    if (tab === 'market' && !selectedId) {
      offerCount = copy<bigint>(await read('Market', 'offerCount'))
      const offers: RecordView[] = await Promise.all(ids(offerCount).map(async id => {
        const [seller, brief, price, perCall, active] = copy<[Address, string, bigint, boolean, boolean]>(await read('Market', 'offers', [id]))
        return { kind: 'service', owned: same(account, seller), title: brief, status: active ? 'Available' : 'Closed',
          detail: perCall ? 'One invocation' : 'Fixed scope', metric: { value: `${formatEther(price)} BNB`, label: 'Price' }, advanced: `Seller ${seller}`,
          actions: !active ? [] : same(account, seller) ? targets(id, ['closeOffer']) : !account || profile ? [{ method: 'purchase', values: { 0: String(id), 2: formatEther(price) } }] : [] }
      }))
      rows.unshift(...offers)
    }
    if (tab === 'market' && account && !selectedId) {
      const amount = copy<bigint>(await read('Market', 'withdrawable', [account]))
      if (amount > 0n) rows.unshift({ kind: 'balance', title: 'Escrow credit', detail: '', metric: { value: `${formatEther(amount)} BNB`, label: 'Available' }, actions: [{ method: 'withdraw' }] })
    }
    return { rows, more: hasMore(count > offerCount ? count : offerCount) }
  }

  if (tab === 'rounds') {
    const count = copy<bigint>(await read('Rounds', 'count'))
    const rows = (await Promise.all(ids(count).map(async id => {
      const [sponsor, closes, matching, projects, total, finalized] = copy<[Address, bigint, bigint, number, bigint, boolean]>(await read('Rounds', 'rounds', [id]))
      const methods: string[] = []
      if (now < closes && projects < 32) methods.push('enter')
      if (now >= closes && !finalized) methods.push('finalize')
      if (finalized && same(account, sponsor) && await read('Rounds', 'sponsorRefunds', [id, account])) methods.push('claimRefund')
      const items: RecordView[] = [{ kind: 'fund', title: `Funding round #${id}`, detail: `${projects} projects${!finalized ? ` · Closes ${stamp(closes)}` : ''}`,
        metric: { value: `${formatEther(matching)} BNB`, label: 'Matching pool' },
        status: finalized ? 'Finalized' : now < closes ? 'Open' : 'Ready to finalize', advanced: `Sponsor ${sponsor}`,
        link: 'View projects', url: selectedId ? undefined : `/app/rounds/${id}`, actions: targets(id, methods) }]
      if (selectedId) items.push(...await Promise.all(Array.from({ length: projects }, async (_, index) => {
        const project = index + 1
        const [recipient, brief, direct,, weight, claimed] = copy<[Address, string, bigint, bigint, bigint, boolean]>(await read('Rounds', 'projects', [id, project]))
        const match = total ? matching * weight / total : 0n
        const own = same(account, recipient)
        const method = !own && now < closes ? 'contribute' : own && finalized && !claimed ? 'claim' : undefined
        return { kind: 'project' as const, group: 'Projects', title: brief, detail: finalized ? `${formatEther(match)} BNB matched` : '',
          metric: { value: `${formatEther(direct)} BNB`, label: 'Contributed' },
          status: claimed ? 'Paid' : own ? 'Your project' : undefined, advanced: `Payee ${recipient}`, actions: method ? [{ method, values: { 0: String(id), 1: String(project) } }] : [] }
      })))
      return items
    }))).flat()
    return { rows, more: hasMore(count) }
  }

  if (tab === 'trust' && account) {
    const [score, incoming, credit, events] = await Promise.all([api.trustScore(account),
      read('TrustGraph', 'endorsers', [account]) as Promise<Address[]>,
      read('TrustGraph', 'credit', [account]) as Promise<bigint>, recent('TrustGraph')])
    const pairs = new Map<string, [Address, Address]>()
    const add = (endorser: Address, holder: Address) => pairs.set(`${endorser.toLowerCase()}/${holder.toLowerCase()}`, [endorser, holder])
    for (const endorser of incoming) add(endorser, account)
    for (const event of events ?? []) {
      if (!['Vouched', 'FraudReported'].includes(event.event)) continue
      const { endorser, holder } = event.args ?? {}
      if (endorser && holder && isAddress(endorser) && isAddress(holder) && (same(endorser, account) || event.event === 'FraudReported')) add(endorser, holder)
    }
    const vouches = await Promise.all([...pairs.values()].map(async ([endorser, holder]): Promise<RecordView | null> => {
      const [created, pending, proof, report, slash] = copy<[bigint, bigint, string, string, boolean]>(await read('TrustGraph', 'vouches', [endorser, holder]))
      if (!created) return null
      const received = same(holder, account)
      const expires = created + 30n * 86400n
      if (!received && !same(endorser, account) && report === zeroHash) return null
      const values = { 0: endorser, 1: holder }
      const steps: RecordAction[] = []
      if (received && now < expires && report === zeroHash) steps.push({ method: 'report', values: { 0: endorser } })
      if (report !== zeroHash && now < pending) steps.push({ method: 'decide', values })
      if (slash) steps.push({ method: 'enforceSlash', values })
      else if (now >= expires && now >= pending) steps.push({ method: 'release', values })
      return { group: received ? 'Received' : same(endorser, account) ? 'Given' : 'Reported vouches', title: shortAddress(received ? endorser : holder),
        status: slash ? 'Slash approved' : pending > now ? 'Under review' : now >= expires ? 'Expired' : 'Active',
        detail: `0.001 BNB staked · ${pending > now ? 'Review ends ' + stamp(pending) : 'Expires ' + stamp(expires)}`,
        advanced: `Endorser ${endorser} · Holder ${holder} · Evidence ${proof}`, actions: steps }
    }))
    return { rows: [{ kind: 'score', title: 'Your trust score', detail: `${formatEther(credit)} BNB available`, metric: { value: String(score), label: 'Points' },
      actions: credit ? [{ method: 'withdraw' }] : [] }, ...vouches.filter(row => row !== null)] }
  }

  if (tab === 'policy' && account) {
    const events = await recent('PolicyVault')
    const recipients = new Map<string, Address>()
    for (const event of events ?? []) {
      const { holder, recipient } = event.args ?? {}
      if (event.event === 'PolicyUpdated' && same(holder, account) && recipient && isAddress(recipient)) recipients.set(recipient.toLowerCase(), recipient)
    }
    const rows = await Promise.all([...recipients.values()].map(async (recipient): Promise<RecordView> => {
      const [remaining, expires] = copy<[bigint, bigint]>(await read('PolicyVault', 'policies', [account, recipient]))
      const active = !!remaining && now < expires
      return { kind: 'limit', title: shortAddress(recipient), status: active ? 'Active' : 'Inactive', detail: expires ? `Expires ${stamp(expires)}` : '',
        metric: { value: `${formatEther(remaining)} BNB`, label: 'Remaining' },
        advanced: recipient, actions: [{ method: 'setPolicy', values: { 0: recipient } }, ...(active ? [{ method: 'transferTo', values: { 0: recipient } }] : [])] }
    }))
    return { rows }
  }

  if (tab === 'activity') {
    const indexed = await activity(api, signal)
    if (!indexed) return { rows: [{ title: 'Activity unavailable', detail: 'This deployment does not have an activity feed.' }] }
    return { rows: indexed.map(row => ({ kind: 'event', title: activityNames[row.event] ?? row.event.replace(/([a-z])([A-Z])/g, '$1 $2'),
      detail: row.module, metric: { value: row.block, label: 'Block' }, advanced: row.hash, link: api.config.local ? undefined : 'View transaction',
      url: api.config.local ? undefined : `https://bscscan.com/tx/${row.hash}` })) }
  }
  return { rows: [] }
}
