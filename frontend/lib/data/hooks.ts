'use client'

import type { Address } from 'viem'
import { useQuery } from '@tanstack/react-query'
import { useConnection } from 'wagmi'
import type { AgentIdentity, Analyst, FeedSnapshot, Report, ResearchBrief } from './types'

export async function request<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(String(response.status))
  return response.json() as Promise<T>
}

export function useFeed() {
  return useQuery({ queryKey: ['feed'], queryFn: ({ signal }) => request<FeedSnapshot>('/api/feed', signal), staleTime: 60_000 })
}

export function useAgentIdentity() {
  const { address } = useConnection()
  return useQuery({ queryKey: ['agent-id', address], enabled: !!address, staleTime: 60_000,
    queryFn: ({ signal }) => request<AgentIdentity & { contract: Address }>(`/api/identity?${new URLSearchParams({ address: address ?? '' })}`, signal) })
}

type Collections = { research: ResearchBrief; reports: Report; analysts: Analyst }

export function useCollection<Key extends keyof Collections>(key: Key) {
  return useQuery({ queryKey: ['collection', key], queryFn: ({ signal }) => request<Collections[Key][]>(`/api/collections/${key}`, signal) })
}
