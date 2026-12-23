'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { formatEther } from 'viem'
import { arcTestnet } from 'viem/chains'
import { useConfig, useConnection, usePublicClient } from 'wagmi'
import { getConnection, writeContract } from 'wagmi/actions'
import { Gate } from '@/components/features/gate'
import { useTransactionConfirmation } from '@/components/transactions'
import { Button, Card, ErrorState, LoadingState } from '@/components/ui/primitives'
import { useAgentIdentity } from '@/lib/data/hooks'
import { arcIdentityAbi } from '@/lib/data/network'

export default function IdentityPage() {
  return <section className="feature-page">
    <header className="page-heading"><h1>Research identity</h1>
      <p>Activate once to chat with the agent, create tasks, and publish reports on Arc Testnet.</p>
    </header>
    <Gate requires="network"><Activation /></Gate>
  </section>
}

function Activation() {
  const { address } = useConnection()
  const identity = useAgentIdentity()
  const config = useConfig()
  const cache = useQueryClient()
  const client = usePublicClient({ chainId: arcTestnet.id })
  const review = useTransactionConfirmation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function activate() {
    const contract = identity.data?.contract
    if (!address || !contract || !client || busy) return
    setBusy(true)
    setFailed(false)
    try {
      const call = { address: contract, account: address, abi: arcIdentityAbi, functionName: 'activate' } as const
      const [gas, price] = await Promise.all([client.estimateContractGas(call), client.getGasPrice()])
      review({ action: 'Activate research identity', amount: '0', token: 'USDC', contract,
        network: arcTestnet.name, gasEstimate: formatEther(gas * price) + ' USDC' }, async track => {
        const current = getConnection(config)
        if (current.address !== address || current.chainId !== arcTestnet.id) throw new Error('Wallet changed')
        const hash = await writeContract(config, { ...call, chainId: arcTestnet.id })
        track(hash, async () => {
          const receipt = await client.waitForTransactionReceipt({ hash })
          if (receipt.status !== 'success') return false
          await cache.invalidateQueries({ queryKey: ['agent-id', address] })
          return true
        })
      })
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  if (identity.isPending) return <LoadingState />
  if (identity.isError) return <ErrorState detail="Research identity is unavailable on Arc Testnet." onRetry={() => void identity.refetch()} />
  if (identity.data.status === 'held') return <Card><h2>Identity active</h2><p>This wallet can use Glyphin’s research tools.</p></Card>
  return <Card><h2>Activate for this wallet</h2>
    <p>Activation uses testnet USDC for the network fee.</p>
    <div className="show-controls">
      <Button disabled={busy} onClick={() => void activate()}>Review activation</Button>
      <a href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Get testnet USDC</a>
    </div>
    {failed && <p role="alert">Could not estimate the fee. Check your testnet USDC balance and try again.</p>}
  </Card>
}
