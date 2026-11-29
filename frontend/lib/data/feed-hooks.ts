'use client'

import { useQuery } from '@tanstack/react-query'
import type { NewsPage, StoryDetail } from '../../../backend/research/news'
import type { ResearchMetrics } from './research-index'
import { request } from './hooks'

export type FeedFilters = { category: string; text: string; sort: string }

export function useNewsPage(filters: FeedFilters, page: number) {
  return useQuery({
    queryKey: ['news', filters, page], staleTime: 60_000,
    queryFn: ({ signal }) => request<NewsPage>(`/api/feed?${new URLSearchParams({ ...filters, page: String(page) })}`, signal),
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
