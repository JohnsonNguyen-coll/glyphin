import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import { Shell } from '@/components/shell'

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <Providers><Shell>{children}</Shell></Providers>
}
