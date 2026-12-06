'use client'
import { useQuery } from '@tanstack/react-query'
import type { AnalystProfile, PublicTask, ReportCard } from './catalog-schema'
import { request } from './hooks'
type Catalog = { tasks: PublicTask; reports: ReportCard; analysts: AnalystProfile }

export function useCatalog<K extends keyof Catalog>(kind: K) {
  return useQuery({ queryKey: ['product', kind], queryFn: ({ signal }) => request<Catalog[K][]>('/api/product/' + kind, signal), staleTime: 30_000 })
}
export function useAnalyst(address: string) {
  return useQuery({ queryKey: ['analyst', address], enabled: !!address,
    queryFn: ({ signal }) => request<AnalystProfile | null>('/api/product/analyst?address=' + encodeURIComponent(address), signal) })
}
