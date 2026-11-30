'use client'

import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { useConnect, useConnectors, useConnection, useDisconnect } from 'wagmi'
import { t } from '@/locales'
import { getBinanceWalletProvider } from '@/lib/data/binance-wallet'
import { AddressChip } from '@/components/ui/address-chip'
import { Modal } from '@/components/ui/overlays'
import { Button } from '@/components/ui/primitives'

const WalletDialogContext = createContext<() => void>(() => {})
export const useWalletDialog = () => useContext(WalletDialogContext)

export function WalletDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const { address } = useConnection()
  const connection = useConnect()
  const connectors = useConnectors()
  const connector = connectors[0]
  const available = open && !!getBinanceWalletProvider()
  const disconnect = useDisconnect()

  return <WalletDialogContext.Provider value={() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    connection.reset()
    setOpen(true)
  }}>{children}
    <Modal title={t.wallet.select} description={t.wallet.description} open={open} onOpenChange={next => {
      setOpen(next)
      if (!next) requestAnimationFrame(() => opener.current?.focus())
    }}>
      {address ? <div className="wallet-list"><AddressChip address={address} /><Button variant="secondary" onClick={() => disconnect.mutate()}>{t.wallet.disconnect}</Button></div>
        : <div className="wallet-list">{connector && available
          ? <Button disabled={connection.isPending} onClick={() => connection.mutate({ connector }, { onSuccess: () => setOpen(false) })}>
            {connection.isPending ? t.wallet.connecting : connector.name}</Button>
          : <p>{t.wallet.unavailable}</p>}
        {connection.isError && <p role="alert">{t.wallet.failure}</p>}</div>}
    </Modal>
  </WalletDialogContext.Provider>
}
