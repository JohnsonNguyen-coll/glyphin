import type { Citation } from '../../frontend/lib/data/types'

export type AgentSource = Citation & { text: string }
export type AgentEvidence = { sources: AgentSource[]; findings: string[] }
