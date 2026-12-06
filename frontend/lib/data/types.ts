import type { Address, Hex } from 'viem'
import type { TaskBrief } from './research-task'

export type Citation = { source: string; url: string; publishedAt?: string; id?: string; title?: string; number?: number; verified?: boolean }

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

export interface ResearchBrief {
  id: string; title: string; source?: string; createdAt?: string;
  task?: { id: string; contract: Address; hash: Hex; salt: string; brief: TaskBrief };
}
export interface Report { id: string; title: string }
export interface Analyst { id: string; title: string }
