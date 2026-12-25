'use client'

import { darkTheme, getDefaultConfig, lightTheme, RainbowKitProvider } from '@rainbow-me/rainbowkit'
import { injectedWallet } from '@rainbow-me/rainbowkit/wallets'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { http, WagmiProvider } from 'wagmi'
import { arcTestnet } from 'viem/chains'
import { RPC } from '@/lib/data/network'
import { ToastProvider } from '@/components/ui/feedback'
import { TransactionProvider } from '@/components/transactions'

const config = getDefaultConfig({
  chains: [arcTestnet],
  transports: { [arcTestnet.id]: http(RPC) },
  ssr: true,
  appName: 'Glyphin',
  appDescription: 'Research and reports on Arc Testnet',
  appUrl: 'https://glyphin.xyz',
  // Installed browser wallets use injected providers and require no WalletConnect project.
  projectId: '',
  wallets: [{ groupName: 'Arc Testnet wallets', wallets: [injectedWallet] }],
})

const themeOptions = { accentColor: '#a895ff', accentColorForeground: '#171028', borderRadius: 'medium' } as const
const themes = { dark: darkTheme(themeOptions), light: lightTheme(themeOptions) }

export function Providers({ children, theme }: { children: ReactNode; theme: keyof typeof themes }) {
  const [query] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return <WagmiProvider config={config}>
    <QueryClientProvider client={query}>
      <RainbowKitProvider theme={themes[theme]} initialChain={arcTestnet} modalSize="compact">
        <MotionConfig reducedMotion="user"><ToastProvider><TransactionProvider>{children}</TransactionProvider></ToastProvider></MotionConfig>
      </RainbowKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
}
