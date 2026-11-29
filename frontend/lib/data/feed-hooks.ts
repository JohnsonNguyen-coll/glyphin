'use client'

import { useInfiniteQuery, useQuery, type InfiniteData } from '@tanstack/react-query'
import type { NewsPage, StoryDetail } from '../../../backend/research/news'
import type { ResearchMetrics } from './research-index'
import { request } from './hooks'

export type FeedFilters = { category: string; text: string; sort: string }

export function useNewsFeed(filters: FeedFilters) {
  return useInfiniteQuery<NewsPage, Error, InfiniteData<NewsPage, number>, readonly ['news', FeedFilters], number>({
    queryKey: ['news', filters], initialPageParam: 0, staleTime: 60_000,
    getNextPageParam: page => page.nextPage ?? undefined,
    queryFn: ({ pageParam, signal }) => request<NewsPage>(`/api/feed?${new URLSearchParams({ ...filters, page: String(pageParam) })}`, signal),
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
