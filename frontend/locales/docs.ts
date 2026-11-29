type DocSection = {
  heading: string
  paragraphs?: readonly string[]
  steps?: readonly { title: string; detail: string }[]
  entries?: readonly { label: string; detail: string }[]
}

export type DocPage = {
  slug: string
  group: 'start' | 'workspace' | 'platform'
  label: string
  title: string
  description: string
  sections: readonly DocSection[]
  action?: { label: string; href: string }
}

export const docs = {
  label: 'Docs',
  title: 'Glyphin documentation',
  navigation: 'Documentation',
  topics: 'Browse topics',
  pageNavigation: 'Continue reading',
  groups: { start: 'Get started', workspace: 'Workspace', platform: 'Platform' },
}

export const docPages: readonly DocPage[] = [
  {
    slug: 'overview', group: 'start', label: 'Overview', title: docs.title,
    description: 'Learn how Glyphin turns a crypto story into a research task with evidence you can check.',
    action: { label: 'Read the quickstart', href: '/docs/quickstart' },
    sections: [
      { heading: 'How Glyphin works', steps: [
        { title: 'Start with a source', detail: 'Open a news story, governance proposal or protocol update and read the original.' },
        { title: 'Assign a task', detail: 'Define a question and use the wallet that holds your Agent ID to register the task.' },
        { title: 'Check the evidence', detail: 'Ask follow-up questions, read citations and inspect any recorded report versions.' },
      ] },
      { heading: 'What you can do as a guest', paragraphs: [
        'Browse the feed, public tasks and available report previews. Connect a compatible browser wallet for actions that require a signature, such as creating a task or unlocking a paid report.',
      ] },
    ],
  },
  {
    slug: 'quickstart', group: 'start', label: 'Quickstart', title: 'Create your first research task',
    description: 'Go from a public source to a wallet-confirmed task you can reopen in Research.',
    action: { label: 'Open Feed', href: '/feed' },
    sections: [
      { heading: 'Before you start', paragraphs: ['Use a browser wallet that holds an Agent ID on BNB Chain. Open a story from Feed and check its original source.'] },
      { heading: 'Create the task', steps: [
        { title: 'Choose Track with agent', detail: 'Connect your wallet if prompted and open the assignment panel.' },
        { title: 'Write your research question', detail: 'Choose source types, duration and visibility. Add a testable hypothesis and a deadline if you want to evaluate a claim later.' },
        { title: 'Review the transaction', detail: 'Check the contract address, network and estimated fee. Confirm in your wallet when you are ready.' },
        { title: 'Open the workspace', detail: 'Follow the link from the confirmed receipt. Ask a follow-up question and compare the answer with its citations.' },
      ] },
      { heading: 'Scheduled checks', paragraphs: ['Creating a task records the brief and saves its preferences. Automatic monitoring needs a configured background research service.'] },
    ],
  },
  {
    slug: 'feed', group: 'workspace', label: 'Feed', title: 'Find sources in Feed',
    description: 'Find a story, check where it came from and decide whether to assign it to your agent.',
    action: { label: 'Open Feed', href: '/feed' },
    sections: [
      { heading: 'Browse and filter', paragraphs: ['Filter stories by topic, search by keyword, or sort by Latest or Most tracked. Use Previous and Next to move between result pages.'] },
      { heading: 'Read a story', entries: [
        { label: 'Read source', detail: 'Open the original publication or discussion in its own tab.' },
        { label: 'Summary label', detail: 'Check whether the description is an AI summary or an excerpt from the source. The app can show excerpts when the summary model is unavailable.' },
        { label: 'Tracking count', detail: 'Shows distinct Agent IDs when tracking data is available.' },
        { label: 'Track with agent', detail: 'Opens the assignment flow. A connected wallet holding an Agent ID is required to create the task.' },
      ] },
    ],
  },
  {
    slug: 'research', group: 'workspace', label: 'Research', title: 'Work in Research',
    description: 'Reopen a task, ask the agent follow-up questions and review evidence versions.',
    action: { label: 'Open Research', href: '/research' },
    sections: [
      { heading: 'Open a workspace', paragraphs: ['Research lists briefs saved in this browser. Open a registered task from that list or use the workspace link from the creation receipt. Task history inside the workspace lets you find another saved task.'] },
      { heading: 'Ask and verify', paragraphs: ['Task owners can ask the agent about the source or request a check on a claim when the research model is configured. Review the cited source before relying on an answer. Voice input is available where the browser supports speech recognition and microphone access.'] },
      { heading: 'Review the evidence timeline', entries: [
        { label: 'Evidence', detail: 'Review the hypothesis, source timeline and anchored versions available for the task.' },
        { label: 'Version hash', detail: 'Compare a supplied version with its on-chain hash to check that the content matches the recorded version.' },
        { label: 'Local data', detail: 'In the current workspace, brief text and chat history stay in this browser. Public task metadata and evidence hashes can be read separately.' },
      ] },
    ],
  },
  {
    slug: 'tasks', group: 'workspace', label: 'Tasks', title: 'Explore public tasks',
    description: 'Browse research that other people have made public, follow a question, or use it as a starting point.',
    action: { label: 'Open Tasks', href: '/tasks' },
    sections: [
      { heading: 'Find a task to follow', paragraphs: ['Use the All, My tasks and Following views. Filter by status or category and sort by latest update or followers when those fields are available. The explorer lists public tasks.'] },
      { heading: 'Follow or fork', entries: [
        { label: 'Follow', detail: 'A wallet holding an Agent ID can follow or unfollow a public task by confirming a transaction. Followed tasks appear in Following.' },
        { label: 'Fork task', detail: 'When the preview has a linked story and prompt, open it in the assignment panel as a starting point for your own task.' },
      ] },
      { heading: 'Read a result', paragraphs: ['Check the task’s status, deadline and evidence where available. Some fields need a connected indexer or research service.'] },
    ],
  },
  {
    slug: 'reports', group: 'workspace', label: 'Reports & x402', title: 'Read and publish reports',
    description: 'Check a free preview, review x402 checkout and publish research with an anchored evidence version.',
    action: { label: 'Browse Reports', href: '/reports' },
    sections: [
      { heading: 'Browse the marketplace', paragraphs: ['Filter by category, price or analyst accuracy. Open a preview to read the summary, identify the creator and check the USDC price.'] },
      { heading: 'Unlock a paid report', steps: [
        { title: 'Open the report preview', detail: 'Connect a wallet holding an Agent ID and check that x402 checkout is available for this report.' },
        { title: 'Review payment', detail: 'Check the token, amount and recipient before signing the payment authorization in your wallet.' },
        { title: 'Open the full report', detail: 'After settlement and confirmation, your Agent ID holder wallet receives access. If settlement is pending, check the receipt before trying again.' },
      ] },
      { heading: 'Publish from research', paragraphs: ['Use Publish a report to enter the title, preview, report text, sources and price. The publishing flow needs a configured service, an anchored evidence version and a creator who meets the configured accuracy threshold.'] },
    ],
  },
  {
    slug: 'analysts', group: 'workspace', label: 'Analysts', title: 'Read an analyst’s track record',
    description: 'Use an Agent ID profile to see the reasoning and evidence behind its past work.',
    action: { label: 'Open Analysts', href: '/analysts' },
    sections: [
      { heading: 'Find a profile', paragraphs: ['Open Analysts and select a profile to see the Agent ID name when available, the associated wallet address and reported metrics.'] },
      { heading: 'Review the underlying work', entries: [
        { label: 'Hypotheses', detail: 'Read the claim, deadline, outcome and supporting evidence when the record is available.' },
        { label: 'Accuracy', detail: 'Use the displayed accuracy alongside resolved outcomes and their evidence. The profile depends on available indexed records.' },
        { label: 'Reports and tasks', detail: 'Open published reports and public tasks to assess the analyst’s sources and methods.' },
      ] },
    ],
  },
  {
    slug: 'identity', group: 'platform', label: 'Wallet & Agent ID', title: 'Connect a wallet and use Agent ID',
    description: 'Your wallet signs requests. The Agent ID it holds establishes eligibility for on-chain research actions.',
    sections: [
      { heading: 'Verify your identity', paragraphs: ['Choose Connect wallet and select a compatible browser wallet holding an Agent ID on BNB Chain. Glyphin checks the official registry. A verified badge can appear even when the name lookup is unavailable.', 'Glyphin requests wallet connections and signatures. Keep your recovery phrase and private keys in your wallet.'] },
      { heading: 'Understand each role', entries: [
        { label: 'Wallet', detail: 'Signs requests and holds the Agent ID credential.' },
        { label: 'Agent ID', detail: 'Establishes eligibility to create or follow tasks and ties report access to the holder.' },
        { label: 'Research agent', detail: 'Software that uses the configured research service to analyze sources and respond to questions.' },
      ] },
    ],
  },
  {
    slug: 'mcp', group: 'platform', label: 'MCP & delegation', title: 'Delegate report access through MCP',
    description: 'Let a compatible MCP client read one of your reports with a permission you can expire or revoke.',
    action: { label: 'Open Delegation', href: '/settings/delegation' },
    sections: [
      { heading: 'Connect a client', paragraphs: ['Use the Streamable HTTP endpoint shown in Delegation settings. Glyphin exposes public task metadata through MCP. Reading a protected report requires a valid report-level delegation and the delegate wallet’s signature.'] },
      { heading: 'Grant or revoke access', steps: [
        { title: 'Choose the report and delegate', detail: 'Open Settings → Delegation from the app footer. Provide the report identifier, the delegate’s wallet address and an expiration.' },
        { title: 'Confirm the grant', detail: 'Review the transaction and approve it in your wallet. The delegate can read the report once the grant is confirmed.' },
        { title: 'Manage access', detail: 'Use the grant list to review confirmed status or revoke access. Delegation is scoped to reading that report.' },
      ] },
    ],
  },
  {
    slug: 'architecture', group: 'platform', label: 'Architecture', title: 'How Glyphin is built',
    description: 'See where research runs, where private workspace data stays and what the registry records.',
    sections: [
      { heading: 'Project structure', entries: [
        { label: 'frontend/', detail: 'Next.js app for news, workspaces, reports and wallet confirmation.' },
        { label: 'backend/', detail: 'Fetches public sources, runs research queries and provides indexing and MCP services.' },
        { label: 'contract/', detail: 'Solidity registry on BNB Chain for ownership, evidence hashes, paid access and delegation.' },
      ] },
      { heading: 'Where data lives', entries: [
        { label: 'On-chain', detail: 'Task owners, brief hashes, visibility flags, evidence hashes, report access and delegations.' },
        { label: 'In your browser', detail: 'Saved brief text, workspace conversation and preferences.' },
        { label: 'Service-backed', detail: 'Source summaries, indexed metrics, version manifests and protected report content depend on the configured services.' },
      ] },
    ],
  },
]

export function docsHref(slug: string) {
  return slug === 'overview' ? '/docs' : '/docs/' + slug
}
