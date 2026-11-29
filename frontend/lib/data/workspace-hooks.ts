'use client'
import { useQuery } from '@tanstack/react-query'
import { request } from './hooks'
import type { WorkspaceVersion } from './workspace-schema'

export function useWorkspaceVersions(id: string, enabled: boolean) {
  return useQuery({ queryKey: ['workspace-versions', id], enabled, refetchInterval: enabled ? 60000 : false,
    queryFn: ({signal}) => request<WorkspaceVersion[]>('/api/research-versions/' + encodeURIComponent(id), signal) })
}
