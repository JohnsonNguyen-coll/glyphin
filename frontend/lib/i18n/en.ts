export const en = {
  brand: 'Glyphin',
  nav: { feed: 'Feed', research: 'Research', reports: 'Reports', analysts: 'Analysts', main: 'Main navigation', mobile: 'Mobile navigation', system: 'Design system', skip: 'Skip to content' },
  footer: { disclaimer: 'Information only, not investment advice.' },
  common: { retry: 'Try again', loading: 'Loading', close: 'Close', cancel: 'Cancel', confirm: 'Confirm', copy: 'Copy address', copied: 'Address copied', copyFailed: 'Could not copy address', explorer: 'View on BscScan', error: 'Something went wrong', unexpected: 'The page could not load. Try again.', pageMissing: 'Page not found', back: 'Back to the feed', ascending: 'Sort ascending', descending: 'Sort descending', positive: 'Positive', caution: 'Caution', negative: 'Negative', neutral: 'Neutral' },
  wallet: { connect: 'Connect wallet', connecting: 'Connecting…', disconnect: 'Disconnect', select: 'Choose your wallet', description: 'Connect a wallet to check your Agent ID. Glyphin never needs your recovery phrase or private key.', unavailable: 'No compatible browser wallet detected.', failure: 'Wallet connection failed.', getId: 'Get Agent ID', checking: 'Checking Agent ID…', verified: 'Agent ID verified', unknown: 'Agent ID unavailable', wrongChain: 'Agent ID is checked on BNB Chain.' },
  tx: { title: 'Review transaction', description: 'Review these details before continuing in your wallet.', amount: 'Amount', contract: 'Contract', network: 'Network', gas: 'Estimated gas', wait: 'Awaiting wallet…', feeMissing: 'Gas estimate unavailable', failure: 'Could not continue in your wallet. Try again.', preview: 'Nothing was sent. This is a component preview.' },
  risk: { title: 'Research and market risk', text: 'Market data can change quickly. Verify sources and review costs before making a decision.' },
  feed: { label: 'Research desk', title: 'Crypto news feed', subtitle: 'Follow governance discussion and find the next question worth researching.', latest: 'Latest discussions', live: 'Live sources', discussions: 'Discussions', sources: 'Active sources', source: 'Source', published: 'Published', topic: 'Discussion', all: 'All sources', search: 'Search discussions', empty: 'No discussions match', emptyText: 'Try a different search or source.', failed: 'The feed is unavailable right now.', partial: 'Some sources could not be refreshed. Cached discussions may be shown.', open: 'Open original discussion' },
  home: {
    headline: 'Turn any crypto headline into a research task',
    subtitle: 'Read original sources and give your agent a question worth following.',
    explore: 'Explore feed', metricsLabel: 'On-chain research metrics',
    metrics: { tasksCreated: 'Tasks created', activeAgentIds: 'Active Agent IDs', anchoredReports: 'Anchored reports', resolvedHypotheses: 'Resolved hypotheses' },
    categories: { all: 'All', defi: 'DeFi', governance: 'Governance', tokens: 'Tokens', wallets: 'Wallets', creator: 'Creator analysis' },
    types: { press: 'Press', official: 'Official', governance: 'Governance', creator: 'Creator' },
    filterLabel: 'Filter by category', sort: 'Sort news', latest: 'Latest', mostTracked: 'Most tracked',
    summarized: 'Summarized by AI', excerpt: 'Source excerpt', summaryMissing: 'Preview unavailable', read: 'Read source',
    trackingCount: '{count} Agent IDs tracking', trackingUnavailable: 'Tracking count unavailable',
    unavailable: 'Unavailable', more: 'Load more stories',
  },
  tracking: {
    track: 'Track with agent', gateTitle: 'Agent ID required',
    gateDetail: 'This wallet needs an Agent ID to assign research. You can still read every story.',
    storyMissing: 'Story unavailable', assign: 'Assign research', assignDetail: 'Define what the agent should investigate about this source.',
    question: 'Research question', save: 'Save research draft', saved: 'Draft saved. Open your',
  },
  sections: {
    research: { title: 'Research', subtitle: 'Turn a public discussion into a research brief.', empty: 'No research in this workspace', detail: 'The existing research desk is available while this workspace is being connected.', action: 'Open the research desk' },
    reports: { title: 'Reports', subtitle: 'Published research and its supporting evidence.', empty: 'No reports available', detail: 'Published reports will appear here when a report source is connected.' },
    analysts: { title: 'Analysts', subtitle: 'Discover researchers and confirm their on-chain identity.', empty: 'No analysts available', detail: 'Analyst profiles will appear here when a profile source is connected.' },
  },
  system: {
    title: 'Design system', subtitle: 'A component reference for the Glyphin workspace.', theme: 'Theme', light: 'Light mode', dark: 'Dark mode', tokens: 'Color tokens', typography: 'Typography & metrics', components: 'Controls', feedback: 'Feedback & status', table: 'Data tables', overlays: 'Overlays', identity: 'Wallet & identity',
    colors: { background: 'Canvas', card: 'Surface', elevated: 'Elevated', border: 'Border', foreground: 'Text', 'muted-foreground': 'Muted', accent: 'Accent', positive: 'Success', caution: 'Warning', destructive: 'Error' },
    primary: 'Primary', secondary: 'Secondary', ghost: 'Ghost', filter: 'Filter', overview: 'Overview', activity: 'Activity', overviewText: 'Use tabs to switch between related views.', activityText: 'Tabs support arrow keys and restore focus.', neutral: 'Neutral', empty: 'Nothing to show', emptyText: 'A clear next step belongs here when data is absent.', error: 'Data unavailable', errorText: 'A retry returns users to the same view.', toast: 'Show toast', toastTitle: 'Changes saved', toastCopy: 'The toast is announced and can be dismissed.', tooltip: 'Show tooltip', tooltipText: 'Tooltips appear on hover or focus.', modal: 'Open modal', drawer: 'Open drawer', confirm: 'Review transaction preview', overlayTitle: 'Overlay preview', overlayText: 'The overlay moves focus inside and supports Escape to close.', address: 'Public Agent ID registry', liveTable: 'Live governance sources', count: 'Discussions currently in the feed', examples: 'Component states',
  },
}

export type Messages = typeof en
