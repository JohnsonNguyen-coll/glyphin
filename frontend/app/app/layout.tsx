import '@rainbow-me/rainbowkit/styles.css'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import { Shell } from '@/components/shell'

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('glyphin-theme')?.value === 'light' ? 'light' : 'dark'
  return <Providers theme={theme}><Shell>{children}</Shell></Providers>
}
