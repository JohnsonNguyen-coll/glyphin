import { ARC_USDC } from './network'
import { t } from '@/locales'
import type { TransactionReview } from '@/components/transactions'

export const swatches = Object.entries(t.system.colors).map(([variable, label]) => ({ variable, label }))
// The showcase uses the public registry address and never creates or sends a transaction.
export const transactionPreview: TransactionReview = {
  action: t.system.confirm,
  amount: '0 USDC',
  contract: ARC_USDC,
  network: 'Arc Testnet',
  gasEstimate: '21,000',
}
