import { AGENT_ID_REGISTRY } from './network'
import { t } from '@/lib/i18n'
import type { TransactionReview } from '@/components/transactions'

export const swatches = Object.entries(t.system.colors).map(([variable, label]) => ({ variable, label }))
// The showcase uses the public registry address and never creates or sends a transaction.
export const transactionPreview: TransactionReview = {
  action: t.system.confirm,
  amount: '0 BNB',
  contract: AGENT_ID_REGISTRY,
  network: 'BNB Smart Chain',
  gasEstimate: '21,000',
}
