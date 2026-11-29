'use client'
import { useInfiniteQuery } from '@tanstack/react-query'
import type { InfiniteData } from '@tanstack/react-query'
import type { Address } from 'viem'
import type { DelegationPage } from './delegation-types'
import { request } from './hooks'

export function useDelegations(holder?: Address) {
  return useInfiniteQuery<DelegationPage, Error, InfiniteData<DelegationPage>, readonly ['delegations', Address | undefined], string | null>({
    queryKey: ['delegations', holder],
    enabled: !!holder,
    initialPageParam: null,
    staleTime: 30_000,
    refetchInterval: 30_000,
    getNextPageParam: page => page.nextBeforeBlock ?? undefined,
    queryFn: ({ pageParam, signal }) => {
      const search = new URLSearchParams({ holder: holder ?? '' })
      if (pageParam) search.set('beforeBlock', pageParam)
      return request<DelegationPage>('/api/delegations?' + search, signal)
    },
  })
}
