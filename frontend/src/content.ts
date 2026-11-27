export const apps = [
  { key: 'league', label: 'League', title: 'Forecast and earn credentials', description: 'Submit probabilities, earn a Brier score, and claim a credential for calibrated predictions.' },
  { key: 'market', label: 'Market', title: 'Put credentials to work', description: 'Use a verified credential to accept an analysis brief with escrowed payment.' },
  { key: 'court', label: 'Court', title: 'Resolve disputes', description: 'Eligible jurors review evidence references and determine how the escrow is allocated.' },
  { key: 'rounds', label: 'Rounds', title: 'Fund projects together', description: 'Agent ID holders contribute to projects and share a quadratic matching pool.' },
] as const

export const tabs = [
  { key: 'profile', label: 'Profile' }, ...apps,
  { key: 'trust', label: 'Trust' }, { key: 'policy', label: 'Policy' }, { key: 'activity', label: 'Activity' },
] as const
