'use client'

import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import type { Address } from 'viem'
import { t } from '@/lib/i18n'
import { Modal } from '@/components/ui/overlays'
import { Button } from '@/components/ui/primitives'

export interface TransactionReview {
  action: string
  amount: string
  contract: Address
  network: string
  gasEstimate?: string
}

export function TxConfirmModal({ review, busy, error, onCancel, onConfirm }: {
  review?: TransactionReview; busy: boolean; error?: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return <Modal open={!!review} onOpenChange={open => { if (!open && !busy) onCancel() }} dismissible={!busy} title={t.tx.title} description={t.tx.description}>
    {review && <><strong>{review.action}</strong><dl className="tx-details">
      <div><dt>{t.tx.amount}</dt><dd>{review.amount}</dd></div><div><dt>{t.tx.contract}</dt><dd>{review.contract}</dd></div>
      <div><dt>{t.tx.network}</dt><dd>{review.network}</dd></div><div><dt>{t.tx.gas}</dt><dd>{review.gasEstimate || t.tx.feeMissing}</dd></div>
    </dl>{error && <p role="alert">{t.tx.failure}</p>}
    <div className="dialog-actions"><Button variant="secondary" disabled={busy} onClick={onCancel}>{t.common.cancel}</Button>
      <Button disabled={busy || !review.gasEstimate} onClick={onConfirm}>{busy ? t.tx.wait : t.common.confirm}</Button></div></>}
  </Modal>
}

const TxContext = createContext<(review: TransactionReview, onConfirm: () => Promise<void>) => void>(() => {})
export const useTransactionConfirmation = () => useContext(TxContext)

export function TransactionProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ review: TransactionReview; continueInWallet: () => Promise<void> }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const active = useRef(false)
  const returnFocus = useRef<HTMLElement | null>(null)

  function dismiss() { setPending(undefined); requestAnimationFrame(() => returnFocus.current?.focus()) }

  async function confirm() {
    if (!pending?.review.gasEstimate || active.current) return
    active.current = true
    setBusy(true)
    setError(false)
    try { await pending.continueInWallet(); dismiss() }
    catch { setError(true) }
    finally { setBusy(false); active.current = false }
  }

  return <TxContext.Provider value={(review, continueInWallet) => {
    if (pending || active.current) return
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setError(false)
    setPending({ review, continueInWallet })
  }}>{children}
    <TxConfirmModal review={pending?.review} busy={busy} error={error} onCancel={dismiss} onConfirm={() => void confirm()} />
  </TxContext.Provider>
}
