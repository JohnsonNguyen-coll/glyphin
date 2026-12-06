'use client'

import { useQuery } from '@tanstack/react-query'
import type { NewsPage, StoryDetail } from '../../../backend/research/news'
import type { NewsDiscovery } from '../../../backend/research/news-discovery'
import type { ResearchMetrics } from './research-index'
import { request } from './hooks'

export type FeedFilters = { category: string; text: string; sort: string; source: string }

export function useNewsPage(filters: FeedFilters, page: number) {
  return useQuery({
    queryKey: ['news', filters, page], staleTime: 60_000,
    queryFn: ({ signal }) => request<NewsPage>(`/api/feed?${new URLSearchParams({ ...filters, page: String(page) })}`, signal),
  })
}

export function useNewsDiscovery(question: string) {
  return useQuery({
    queryKey: ['news-discovery', question], enabled: !!question, staleTime: 60_000, retry: false,
    queryFn: async ({ signal }): Promise<NewsDiscovery> => {
      const response = await fetch('/api/research-discovery', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }), signal,
      })
      if (!response.ok) throw new Error(String(response.status))
      return response.json()
    },
  })
}

export function useMetrics() {
  return useQuery({ queryKey: ['research-metrics'], staleTime: 60_000, queryFn: ({ signal }) => request<ResearchMetrics>('/api/metrics', signal) })
}

export function useStory(id: string) {
  return useQuery({ queryKey: ['story', id], staleTime: 60_000, queryFn: async ({ signal }): Promise<StoryDetail | null> => {
    const response = await fetch(`/api/stories/${encodeURIComponent(id)}`, { signal })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(String(response.status))
    return response.json()
  } })
}
