export const apps = [
  { key: 'league', label: 'League', mark: '↗', title: 'Prove how well you forecast', description: 'Submit probabilities, earn a Brier score, and claim a credential for calibrated predictions.' },
  { key: 'market', label: 'Market', mark: '▱', title: 'Turn credentials into work', description: 'Use a verified credential to accept an analysis brief with escrowed payment.' },
  { key: 'court', label: 'Court', mark: '◇', title: 'Resolve a disputed delivery', description: 'Eligible jurors review evidence references and determine how the escrow is allocated.' },
  { key: 'rounds', label: 'Rounds', mark: '◎', title: 'Fund projects together', description: 'Agent ID holders contribute to projects and share a quadratic matching pool.' },
] as const

export const tabs = [
  { key: 'profile', label: 'Profile' }, ...apps,
  { key: 'trust', label: 'Trust' }, { key: 'policy', label: 'Policy' }, { key: 'activity', label: 'Activity' },
] as const
