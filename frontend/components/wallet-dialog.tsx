'use client'

import { useAccountModal, useChainModal, useConnectModal } from '@rainbow-me/rainbowkit'
import { arcTestnet } from 'viem/chains'
import { useAccount } from 'wagmi'

export function useWalletDialog() {
  const { address, chainId } = useAccount()
  const { openConnectModal } = useConnectModal()
  const { openAccountModal } = useAccountModal()
  const { openChainModal } = useChainModal()

  return () => {
    if (!address) openConnectModal?.()
    else if (chainId !== arcTestnet.id) openChainModal?.()
    else openAccountModal?.()
  }
}
