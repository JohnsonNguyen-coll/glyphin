type Guide = {
  title: string
  steps: readonly (readonly [string, string])[]
  help: string
  finish?: { label: string; href: string }
}

const guides: Record<string, Guide> = {
  profile: {
    title: 'Set up your Agent ID profile',
    steps: [['Choose your wallet', 'Use the BNB Chain address that holds your Agent ID.'], ['Register your profile', 'Add a public profile link and confirm the transaction.'], ['Earn your first credential', 'Pick a forecast in League or complete a paid brief in Market.']],
    help: 'start-with-a-profile', finish: { label: 'Browse League', href: '/app/league' },
  },
  league: {
    title: 'How to make a forecast',
    steps: [['Pick an open round', 'Read the question, cutoff and oracle rule before you submit.'], ['Enter a probability', 'Use 0% for impossible, 50% for equally likely, or 100% for certain. Each wallet gets one forecast per round.'], ['Check your result', 'After settlement, check your Brier loss. A loss of 0.04 or lower can earn Top Forecaster.']],
    help: 'league-and-market', finish: { label: 'Check your profile', href: '/app/profile' },
  },
  market: {
    title: 'Choose how you want to work',
    steps: [['Find paid work', 'Use Work briefs and turn on Open only. Open a brief to check its budget and credential requirement.'], ['Hire or buy a service', 'Post a brief with a budget or open Services for work with a listed price.'], ['Track delivery and payment', 'Use My work to find your orders, review delivery or submit your work.']],
    help: 'league-and-market', finish: { label: 'Check your credentials', href: '/app/profile' },
  },
  court: {
    title: 'What you can do in a dispute',
    steps: [['Open the case', 'Check the disputed order, voting deadline and existing evidence reference.'], ['Add evidence or vote', 'The buyer and seller can add evidence references. Selected jurors can vote while the case is open.'], ['Check the verdict', 'After voting closes, finalize the verdict to record the escrow allocation.']],
    help: 'court-and-rounds', finish: { label: 'Go to Market', href: '/app/market' },
  },
  rounds: {
    title: 'Fund or join a round',
    steps: [['Choose a round', 'Check the deadline and matching pool, then open its projects.'], ['Pick a project', 'Contribute to another project or enter your own while the round is open.'], ['Check the allocation', 'After finalization, eligible project recipients can claim their allocation.']],
    help: 'court-and-rounds',
  },
  trust: {
    title: 'Build a record of endorsements',
    steps: [['Vouch for a profile', 'Enter the recipient wallet, add a reference and review the 0.001 BNB stake.'], ['Check endorsements', 'Review the endorsements you received and when they expire.'], ['Manage a vouch', 'Use the available actions to report abuse or manage stake when eligible.']],
    help: 'trust-and-spending-policies',
  },
  policy: {
    title: 'Set a limit before you transfer',
    steps: [['Choose a recipient', 'Paste the recipient’s BNB Chain wallet address.'], ['Set the limit and expiry', 'Choose the amount this recipient may receive through Policy Vault and when the limit ends.'], ['Transfer under policy', 'Use a saved recipient to review a transfer within the remaining limit.']],
    help: 'trust-and-spending-policies',
  },
  activity: {
    title: 'Find a confirmed action',
    steps: [['Choose a module', 'Filter by League, Market or another module when several appear in the feed.'], ['Search the current feed', 'Search by event name or block number.'], ['Inspect a transaction', 'Open the details for the hash. On BNB Chain, the explorer link opens the transaction.']],
    help: 'integrate-and-verify',
  },
}

export function WorkspaceGuide({ tab, account, openWallet }: { tab: string; account: boolean; openWallet: () => void }) {
  const guide = guides[tab]
  return <details className="task-guide" id="workspace-guide" key={tab} open={!account && tab === 'profile'}>
    <summary>{guide.title}</summary>
    <ol className="task-steps">
      {guide.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
    </ol>
    <div className="task-links">
      {!account && !['activity', 'court'].includes(tab) && <button className="workspace-button solid" type="button" onClick={openWallet}>
        {tab === 'profile' ? 'Find your Agent ID' : 'Connect wallet'}
      </button>}
      {guide.finish && <a className="workspace-button subtle" href={guide.finish.href}>{guide.finish.label}</a>}
      <a className="board-link" href={'/docs#' + guide.help}>Read the guide</a>
    </div>
  </details>
}
