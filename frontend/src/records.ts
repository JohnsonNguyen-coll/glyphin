import { formatEther, type Address } from 'viem'
import { COMPLETED_WORK, TOP_FORECASTER, type Glyphin } from '../../backend/sdk/index.js'

export type RecordView = { title: string; detail: string; link?: string; url?: string }
const stamp = (seconds: bigint) => new Date(Number(seconds) * 1000).toLocaleString()
const copy = <T,>(value: unknown) => value as T

type EventRow = { event: string; hash: string; block: string; module: string; args?: Record<string, string> }
async function activity(api: Glyphin, module?: string, limit = 30, signal?: AbortSignal) {
  if (!api.config.indexer) return null
  const url = new URL('/events', api.config.indexer)
  url.searchParams.set('limit', String(limit))
  if (module) url.searchParams.set('module', module)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Indexer unavailable')
  return copy<{ events: EventRow[] }>(await response.json()).events
}

export async function loadRecords(api: Glyphin, tab: string, account: Address | undefined, selectedId: string, signal: AbortSignal): Promise<RecordView[]> {
  const read = api.read
  const ids = (count: bigint) => {
    if (selectedId) return /^\d{1,18}$/.test(selectedId) && BigInt(selectedId) > 0n && BigInt(selectedId) <= count ? [BigInt(selectedId)] : []
    return Array.from({ length: Number(count > 20n ? 20n : count) }, (_, index) => count - BigInt(index))
  }
  if (tab === 'profile' && account) {
    const [isAgent, profile, metadata, top, completed, admitted] = await Promise.all([
      api.isAgent(account), api.isProfile(account), read('PassportRegistry', 'metadata', [account]),
      api.hasCredential(account, TOP_FORECASTER, api.config.contracts.League),
      api.hasCredential(account, COMPLETED_WORK, api.config.contracts.Market),
      read('WorkAccess', 'admitted', [account]),
    ])
    return [
      { title: 'Wallet', detail: account },
      { title: 'Agent ID', detail: isAgent ? 'Verified on-chain' : 'This wallet does not hold Agent ID' },
      { title: 'Glyphin profile', detail: profile ? String(metadata) : 'No active profile' },
      { title: 'Top Forecaster', detail: top ? 'Valid · issued by League' : 'No valid League credential' },
      { title: 'Completed Work', detail: completed ? 'Valid · issued by Market' : 'No valid Market credential' },
      { title: 'Partner workspace', detail: admitted ? 'Admission recorded' : completed ? 'Eligible to enter' : 'Requires valid Completed Work credential' },
    ]
  }
  if (tab === 'league') {
    const recordIds = ids(copy<bigint>(await read('League', 'count')))
    const records = await Promise.all(recordIds.map(async id => {
      const [question, closes, settles, delay, feed, threshold, resolved, outcome] = copy<[string, bigint, bigint, bigint, Address, bigint, boolean, boolean]>(await read('League', 'rounds', [id]))
      const submitted = account && await read('League', 'submitted', [id, account])
      const score = submitted && resolved ? Number(await read('League', 'loss', [id, account])) / 1e8 : null
      return {
        title: question,
        detail: `Closes ${stamp(closes)} · settles ${stamp(settles)} · feed ${feed} · threshold ${threshold} (feed units) · window ${delay}s${resolved ? ` · outcome ${outcome ? 'Yes' : 'No'}` : ''}${score !== null ? ` · your Brier loss ${score}` : ''}`,
        link: `Round ${id}`, url: `/app/league/${id}`,
      }
    }))
    if (selectedId && records.length > 0) {
      const [roundId] = recordIds
      const scoreRows = (await activity(api, 'League', 500, signal))?.filter(e => e.event === 'ForecastSubmitted' && e.args?.id === String(roundId)) ?? []
      const unique = [...new Set(scoreRows.map(e => e.args?.holder).filter((holder): holder is Address => Boolean(holder)))]
      const [,,,,,, resolved] = copy<[string, bigint, bigint, bigint, Address, bigint, boolean]>(await read('League', 'rounds', [roundId]))
      if (resolved && unique.length) {
        const latest = await Promise.all(unique.map(async holder => ({ holder, score: Number(await read('League', 'loss', [roundId, holder])) / 1e8 })))
        latest.sort((a, b) => a.score - b.score || a.holder.localeCompare(b.holder))
        records.push(...latest.map(({ holder, score }, index) => ({
          title: `Leaderboard · rank ${latest.findIndex(entry => entry.score === score) + 1}`,
          detail: `${holder} · Brier loss ${score} · ${index + 1} of ${latest.length} indexed entries`,
          link: `Round ${roundId}`, url: `/app/league/${roundId}`,
        })))
      }
    }
    return records
  }
  if (tab === 'market' || tab === 'court') {
    const count = copy<bigint>(await read('Market', 'listingCount'))
    const records = await Promise.all(ids(count).map(async id => {
      if (tab === 'court') {
        const [buyer, seller, closes, buyerVotes, sellerVotes, final, share, proof] = copy<[Address, Address, bigint, number, number, boolean, number, string]>(await read('Court', 'cases', [id]))
        if (!closes) return null
        return { title: `Dispute ${id}`, detail: `Buyer ${buyer} · seller ${seller} · ${final ? `finalized with ${share / 100}% to seller` : `voting closes ${stamp(closes)}`} · votes ${buyerVotes}–${sellerVotes} · hash ${proof}`, link: 'Open dispute', url: `/app/court/${id}` }
      }
      const [buyer, brief, price, gated, active] = copy<[Address, string, bigint, boolean, boolean]>(await read('Market', 'listings', [id]))
      const [, seller,, deadline, state] = copy<[Address, Address, bigint, bigint, number]>(await read('Market', 'orders', [id]))
      return { title: brief, detail: `${formatEther(price)} BNB · ${active ? 'Open' : ['Cancelled', 'Accepted', 'Delivered', 'Disputed', 'Paid', 'Refunded', 'Split'][state]} · ${gated ? 'League credential required' : 'Open to registered profiles'} · client ${buyer}${deadline ? ` · seller ${seller} · deadline ${stamp(deadline)}` : ''}`, link: `Brief ${id}`, url: `/app/market/${id}` }
    }))
    const visible = records.filter(record => record !== null)
    if (tab === 'market' && !selectedId) {
      const offerCount = copy<bigint>(await read('Market', 'offerCount'))
      const offers = await Promise.all(ids(offerCount).map(async id => {
        const [seller, brief, price, perCall, active] = copy<[Address, string, bigint, boolean, boolean]>(await read('Market', 'offers', [id]))
        return { title: `Service #${id} · ${brief}`, detail: `${formatEther(price)} BNB · ${active ? 'Available' : 'Closed'} · ${perCall ? 'Single invocation per order' : 'Fixed scope'} · seller ${seller}`, link: '', url: '' }
      }))
      visible.unshift(...offers)
    }
    if (tab === 'market' && account) {
      const available = copy<bigint>(await read('Market', 'withdrawable', [account]))
      return [{ title: 'Your escrow credit', detail: `${formatEther(available)} BNB available to withdraw` }, ...visible]
    }
    return visible
  }
  if (tab === 'rounds') {
    const count = copy<bigint>(await read('Rounds', 'count'))
    return (await Promise.all(ids(count).map(async id => {
      const [sponsor, closes, matching, projects, total, finalized] = copy<[Address, bigint, bigint, number, bigint, boolean]>(await read('Rounds', 'rounds', [id]))
      const rows: RecordView[] = [{ title: `Funding round ${id}`, detail: `${formatEther(matching)} BNB match · ${finalized ? 'Finalized' : `Closes ${stamp(closes)}`} · ${projects} projects · sponsor ${sponsor}`, link: 'View projects', url: `/app/rounds/${id}` }]
      if (selectedId) rows.push(...await Promise.all(Array.from({ length: projects }, async (_, index) => {
        const [, brief, direct,, weight, claimed] = copy<[Address, string, bigint, bigint, bigint, boolean]>(await read('Rounds', 'projects', [id, index + 1]))
        const match = total ? matching * weight / total : 0n
        return { title: `Project ${index + 1} · ${brief}`, detail: `${formatEther(direct)} BNB direct${finalized ? ` · ${formatEther(match)} BNB match · ${claimed ? 'claimed' : 'unclaimed'}` : ''}` }
      })))
      return rows
    }))).flat()
  }
  if (tab === 'trust' && account) {
    const [score, endorsers, credit] = await Promise.all([api.trustScore(account),
      read('TrustGraph', 'endorsers', [account]) as Promise<Address[]>,
      read('TrustGraph', 'credit', [account]) as Promise<bigint>])
    const vouches = await Promise.all(endorsers.map(async endorser => {
      const [created, pending, proof] = copy<[bigint, bigint, string]>(await read('TrustGraph', 'vouches', [endorser, account]))
      return { title: endorser, detail: `Stake 0.001 BNB · created ${stamp(created)} · proof ${proof}${pending > BigInt(Math.floor(Date.now() / 1000)) ? ` · review ends ${stamp(pending)}` : ''}` }
    }))
    return [{ title: 'Your trust score', detail: `${score} points · 0–100 per eligible endorser, decaying over 30 days · ${formatEther(credit)} BNB withdrawable` }, ...vouches]
  }
  if (tab === 'activity') {
    const indexed = await activity(api, undefined, 30, signal)
    if (!indexed) return [{ title: 'Indexer not configured', detail: 'Configure its HTTP endpoint to show confirmed activity.' }]
    return indexed.map(row => ({ title: row.event, detail: `${row.module} · block ${row.block} · ${row.hash}`, link: api.config.local ? undefined : 'View on BscScan', url: api.config.local ? undefined : `https://bscscan.com/tx/${row.hash}` }))
  }
  return []
}
