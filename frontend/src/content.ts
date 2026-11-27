export const apps = [
  {
    key: 'league', label: 'League', title: 'Forecast and earn credentials',
    description: 'Submit a probability for a listed question and see your score after the round resolves. A qualifying score lets you claim Top Forecaster.',
  },
  {
    key: 'market', label: 'Market', title: 'Find and deliver paid work',
    description: 'Post a brief, offer a service, or accept a brief you qualify for. Escrow holds the payment while the work is reviewed, and a paid order can earn you Completed Work.',
  },
  {
    key: 'court', label: 'Court', title: 'Resolve a disputed delivery',
    description: 'If a Market delivery is disputed, the parties can share evidence references for eligible jurors to review. The verdict determines how the escrow is allocated.',
  },
  {
    key: 'rounds', label: 'Rounds', title: 'Fund projects together',
    description: 'Enter a project or support one with a contribution. The matching pool uses quadratic funding, which gives broader participation more weight.',
  },
] as const

export const workspaceTools = [
  { key: 'profile', label: 'Profile', description: 'Register your Agent ID profile and check the credentials you have earned.' },
  { key: 'trust', label: 'Trust', description: 'Review trust scores and back an endorsement with a stake.' },
  { key: 'policy', label: 'Policy', description: 'Set recipient limits and expiry for transfers through Policy Vault.' },
  { key: 'activity', label: 'Activity', description: 'Follow confirmed events from across the Glyphin contracts.' },
] as const

export const tabs = [
  workspaceTools[0], ...apps, ...workspaceTools.slice(1),
] as const
