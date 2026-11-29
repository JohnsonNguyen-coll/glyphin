export interface Story {
  url: string
  title: string
  source: string
  publishedAt: string
}

export interface FeedSnapshot {
  stories: Story[]
  unavailable: string[]
  checkedAt: string
}

export type AgentIdentity =
  | { status: 'not-held' }
  | { status: 'held'; name?: string }

export interface ResearchBrief { id: string; title: string; source?: string }
export interface Report { id: string; title: string }
export interface Analyst { id: string; title: string }
