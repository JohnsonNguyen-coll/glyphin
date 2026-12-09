'use client'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import type { Address, Hex } from 'viem'
import { t } from '@/locales'
import { Modal } from '@/components/ui/overlays'
import { AddressChip } from '@/components/ui/address-chip'
import { Button } from '@/components/ui/primitives'
import { CopyableRequest } from '@/components/agentic-wallet-access'
import { hashSchema } from '@/lib/data/catalog-schema'
import { agenticWallet as copy } from '@/locales/agentic-wallet'

export interface TransactionReview {
  action: string; amount: string; contract: Address; network: string; gasEstimate?: string; token?: string; recipient?: Address;
  closeOnSuccess?: boolean; agenticRequest?: string;
}
type Track = (hash: Hex, verify: () => Promise<boolean>) => void
type Operation = { review: TransactionReview; submit: (track: Track, externalHash?: Hex) => Promise<void> }
type Receipt = { hash: Hex; verify: () => Promise<boolean>; status: 'pending' | 'success' | 'failed' | 'unavailable' }

const TxContext = createContext<(review: TransactionReview, submit: Operation['submit']) => void>(() => {})
export const useTransactionConfirmation = () => useContext(TxContext)

export function TransactionProvider({ children }: { children: ReactNode }) {
  const [operation, setOperation] = useState<Operation>()
  const [receipt, setReceipt] = useState<Receipt>()
  const [walletBusy, setWalletBusy] = useState(false)
  const [walletError, setWalletError] = useState(false)
  const active = useRef(false)
  const target = useRef<HTMLElement | null>(null)
  const verifying = useRef<Receipt | null>(null)

  function close() {
    if (walletBusy) return
    verifying.current = null
    setOperation(undefined); setReceipt(undefined)
    requestAnimationFrame(() => target.current?.focus())
  }

  async function verify(item: Receipt) {
    verifying.current = item
    setReceipt(item)
    try {
      const status = await item.verify() ? 'success' : 'failed'
      if (status === 'success' && operation?.review.closeOnSuccess && verifying.current === item) {
        close()
        return
      }
      setReceipt(current => current?.hash === item.hash ? { ...item, status } : current)
    } catch { setReceipt(current => current?.hash === item.hash ? { ...item, status: 'unavailable' } : current) }
  }

  async function confirm(externalHash?: Hex) {
    if (!operation?.review.gasEstimate || active.current || receipt || !!operation.review.agenticRequest !== !!externalHash) return
    active.current = true
    setWalletBusy(true); setWalletError(false)
    let tracked = false
    try {
      await operation.submit((hash, check) => {
        tracked = true
        void verify({ hash, verify: check, status: 'pending' })
      }, externalHash)
      if (!tracked) { setOperation(undefined); requestAnimationFrame(() => target.current?.focus()) }
    } catch { setWalletError(true) }
    finally { setWalletBusy(false); active.current = false }
  }

  return <TxContext.Provider value={(review, submit) => {
    if (operation || active.current) return
    verifying.current = null
    target.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setWalletError(false); setReceipt(undefined); setOperation({ review, submit })
  }}>{children}
    <TxConfirmModal key={operation?.review.agenticRequest} review={operation?.review} walletBusy={walletBusy} walletError={walletError} receipt={receipt}
      onClose={close} onVerify={item => void verify(item)} onConfirm={hash => void confirm(hash)} />
  </TxContext.Provider>
}

function TxConfirmModal({ review, walletBusy, walletError, receipt, onClose, onVerify, onConfirm }: {
  review?: TransactionReview; walletBusy: boolean; walletError: boolean; receipt?: Receipt;
  onClose: () => void; onVerify: (item: Receipt) => void; onConfirm: (hash?: Hex) => void;
}) {
  const [hash, setHash] = useState('')
  const [invalidHash, setInvalidHash] = useState(false)
  return <Modal open={!!review} dismissible={!walletBusy} onOpenChange={open => { if (!open) onClose() }}
    title={review?.action ?? t.tx.title} description={t.tx.description}>
    {review && <><dl className="tx-details">
      <div><dt>{t.tx.amount}</dt><dd>{review.amount}</dd></div>
      {review.token && <div><dt>{t.product.token}</dt><dd>{review.token}</dd></div>}
      <div><dt>{t.tx.contract}</dt><dd><AddressChip address={review.contract} /></dd></div>
      {review.recipient && <div><dt>{t.product.recipient}</dt><dd><AddressChip address={review.recipient} /></dd></div>}
      <div><dt>{t.tx.network}</dt><dd>{review.network}</dd></div>
      <div><dt>{t.tx.gas}</dt><dd>{review.gasEstimate || t.tx.feeMissing}</dd></div>
    </dl>
    <p>{t.product.txWarning}</p>
    {review.agenticRequest && !receipt && <>
      <p>{copy.txHelp}</p>
      <CopyableRequest label={copy.txRequest} value={copy.txPrompt + review.agenticRequest} />
      <label>{copy.txHash}<input className="text-input" value={hash} onChange={event => {
        setHash(event.target.value)
        setInvalidHash(false)
      }} maxLength={66} spellCheck={false} autoComplete="off" disabled={walletBusy} /></label>
      {invalidHash && <p role="alert">{copy.invalidHash}</p>}
    </>}
    {walletError && <p role="alert">{t.tx.failure}</p>}
    {receipt && <section className="assignment-feedback" role="status">
      <strong>{t.product.receipt[receipt.status]}</strong>
      <p><a className="story-link" href={`https://bscscan.com/tx/${receipt.hash}`} target="_blank" rel="noreferrer">{t.common.explorer}</a></p>
    </section>}
    <div className="dialog-actions">
      <Button variant="secondary" disabled={walletBusy} onClick={onClose}>{receipt ? t.common.close : t.common.cancel}</Button>
      {receipt?.status === 'unavailable' && <Button onClick={() => onVerify({ ...receipt, status: 'pending' })}>{t.story.checkReceipt}</Button>}
      {!receipt && <Button disabled={walletBusy || !review.gasEstimate} onClick={() => {
        if (!review.agenticRequest) { onConfirm(); return }
        const parsed = hashSchema.safeParse(hash.trim())
        if (!parsed.success) { setInvalidHash(true); return }
        onConfirm(parsed.data)
      }}>{walletBusy ? t.tx.wait : review.agenticRequest ? copy.verifyTx : t.common.confirm}</Button>}
    </div></>}
  </Modal>
}
