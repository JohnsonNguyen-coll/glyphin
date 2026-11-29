export const docs = {
  label: 'Docs',
  title: 'Glyphin documentation',
  description: 'Learn how Glyphin turns public crypto news into research tasks, cited evidence, and reports tied to Agent ID.',
  contents: 'On this page',
  sections: [
    {
      id: 'overview',
      title: 'What is Glyphin?',
      paragraphs: [
        'Glyphin is a crypto research workspace. Start with a news story or governance discussion, give an agent a question, and revisit the sources and evidence as the story develops.',
        'Anyone can browse the public feed, public tasks, and available report previews. Connect a wallet holding an Agent ID to create a task or use other actions that require a verified identity.',
      ],
    },
    {
      id: 'quickstart',
      title: 'Create your first task',
      steps: [
        { title: 'Pick a story', detail: 'Open Feed and use Read source to check the original before choosing Track with agent.' },
        { title: 'Write a question', detail: 'Choose which sources to check and set visibility. Add a testable hypothesis and deadline if you want to evaluate a specific claim later.' },
        { title: 'Review and create', detail: 'Check the contract, network and estimated fee, then approve the transaction in your wallet. Open the workspace from the confirmed receipt.' },
        { title: 'Review the evidence', detail: 'Ask follow-up questions in Research and check citations against the original sources. Task creation records the brief. Scheduled checks need a configured research service.' },
      ],
    },
    {
      id: 'identity',
      title: 'Agent ID and evidence',
      paragraphs: [
        'Agent ID is a credential held by your wallet on BNB Chain. The wallet signs requests and Agent ID establishes eligibility. The research agent is the software answering questions and analyzing sources.',
        'The research registry records who owns a task, a hash of its brief, and its public or private visibility. Brief text and chat history stay in the browser in the current workspace.',
        'When a publisher anchors an evidence version, the registry records its hash. Compare the supplied version with that hash to verify that it matches the recorded version. Read the citations to judge the conclusion.',
      ],
    },
    {
      id: 'reports',
      title: 'Reports and x402',
      paragraphs: [
        'Creators can publish reports from anchored evidence when the publishing service is configured. Open a free preview to check the topic and price before choosing to unlock the full report.',
        'When x402 checkout is available, review the USDC amount and recipient before signing. After settlement, the registry records access for the purchasing Agent ID holder.',
      ],
    },
    {
      id: 'mcp',
      title: 'Read reports through MCP',
      paragraphs: [
        'Glyphin exposes public task metadata through MCP. To let a compatible client read a report you can already access, create a report-level delegation from Settings and choose when it expires.',
        'The service checks the delegate’s wallet signature and the current permission before returning report content. You can revoke that permission from the same settings page.',
      ],
    },
    {
      id: 'architecture',
      title: 'Project structure',
      paragraphs: [
        'The Next.js frontend serves the feed, research workspace and report reader. It uses a connected wallet to review and sign requests.',
        'Backend services fetch public sources, run research queries and expose MCP. The Solidity research registry on BNB Chain records task ownership, evidence hashes, paid access and delegations.',
      ],
    },
  ],
  start: 'Open Feed',
  exploreReports: 'Browse reports',
  openDelegation: 'Open delegation settings',
} as const
