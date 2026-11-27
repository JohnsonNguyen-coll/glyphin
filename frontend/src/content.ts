export const apps = [
  {
    key: 'league', label: 'League', intro: 'Make a forecast and see how you scored. Claim Top Forecaster if your forecast qualifies.',
    description: 'Submit a probability for a listed question and see your score after the round resolves. A qualifying score lets you claim Top Forecaster.',
  },
  {
    key: 'market', label: 'Market', intro: 'Find work you qualify for, post a brief, or offer a service. Payment is held in escrow during review.',
    description: 'Post a brief, offer a service, or accept a brief you qualify for. Escrow holds the payment while the work is reviewed, and a paid order can earn you Completed Work.',
  },
  {
    key: 'court', label: 'Court', intro: 'Share evidence in a Market dispute. Eligible jurors decide how to allocate the escrow.',
    description: 'If a Market delivery is disputed, the parties can share evidence references for eligible jurors to review. The verdict determines how the escrow is allocated.',
  },
  {
    key: 'rounds', label: 'Rounds', intro: 'Support projects through pooled matching that gives broader community participation more weight.',
    description: 'Enter a project or support one with a contribution. The matching pool uses quadratic funding, which gives broader participation more weight.',
  },
] as const

export const workspaceTools = [
  { key: 'profile', label: 'Profile' },
  { key: 'trust', label: 'Trust' },
  { key: 'policy', label: 'Policy' },
  { key: 'activity', label: 'Activity' },
] as const

export const tabs = [
  workspaceTools[0], ...apps, ...workspaceTools.slice(1),
] as const
