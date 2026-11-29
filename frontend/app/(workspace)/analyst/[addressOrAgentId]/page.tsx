import { isAddress, getAddress } from 'viem'
import { notFound } from 'next/navigation'
import { AnalystProfileView } from '@/components/features/analysts'
export default async function AnalystPage({params}:{params:Promise<{addressOrAgentId:string}>}) {
  const {addressOrAgentId}=await params
  if (!isAddress(addressOrAgentId)) notFound()
  return <AnalystProfileView address={getAddress(addressOrAgentId)} />
}
