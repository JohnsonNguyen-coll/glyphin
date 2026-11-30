import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import { WorkspaceEntry } from '@/components/workspace-entry'

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <Providers><WorkspaceEntry>{children}</WorkspaceEntry></Providers>
}
