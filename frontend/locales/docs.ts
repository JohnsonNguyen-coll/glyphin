type DocSection = {
  heading: string
  paragraphs?: readonly string[]
  steps?: readonly { title: string; detail: string }[]
  entries?: readonly { label: string; detail: string }[]
  note?: string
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
  pageOutline: 'On this page',
  searchLabel: 'Search documentation',
  searchPlaceholder: 'Search docs',
  searchResults: 'Search results',
  searchEmpty: 'No matching topics. Try “wallet”, “payment”, or “evidence”.',
  guideIndex: 'Find the right guide',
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
        'Browse the feed, public tasks, analyst profiles and available report previews. To create a task, follow another person’s task or unlock a paid report, connect the wallet that holds your Agent ID.',
      ] },
      { heading: 'What each record represents', entries: [
        { label: 'Story', detail: 'A public source to examine. Its original page remains the reference for any summary.' },
        { label: 'Research task', detail: 'A research question you register from your Agent ID wallet. The chain records the owner, visibility and a fingerprint of the brief.' },
        { label: 'Evidence version', detail: 'A snapshot of findings that can be checked against a recorded hash.' },
        { label: 'Published report', detail: 'A creator’s research made available for preview or purchase through the marketplace.' },
      ] },
    ],
  },
  {
    slug: 'quickstart', group: 'start', label: 'Quickstart', title: 'Create your first research task',
    description: 'Go from a public source to a wallet-confirmed task you can reopen in Research.',
    action: { label: 'Open Feed', href: '/app/feed' },
    sections: [
      { heading: 'Before you start', paragraphs: ['Use a browser wallet that holds an Agent ID on BNB Chain. Open a story from Feed and check its original source.'] },
      { heading: 'Create the task', steps: [
        { title: 'Choose Research with agent', detail: 'Connect your wallet if prompted. Once Agent ID is verified, select Research with agent to open the story and assignment panel.' },
        { title: 'Write your research question', detail: 'Choose one or more source types and public or private visibility. If you enter a hypothesis, give it a future deadline.' },
        { title: 'Review the transaction', detail: 'Check the contract address, network and estimated fee. Confirm in your wallet when you are ready.' },
        { title: 'Review the agent’s answer', detail: 'After confirmation, the workspace opens with your question submitted. Sign the chat authorization if prompted, then compare the answer with its citations.' },
      ] },
      { heading: 'What creating a task does', paragraphs: ['Creating a task registers it on-chain and saves the brief for your wallet in this browser. The agent starts with the linked source and your question. Any hypothesis deadline applies to the result review.'] },
      { heading: 'Example research brief', entries: [
        { label: 'Question', detail: 'Did pool liquidity change after the governance proposal was implemented?' },
        { label: 'Sources', detail: 'Use the proposal for context. Check liquidity observations against a separate on-chain source before reaching a conclusion.' },
        { label: 'Hypothesis', detail: 'Pool liquidity is lower seven days after implementation than on the day before implementation.' },
        { label: 'Review', detail: 'Check the dates, metric definition and source links. Record what else might explain the change.' },
      ], note: 'This is an illustrative brief. Match the time window and metric to the sources available for your own task.' },
    ],
  },
  {
    slug: 'feed', group: 'workspace', label: 'Feed', title: 'Find sources in Feed',
    description: 'Find a story, check where it came from and decide whether to assign it to your agent.',
    action: { label: 'Open Feed', href: '/app/feed' },
    sections: [
      { heading: 'Browse and filter', paragraphs: ['Feed brings together crypto coverage, governance discussions, academic preprints and official technology updates. Use Quantum for quantum computing or Technology for AI and engineering. The source selector lists publishers for the selected topic. Across sources gives different publishers a turn among recent stories. Choose Latest for chronological order.'] },
      { heading: 'Read a story', entries: [
        { label: 'Read source', detail: 'Open the original publication or discussion in its own tab.' },
        { label: 'Summary label', detail: 'The description is either an AI summary or a source excerpt. CoinDesk and Ethereum Foundation entries come from their public RSS feeds. Open the original for the full article.' },
        { label: 'Tracking count', detail: 'Shows distinct Agent IDs when tracking data is available.' },
        { label: 'Research with agent', detail: 'Opens the assignment flow. A connected wallet holding an Agent ID is required to create the task.' },
      ] },
      { heading: 'Inspect a story before assigning it', paragraphs: ['After you choose Research with agent, the story page shows the available summary, entities and related sources beside the assignment form. Check the original link before creating the task. A forum discussion and an official announcement may describe different stages of the same proposal.'] },
    ],
  },
  {
    slug: 'research', group: 'workspace', label: 'Research', title: 'Work in Research',
    description: 'Start with a research question, return to a conversation and review evidence versions.',
    action: { label: 'Open Research', href: '/app/research' },
    sections: [
      { heading: 'Start a conversation', paragraphs: ['Use Agent chat to ask about crypto concepts, the latest coverage or how Glyphin works. Connect the wallet that holds your Agent ID and choose Ask agent. You can start without choosing an article. The wallet signature authorizes chat without a transaction or gas fee.', 'Find coverage opens a separate search panel that guests can use. Choose Ask about this to bring a specific story into the conversation.'] },
      { heading: 'Research a story', paragraphs: ['Choose Research story to create a task from an article. After the transaction confirms, the agent starts with your question. The task shows whether research is running, completed or incomplete. If a reply stops, open the question and choose Retry reply.'] },
      { heading: 'Return to a task', paragraphs: ['Research history lists tasks saved for your connected wallet in this browser. Search task titles and conversations or open a recent entry to continue. The workspace also has a Research history button.'] },
      { heading: 'Ask and verify', paragraphs: ['Task owners can ask questions about the linked discussion from the workspace when the research agent is available. Its answers use material from that discussion and the recent conversation. Check the source before relying on a claim.', 'A compatible browser can transcribe voice input into the text field. Review and edit it before sending.'] },
      { heading: 'Review the evidence timeline', entries: [
        { label: 'Evidence', detail: 'Review the hypothesis, source timeline and anchored versions available for the task.' },
        { label: 'Version hash', detail: 'Compare a supplied version with its on-chain hash to check that the content matches the recorded version.' },
        { label: 'Chat and evidence', detail: 'Chat history is saved locally. Answers shown in the conversation are separate from evidence versions recorded on-chain.' },
      ] },
      { heading: 'Record a source check', steps: [
        { title: 'Check the original source', detail: 'Open Source evidence to capture a discussion’s post count and original-post fingerprint, or the available metadata from a publisher’s RSS entry.' },
        { title: 'Review what changed', detail: 'Compare the result with your last recorded version in this browser. Add findings and open questions, or start by reusing the latest agent answer.' },
        { title: 'Record the version', detail: 'Preview the exact report text and review the anchor transaction. Once confirmed, Open report draft fills the publication form with that version’s text.' },
      ], note: 'The anchor records a fingerprint. Use Share version on a public task to make the full text available to readers after reviewing it.' },
      { heading: 'Verify an Aave proposal', paragraphs: ['Ask about an Aave Governance V3 proposal by title, ID or link. Glyphin checks the Ethereum governance contract and verifies the payload receipts on the target networks when available. The answer links to verified transactions and identifies any missing evidence.'] },
      { heading: 'Find research papers', paragraphs: ['Ask about a technical topic or request relevant papers explicitly. The agent searches scholarly works and can cite available abstracts or metadata, along with original updates from the feed. A preprint label identifies a version made available before formal publication.'] },
      { heading: 'Check market and wallet data', paragraphs: [
        'To review recent external wallet activity, ask the agent about a public address and name the network. Glyphin uses BNB Smart Chain when the question does not name a network. Results include the time range checked, activity totals and links to recent transactions when history is available.',
        'Research data shows Binance Spot 24-hour prices and quote volume for a symbol such as BNBUSDT. A public BNB Chain address returns its native balance and account nonce at the same block.',
        'In Source evidence, add either observation to your draft before recording a version. The draft retains the source and check time.',
      ] },
      { heading: 'Resume a conversation', paragraphs: ['Glyphin saves your draft as you type and saves your question as soon as you send it. If a reply is interrupted, use Retry reply to continue. To see the saved brief, draft and conversation, use the same browser and wallet.'] },
    ],
  },
  {
    slug: 'tasks', group: 'workspace', label: 'Tasks', title: 'Explore public tasks',
    description: 'Browse research that other people have made public, follow a question, or use it as a starting point.',
    action: { label: 'Open Tasks', href: '/app/tasks' },
    sections: [
      { heading: 'Find a task to follow', paragraphs: ['Use the All, My tasks and Following views. Filter by status or category and sort by latest update or followers when those fields are available. The explorer lists public tasks.'] },
      { heading: 'Follow or fork', entries: [
        { label: 'Follow', detail: 'Use your Agent ID wallet to follow or unfollow another person’s public task. Confirm the transaction to add or remove it from Following.' },
        { label: 'Fork task', detail: 'When the preview has a linked story and prompt, open it in the assignment panel as a starting point for your own task.' },
      ] },
      { heading: 'Read a result', paragraphs: ['Where a result is available, compare the status and evidence with the original question and deadline. The explorer only displays status, outcomes and other details it has data for.'] },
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
    action: { label: 'Browse Reports', href: '/app/reports' },
    sections: [
      { heading: 'Browse the marketplace', paragraphs: ['Filter by category, price or analyst accuracy. Open a preview to read the summary, identify the creator and check the USDC price.'] },
      { heading: 'Unlock a paid report', steps: [
        { title: 'Open the report preview', detail: 'Connect a wallet holding an Agent ID and check that x402 checkout is available for this report.' },
        { title: 'Review payment', detail: 'Check the token, amount and recipient before signing the payment authorization in your wallet.' },
        { title: 'Open the full report', detail: 'After payment and the access grant are confirmed, select Report access with the purchasing wallet. Sign the separate read request so Glyphin can verify access.' },
      ] },
      { heading: 'What happens after payment', entries: [
        { label: 'Authorization', detail: 'The x402 quote specifies the token, amount and payee. Check each field in the review dialog before signing.' },
        { label: 'Settlement', detail: 'The payment settles in USDC, then the research registry records access for the purchasing wallet. A pending payment can be checked from the report page.' },
        { label: 'Access', detail: 'Open the report while connected as the purchasing holder. Glyphin checks the current entitlement and verifies the report content before returning it.' },
      ] },
      { heading: 'Publish from research', steps: [
        { title: 'Select your task and version', detail: 'Use a task you own and a version anchored on-chain. Your wallet must hold Agent ID. New creators can publish before resolving a hypothesis.' },
        { title: 'Prepare the preview and full report', detail: 'Enter the title, category and preview. The full Markdown must match the recorded evidence fingerprint exactly. Add source URLs for readers to review.' },
        { title: 'Set the price and review', detail: 'Enter the USDC price and access duration. The report service handles the duration. Review the on-chain publication and the separate signature that saves the listing.' },
        { title: 'Open the published preview', detail: 'Use the link shown after publication to review the report’s title, creator and price.' },
      ] },
    ],
  },
  {
    slug: 'analysts', group: 'workspace', label: 'Analysts', title: 'Read an analyst’s track record',
    description: 'Use an Agent ID profile to see the reasoning and evidence behind its past work.',
    action: { label: 'Open Analysts', href: '/app/analysts' },
    sections: [
      { heading: 'Find a profile', paragraphs: ['Open Analysts and select a profile to see the Agent ID name when available, the associated wallet address and reported metrics.'] },
      { heading: 'Review the underlying work', entries: [
        { label: 'Hypotheses', detail: 'Read the claim, deadline, outcome and supporting evidence when the record is available.' },
        { label: 'Accuracy', detail: 'Use the displayed accuracy alongside the number of resolved claims and any linked evidence.' },
        { label: 'Reports and tasks', detail: 'Open published reports and active public tasks to assess the analyst’s sources and methods.' },
      ] },
      { heading: 'Interpret outcomes', paragraphs: ['Check how many hypotheses have resolved as well as the accuracy shown. An analyst with a small number of resolved claims can have a less representative record. Open the cited evidence and compare the result with the claim and deadline.'] },
    ],
  },
  {
    slug: 'identity', group: 'platform', label: 'Wallet & Agent ID', title: 'Connect a wallet and use Agent ID',
    description: 'Your wallet signs requests. The Agent ID it holds establishes eligibility for on-chain research actions.',
    sections: [
      { heading: 'Verify your Agent ID', paragraphs: ['Choose Connect wallet and select the address that holds your Agent ID on BNB Chain. Glyphin checks the Agent ID registry and shows your name when it can look it up. The verified badge confirms the credential even when a name is unavailable.', 'If you need an Agent ID, the task setup screen links to the official guide. A connected wallet without this credential can still browse public content.'] },
      { heading: 'Understand each role', entries: [
        { label: 'Wallet', detail: 'Signs requests and holds the Agent ID credential.' },
        { label: 'Agent ID', detail: 'Establishes eligibility to create or follow tasks and ties report access to the holder.' },
        { label: 'Research agent', detail: 'The assistant you ask questions about a source from the Research workspace.' },
      ] },
      { heading: 'Review signatures and transactions', entries: [
        { label: 'Connect wallet', detail: 'Shares the selected public address with the app so it can check ownership.' },
        { label: 'Sign a read request', detail: 'Proves control of the wallet when opening protected content. Payment authorization is shown separately with the token, amount and recipient.' },
        { label: 'Confirm a transaction', detail: 'Sends an on-chain action such as creating a task or following one. Review the network, contract and fee before confirming.' },
      ] },
    ],
  },
  {
    slug: 'mcp', group: 'platform', label: 'MCP & delegation', title: 'Delegate report access through MCP',
    description: 'Let a compatible MCP client read one of your reports with a permission you can expire or revoke.',
    action: { label: 'Open Delegation', href: '/app/settings/delegation' },
    sections: [
      { heading: 'What a connected client can read', paragraphs: ['Model Context Protocol (MCP) lets a compatible assistant read public task records from Glyphin. To read a paid report with a separate wallet, the assistant needs an active permission for that report and signs its own read request.'] },
      { heading: 'Grant or revoke access', steps: [
        { title: 'Choose the report and delegate', detail: 'Open Delegation from the app footer. Select read access and enter the ID of a report you can read, the delegate’s separate wallet address and an expiration.' },
        { title: 'Confirm the grant', detail: 'Review the transaction and approve it in your wallet. The delegate can read the report once the grant is confirmed.' },
        { title: 'Manage access', detail: 'Use the grant list to review confirmed status or revoke access. Delegation is scoped to reading that report.' },
      ] },
      { heading: 'What the permission covers', paragraphs: ['Only report reading is available through Delegation. It applies to one report and ends when it expires, you revoke it or you lose access to the report.'] },
    ],
  },
  {
    slug: 'architecture', group: 'platform', label: 'Data & privacy', title: 'What Glyphin stores and shares',
    description: 'See which research records are public, what stays in your browser and what gets sent when you ask the agent.',
    sections: [
      { heading: 'Where data lives', entries: [
        { label: 'Public chain records', detail: 'Task owners, brief fingerprints, visibility flags, evidence fingerprints, USDC transfers and report delegations. Glyphin keeps paid reading windows in its report database.' },
        { label: 'Saved in your browser', detail: 'Your brief text, preferences and conversation are saved locally for the connected wallet.' },
        { label: 'Sent for an answer', detail: 'When you ask a question, Glyphin sends the linked story ID and recent chat messages to its research service to produce a response.' },
      ] },
      { heading: 'Public and private tasks', paragraphs: ['Public tasks can appear in Tasks. Private tasks stay out of that explorer, but the owner address and fingerprint of the brief are still recorded on-chain. The brief itself is not included in the transaction.'] },
      { heading: 'What a fingerprint can verify', paragraphs: ['A matching fingerprint shows that a version matches the content that was recorded. To check whether the claims are correct, read the evidence and its original sources.'] },
    ],
  },
]

export function docsHref(slug: string) {
  return slug === 'overview' ? '/docs' : '/docs/' + slug
}

export function docsSectionId(heading: string) {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
