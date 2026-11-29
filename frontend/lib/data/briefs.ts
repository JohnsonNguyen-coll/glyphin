'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Address } from 'viem'
import { useConnection } from 'wagmi'
import type { ResearchBrief } from './types'

const key = (address: Address) => `glyphin.research.next.${address.toLowerCase()}`
function read(address: Address): ResearchBrief[] {
  const entries: unknown = JSON.parse(localStorage.getItem(key(address)) ?? '[]')
  if (!Array.isArray(entries)) throw new Error('Invalid research records')
  return entries
}

export function useSavedBriefs() {
  const { address } = useConnection()
  return useQuery({ queryKey: ['briefs', address], queryFn: () => address ? read(address) : [] })
}

export function useSaveBrief() {
  const client = useQueryClient()
  return (address: Address, brief: ResearchBrief) => {
    const list = [brief, ...read(address).filter(item => item.id !== brief.id)]
    localStorage.setItem(key(address), JSON.stringify(list))
    client.setQueryData(['briefs', address], list)
  }
}
