'use client'

import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { useConnect, useConnectors, useConnection, useDisconnect } from 'wagmi'
import { t } from '@/locales'
import { getBinanceWalletProvider } from '@/lib/data/binance-wallet'
import { agenticConnectorId } from '@/lib/data/agentic-access'
import { setAgenticAccess } from '@/lib/data/agentic-connector'
import { AgenticWalletAccess } from '@/components/agentic-wallet-access'
import { agenticWallet as copy } from '@/locales/agentic-wallet'
import { AddressChip } from '@/components/ui/address-chip'
import { Modal } from '@/components/ui/overlays'
import { Button } from '@/components/ui/primitives'

const WalletDialogContext = createContext<() => void>(() => {})
export const useWalletDialog = () => useContext(WalletDialogContext)

export function WalletDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [showAgentic, setShowAgentic] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const { address, connector: activeConnector } = useConnection()
  const connection = useConnect()
  const connectors = useConnectors()
  const connector = connectors.find(item => item.id === 'binanceWallet')
  const agentic = connectors.find(item => item.id === agenticConnectorId)
  const connectedAgentic = activeConnector?.id === agenticConnectorId
  const available = open && !!getBinanceWalletProvider()
  const disconnect = useDisconnect()

  return <WalletDialogContext.Provider value={() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    connection.reset()
    setShowAgentic(false)
    setOpen(true)
  }}>{children}
    <Modal title={showAgentic ? copy.option : t.wallet.select} description={t.wallet.description} open={open} onOpenChange={next => {
      setOpen(next)
      if (!next) requestAnimationFrame(() => opener.current?.focus())
    }}>
      {showAgentic && agentic ? <AgenticWalletAccess initialAddress={connectedAgentic ? address : undefined} onVerified={async proof => {
        setAgenticAccess(proof)
        try {
          if (!connectedAgentic) await connection.mutateAsync({ connector: agentic })
          setOpen(false)
          requestAnimationFrame(() => opener.current?.focus())
        } catch (error) { setAgenticAccess(undefined); throw error }
      }} /> : address ? <div className="wallet-list"><AddressChip address={address} />
        {connectedAgentic && <Button variant="secondary" onClick={() => setShowAgentic(true)}>{copy.renew}</Button>}
        <Button variant="secondary" onClick={() => disconnect.mutate()}>{t.wallet.disconnect}</Button></div>
        : <div className="wallet-list">{connector && available
          ? <Button disabled={connection.isPending} onClick={() => connection.mutate({ connector })}>
            {connection.isPending ? t.wallet.connecting : connector.name}</Button>
          : <p>{t.wallet.unavailable}</p>}
        {agentic && <Button variant="secondary" disabled={connection.isPending} onClick={() => setShowAgentic(true)}>{copy.option}</Button>}
        {connection.isError && <p role="alert">{t.wallet.failure}</p>}</div>}
    </Modal>
  </WalletDialogContext.Provider>
}
