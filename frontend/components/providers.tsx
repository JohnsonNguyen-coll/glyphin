'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { createConfig, http, WagmiProvider } from 'wagmi'
import { arcTestnet } from 'viem/chains'
import { injected } from 'wagmi/connectors/injected'
import { RPC } from '@/lib/data/network'
import { ToastProvider } from '@/components/ui/feedback'
import { TransactionProvider } from '@/components/transactions'
import { WalletDialogProvider } from '@/components/wallet-dialog'

const config = createConfig({
  chains: [arcTestnet],
  connectors: [injected()],
  transports: { [arcTestnet.id]: http(RPC) },
  ssr: true,
})

export function Providers({ children }: { children: ReactNode }) {
  const [query] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return <WagmiProvider config={config}>
    <QueryClientProvider client={query}>
      <MotionConfig reducedMotion="user"><ToastProvider><TransactionProvider><WalletDialogProvider>{children}</WalletDialogProvider></TransactionProvider></ToastProvider></MotionConfig>
    </QueryClientProvider>
  </WagmiProvider>
}
