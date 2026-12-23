'use client'

import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { useConnect, useConnectors, useConnection, useDisconnect } from 'wagmi'
import { t } from '@/locales'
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
  const disconnect = useDisconnect()
  const hasBrowserWallet = open && typeof window !== 'undefined' && 'ethereum' in window
  const wallets = connectors.filter(connector => connector.id !== 'injected' || (connectors.length === 1 && hasBrowserWallet))

  function close() {
    setOpen(false)
    requestAnimationFrame(() => opener.current?.focus())
  }

  return <WalletDialogContext.Provider value={() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    connection.reset()
    setOpen(true)
  }}>{children}
    <Modal title={t.wallet.select} description={t.wallet.description} open={open} onOpenChange={next => {
      if (next) setOpen(true)
      else close()
    }}>
      {address ? <div className="wallet-list"><AddressChip address={address} />
        <Button variant="secondary" onClick={() => disconnect.mutate()}>{t.wallet.disconnect}</Button></div>
        : <div className="wallet-list">{wallets.map(connector =>
          <Button key={connector.uid} disabled={connection.isPending}
            onClick={() => connection.mutate({ connector }, { onSuccess: close })}>
            {connection.isPending ? t.wallet.connecting : connector.name}
          </Button>)}
        {wallets.length === 0 && <p>{t.wallet.unavailable}</p>}
        {connection.isError && <p role="alert">{t.wallet.failure}</p>}</div>}
    </Modal>
  </WalletDialogContext.Provider>
}
