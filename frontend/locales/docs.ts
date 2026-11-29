type DocSection = {
  heading: string
  paragraphs?: readonly string[]
  steps?: readonly { title: string; detail: string }[]
  entries?: readonly { label: string; detail: string }[]
  code?: string
  note?: string
}

export type DocPage = {
  slug: string
  group: 'start' | 'workspace' | 'platform' | 'reference'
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
  pageOutline: 'On this page',
  searchLabel: 'Search documentation',
  searchPlaceholder: 'Search docs',
  searchResults: 'Search results',
  searchEmpty: 'No matching topics. Try “wallet”, “payment”, or “evidence”.',
  guideIndex: 'Find the right guide',
  groups: { start: 'Get started', workspace: 'Workspace', platform: 'Platform', reference: 'Reference' },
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
      { heading: 'What each record represents', entries: [
        { label: 'Story', detail: 'A public source to examine. Its original page remains the reference for any summary.' },
        { label: 'Research task', detail: 'A question and brief assigned to an Agent ID holder. Its on-chain record identifies the owner and commits to the brief.' },
        { label: 'Evidence version', detail: 'A snapshot of findings that can be checked against a recorded hash.' },
        { label: 'Published report', detail: 'A creator’s research made available for preview or purchase through the marketplace.' },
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
      { heading: 'Example research brief', entries: [
        { label: 'Question', detail: 'Did pool liquidity change after the governance proposal was implemented?' },
        { label: 'Sources', detail: 'Use the forum proposal for context and on-chain data to check the implementation and liquidity observations.' },
        { label: 'Hypothesis', detail: 'Pool liquidity is lower seven days after implementation than on the day before implementation.' },
        { label: 'Review', detail: 'Check the dates, metric definition and source links. Record what else might explain the change.' },
      ], note: 'This is an illustrative brief. Match the time window and metric to the sources available for your own task.' },
      { heading: 'Confirm that it worked', paragraphs: ['Look for the confirmed receipt and a link to the new workspace. If the wallet shows a submitted transaction and the app cannot confirm it yet, check that transaction before signing again.'] },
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
      { heading: 'Inspect a story before assigning it', paragraphs: ['Open the story detail to review the available summary, key entities and related sources. Follow the original link to verify the title, date and claims. A related governance thread and an official announcement may describe different stages of the same proposal.'] },
      { heading: 'When the feed looks incomplete', entries: [
        { label: 'No matching stories', detail: 'Clear the search term or switch the category back to All. Changing filters returns the list to its first page.' },
        { label: 'Cached results', detail: 'If some sources could not be refreshed, check the original page for updates and use Retry if the feed cannot load.' },
        { label: 'Missing metrics', detail: 'Overview totals and tracking counts depend on the chain or indexer. An unavailable count gives you no count for that field.' },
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
      { heading: 'Ask questions that can be audited', paragraphs: ['For a governance proposal, ask the agent what changed since the original announcement and request the specific sources supporting each claim. Follow up on uncertain findings by asking what evidence would settle them.'] },
      { heading: 'Reopen from another browser', paragraphs: ['A confirmed task link identifies the chain record. To see the saved brief and conversation, return to the browser and wallet used to create the task. Private cross-device persistence requires a separate service.'] },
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
      { heading: 'Open a preview before forking', steps: [
        { title: 'Review the public question', detail: 'Open the preview to see the available prompt, scope and evidence.' },
        { title: 'Choose Fork task', detail: 'When available, Glyphin opens the original story with the prompt ready to edit.' },
        { title: 'Create your own task', detail: 'Adjust the question and visibility. A new record is created only after you review and confirm it in your wallet.' },
      ] },
      { heading: 'Where to find private tasks', paragraphs: ['Open Research for briefs saved on this device. My tasks in the public explorer only filters the public records available to the explorer.'] },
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
      { heading: 'What happens after payment', entries: [
        { label: 'Authorization', detail: 'The x402 quote specifies the token, amount and payee. Check each field in the review dialog before signing.' },
        { label: 'Settlement', detail: 'The payment service settles the signed authorization and the configured attestor records entitlement in the research registry.' },
        { label: 'Access', detail: 'Open the report while connected as the purchasing holder. Glyphin checks the current entitlement and verifies the report content before returning it.' },
      ] },
      { heading: 'Publish from research', steps: [
        { title: 'Select an anchored version', detail: 'Use a task ID and an evidence version that are already recorded. Publishing also requires a configured service and the configured analyst accuracy threshold.' },
        { title: 'Prepare the preview and full report', detail: 'Enter the title, summary and full Markdown. Include original source URLs so readers can review the claims.' },
        { title: 'Set access and review', detail: 'Enter the USDC price and access duration, then review the publication request. Access-duration enforcement depends on the product service.' },
        { title: 'Check the published page', detail: 'Open the preview from the publication result. Confirm that the intended title, sources, price and creator appear before sharing it.' },
      ] },
      { heading: 'Checkout and access problems', entries: [
        { label: 'Checkout unavailable', detail: 'The report can still have a preview. The configured checkout service must provide a valid quote for the report to be purchasable.' },
        { label: 'Settlement pending', detail: 'Use Check receipt and wait for the access grant. Check the existing authorization before signing another payment.' },
        { label: 'Access already purchased', detail: 'Reconnect the original purchasing wallet and try opening the report again. Access belongs to that holder.' },
      ] },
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
      { heading: 'Interpret outcomes', paragraphs: ['Check how many hypotheses have resolved as well as the accuracy shown. An analyst with a small number of resolved claims can have a less representative record. Open the cited evidence and compare the result with the claim and deadline.'] },
      { heading: 'When profiles are incomplete', paragraphs: ['A profile may display a wallet address without an Agent ID name. Metrics and activity depend on indexed records, so empty history may mean that the relevant data is unavailable.'] },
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
      { heading: 'Review signatures and transactions', entries: [
        { label: 'Connect wallet', detail: 'Shares the selected public address with the app so it can check ownership.' },
        { label: 'Sign a message', detail: 'Proves control of the wallet for a particular request. A payment authorization can let the payment service settle the exact amount shown.' },
        { label: 'Confirm a transaction', detail: 'Sends an on-chain action such as creating a task or following one. Review the network, contract and fee before confirming.' },
      ] },
      { heading: 'Resolve verification problems', paragraphs: ['If Get Agent ID remains visible after connecting, verify that you selected the address that actually holds the credential. A failed registry check can be temporary. Retry the identity check before changing wallets.'] },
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
      { heading: 'Available tools', entries: [
        { label: 'glyphin_public_task', detail: 'Looks up a public task by its decimal task ID. Returns the registry address, digest and recorded version when available.' },
        { label: 'glyphin_read_delegated_report', detail: 'Reads a protected report for a separate delegated wallet. Requires the report hash, owner, delegate address, expiry and signature.' },
      ] },
      { heading: 'Diagnose a failed read', paragraphs: ['Check the endpoint, report ID and two wallet addresses. Confirm the permission is active and the owner still has report access. The delegate’s signature must be fresh and bound to the endpoint origin and report. Use the exact message format described by the tool.'] },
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
      { heading: 'Verify an evidence version', paragraphs: ['The research registry commits a digest to a specific version. When a manifest is available, Glyphin checks the exact version payload against the recorded digest. If the manifest is missing, the workspace can still show the digest and transaction link for independent review.'] },
      { heading: 'Deployments and services', paragraphs: ['The storefront, pricing, checkout, paid report content and analyst history depend on configured services. The research model handles on-demand source analysis. Background monitoring and hypothesis resolution need their own service.'] },
    ],
  },
  {
    slug: 'local-setup', group: 'reference', label: 'Local setup', title: 'Run Glyphin locally',
    description: 'Start the Next.js app, then connect the services needed for the workflow you want to test.',
    sections: [
      { heading: 'Start the app', paragraphs: ['From the repository root, install the pinned dependencies and start the development server. Open http://127.0.0.1:3000 for the landing page or /feed for the workspace.'],
        code: 'npm ci\nnpm run dev' },
      { heading: 'Configure the workflow', paragraphs: ['Copy only the settings you need from the root .env.example into frontend/.env.local. Restart the development server after editing the file.'],
        entries: [
          { label: 'GLYPHIN_RESEARCH_REGISTRY', detail: 'Address of the deployed research registry used for task creation and other registry actions.' },
          { label: 'GLYPHIN_FEED_MODEL', detail: 'Name of an installed local Ollama model for AI summaries and on-demand research answers.' },
          { label: 'GLYPHIN_PRODUCT_API_URL', detail: 'Trusted product service for the catalogue, analyst data, evidence manifests and paid report integrations.' },
          { label: 'GLYPHIN_FEED_INDEXER_URL', detail: 'Indexer for feed metrics and story tracking counts.' },
          { label: 'GLYPHIN_MCP_ENDPOINT', detail: 'Published HTTPS MCP endpoint for clients outside the machine running Glyphin.' },
        ], note: 'Set product service credentials in the server environment. Keep them out of browser configuration and Git.' },
      { heading: 'Verify the build', paragraphs: ['Build the production app and run the existing SDK test suite from the repository root.'],
        code: 'npm run build\nnpm test' },
    ],
  },
  {
    slug: 'troubleshooting', group: 'reference', label: 'Troubleshooting', title: 'Troubleshoot common problems',
    description: 'Identify whether a workflow is waiting on the browser, a wallet, the chain or an external service.',
    sections: [
      { heading: 'Wallet and task creation', entries: [
        { label: 'Wallet does not appear', detail: 'Open Glyphin in the browser profile that has your compatible wallet installed and unlocked.' },
        { label: 'Agent ID cannot be verified', detail: 'Check the selected wallet address and try the registry check again. A name lookup can fail while ownership still verifies.' },
        { label: 'Task creation is unavailable', detail: 'Check that a research registry is configured and the wallet can access its network.' },
        { label: 'Transaction is still pending', detail: 'Open the wallet or explorer receipt. Verify whether it confirmed, reverted or is still pending before resubmitting.' },
      ] },
      { heading: 'Research and data', entries: [
        { label: 'Agent cannot answer', detail: 'Check that the configured model is available and the original source can be fetched.' },
        { label: 'No chat or saved brief', detail: 'Use the original wallet and browser. A task link identifies the on-chain record and does not include its local chat.' },
        { label: 'No evidence versions', detail: 'Check whether the task has a recorded version. Full version detail also requires a valid manifest.' },
      ] },
      { heading: 'Payments and delegation', entries: [
        { label: 'Report has no checkout', detail: 'Confirm that the report has a valid x402 quote and that the configured USDC token matches the payment network.' },
        { label: 'Payment sent but report still locked', detail: 'Use Check receipt and reconnect the buyer wallet. Confirm settlement and the access grant before retrying.' },
        { label: 'Delegate cannot read a report', detail: 'Check that the grant is confirmed, active and for the right report and delegate. The owner must retain report access.' },
      ] },
    ],
  },
]

export function docsHref(slug: string) {
  return slug === 'overview' ? '/docs' : '/docs/' + slug
}

export function docsSectionId(heading: string) {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
