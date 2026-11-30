'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useConnection } from 'wagmi'
import { useAgentIdentity } from '@/lib/data/hooks'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { t } from '@/locales'
import { useWalletDialog } from '@/components/wallet-dialog'
import { Drawer } from '@/components/ui/overlays'
import { buttonStyles } from '@/components/ui/primitives'

export function useStoryTrack() {
  const router = useRouter()
  const { address } = useConnection()
  const identity = useAgentIdentity()
  const showWallet = useWalletDialog()
  const [gated, setGated] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState(false)
  const pending = useRef(false)
  const opener = useRef<HTMLElement | null>(null)

  async function track(id: string) {
    if (!address) { showWallet(); return }
    if (pending.current) return
    pending.current = true
    setError(false)
    setChecking(true)
    try {
      const status = identity.data ?? (await identity.refetch()).data
      if (!status) { setError(true); return }
      if (status.status === 'not-held') {
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        setGated(true)
      } else router.push(`/app/story/${encodeURIComponent(id)}?assign=1#assign`)
    } finally {
      pending.current = false
      setChecking(false)
    }
  }

  const gate = <Drawer title={t.tracking.gateTitle} description={t.tracking.gateDetail} open={gated} onOpenChange={next => {
    setGated(next)
    if (!next) requestAnimationFrame(() => opener.current?.focus())
  }}><a className={buttonStyles()} href={AGENT_ID_GUIDE} rel="noreferrer" target="_blank">{t.wallet.getId}</a></Drawer>
  return { track, gate, checking, error }
}
