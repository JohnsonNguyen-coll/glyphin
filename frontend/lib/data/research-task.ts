import { formatEther, getAddress, isAddress, keccak256, parseAbi, stringToHex, zeroAddress, type Address, type Hex } from 'viem'
import type { PublicClient } from 'viem'
import { bsc } from 'viem/chains'
import { AGENT_ID_REGISTRY } from './network'

export const taskAbi = parseAbi([
  'function agentID() view returns (address)',
  'function createTask(bytes32 briefHash, bool isPublic, address publisher) returns (uint256)',
  'function tasks(uint256) view returns (address owner, address publisher, bytes32 briefHash, bool isPublic, uint64 version)',
  'event TaskCreated(uint256 indexed taskId, address indexed owner, bytes32 briefHash, bool isPublic)',
])

export const researchSources = ['official', 'academic', 'press', 'governance', 'onchain', 'wallets'] as const
export type ResearchSource = typeof researchSources[number]
export type TaskBrief = {
  storyId: string; source: string; question: string; isPublic: boolean;
  sources: ResearchSource[]; publicWallets: Address[];
  // Older briefs include these fields in their on-chain commitment.
  hypothesis?: string; deadline?: string;
}
export type PendingResearchTask = { contract: Address; owner: Address; hash: Hex; digest: Hex; salt: string; brief: TaskBrief }

export function walletAddresses(value: string) {
  const items = value.split(/[\s,]+/).filter(Boolean)
  if (items.length > 10 || items.some(item => !isAddress(item))) return undefined
  return [...new Set(items.map(item => getAddress(item)))]
}

export const taskCommitment = (brief: TaskBrief, salt: string) => keccak256(stringToHex(JSON.stringify([salt, brief])))
export const workspacePath = (id: string, contract: Address) => `/app/research/${id}?contract=${contract}`

export async function quoteTask(client: PublicClient, contract: Address, owner: Address, digest: Hex, isPublic: boolean) {
  const identity = await client.readContract({ address: contract, abi: taskAbi, functionName: 'agentID' })
  if (getAddress(identity) !== AGENT_ID_REGISTRY || client.chain?.id !== bsc.id) throw new Error('Unexpected research registry')
  const args = [digest, isPublic, zeroAddress] as const
  const [gas, price] = await Promise.all([
    client.estimateContractGas({ address: contract, abi: taskAbi, functionName: 'createTask', args, account: owner }),
    client.getGasPrice(),
  ])
  return { args, gas, fee: formatEther(gas * price) + ' BNB' }
}

export function readPendingTask(owner: Address, storyId: string): PendingResearchTask | undefined {
  try {
    const raw = localStorage.getItem(pendingKey(owner, storyId))
    if (!raw) return
    const task = JSON.parse(raw) as PendingResearchTask
    if (task.owner !== owner || !isAddress(task.contract) || !/^0x[0-9a-f]{64}$/i.test(task.hash)
      || task.brief.storyId !== storyId || task.digest !== taskCommitment(task.brief, task.salt)) return
    return task
  } catch { return undefined }
}

function pendingKey(owner: Address, storyId: string) { return `glyphin.research.pending.${owner.toLowerCase()}.${storyId}` }

export function rememberPendingTask(task: PendingResearchTask) {
  try { localStorage.setItem(pendingKey(task.owner, task.brief.storyId), JSON.stringify(task)) }
  catch { /* Receipt tracking continues in memory. */ }
}
export function forgetPendingTask(task: PendingResearchTask) {
  try { localStorage.removeItem(pendingKey(task.owner, task.brief.storyId)) }
  catch { /* Receipt state remains available in memory. */ }
}
