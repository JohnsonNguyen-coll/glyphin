import { getAddress, isAddress, isHex, keccak256, parseEther, stringToHex, type Address } from 'viem'
import type { Module } from '../../backend/sdk/index.js'

type Field = { label: string; type: 'id' | 'integer' | 'date' | 'text' | 'address' | 'proof' | 'percent' | 'amount' | 'choice' }
export type Action = { title: string; module: Module; method: string; fields: Field[]; payable?: boolean; stake?: boolean }
const id: Field = { label: 'Record ID', type: 'id' }
const project: Field = { label: 'Project ID', type: 'id' }
const proof: Field = { label: 'Evidence', type: 'proof' }
const uri: Field = { label: 'Public profile link', type: 'text' }
const brief: Field = { label: 'Description', type: 'text' }
const date: Field = { label: 'Deadline', type: 'date' }
const address: Field = { label: 'Recipient address', type: 'address' }
const amount: Field = { label: 'Amount in BNB', type: 'amount' }
const yesNo = (label: string): Field => ({ label, type: 'choice' })

export const actions: Record<string, Action[]> = {
  profile: [
    { title: 'Register profile', module: 'PassportRegistry', method: 'register', fields: [uri] },
    { title: 'Update profile', module: 'PassportRegistry', method: 'update', fields: [uri] },
    { title: 'Enter partner workspace', module: 'WorkAccess', method: 'enter', fields: [] },
  ],
  league: [
    { title: 'Submit forecast', module: 'League', method: 'forecast', fields: [id, { label: 'Probability (%)', type: 'percent' }] },
    { title: 'Claim Top Forecaster', module: 'League', method: 'claim', fields: [id] },
  ],
  market: [
    { title: 'Post a brief', module: 'Market', method: 'list', fields: [brief, yesNo('Require Top Forecaster?'), { ...amount, label: 'Budget (BNB)' }], payable: true },
    { title: 'List a service', module: 'Market', method: 'offer', fields: [brief, { ...amount, label: 'Price (BNB)' }, yesNo('Limit each purchase to one invocation?')] },
    { title: 'Purchase service', module: 'Market', method: 'purchase', fields: [id, { ...proof, label: 'Service request' }, amount], payable: true },
    { title: 'Close a service listing', module: 'Market', method: 'closeOffer', fields: [id] },
    { title: 'Accept work', module: 'Market', method: 'accept', fields: [id] },
    { title: 'Deliver work', module: 'Market', method: 'deliver', fields: [id, proof] },
    { title: 'Approve delivery', module: 'Market', method: 'approve', fields: [id] },
    { title: 'Dispute delivery', module: 'Market', method: 'dispute', fields: [id, proof] },
    { title: 'Cancel unfilled brief', module: 'Market', method: 'cancel', fields: [id] },
    { title: 'Refund expired order', module: 'Market', method: 'refund', fields: [id] },
    { title: 'Claim Completed Work', module: 'Market', method: 'claimWork', fields: [id] },
    { title: 'Withdraw escrow credit', module: 'Market', method: 'withdraw', fields: [] },
  ],
  court: [
    { title: 'Add evidence', module: 'Court', method: 'evidence', fields: [id, proof] },
    { title: 'Cast vote', module: 'Court', method: 'vote', fields: [id, yesNo('Who should receive the escrow?')] },
    { title: 'Finalize verdict', module: 'Court', method: 'finalize', fields: [id] },
  ],
  rounds: [
    { title: 'Open a funding round', module: 'Rounds', method: 'open', fields: [date, { ...amount, label: 'Matching pool (BNB)' }], payable: true },
    { title: 'Enter a project', module: 'Rounds', method: 'enter', fields: [id, brief] },
    { title: 'Contribute', module: 'Rounds', method: 'contribute', fields: [id, project, amount], payable: true },
    { title: 'Finalize funding', module: 'Rounds', method: 'finalize', fields: [id] },
    { title: 'Claim project allocation', module: 'Rounds', method: 'claim', fields: [id, project] },
    { title: 'Claim unmatched pool', module: 'Rounds', method: 'claimRefund', fields: [id] },
  ],
  trust: [
    { title: 'Stake a vouch', module: 'TrustGraph', method: 'vouch', fields: [address, proof], stake: true },
    { title: 'Report a vouch', module: 'TrustGraph', method: 'report', fields: [{ ...address, label: 'Endorser address' }, proof] },
    { title: 'Release expired stake', module: 'TrustGraph', method: 'release', fields: [{ ...address, label: 'Endorser address' }, address] },
    { title: 'Execute a slash verdict', module: 'TrustGraph', method: 'enforceSlash', fields: [{ ...address, label: 'Endorser address' }, address] },
    { title: 'Withdraw stake credit', module: 'TrustGraph', method: 'withdraw', fields: [] },
  ],
  policy: [
    { title: 'Set recipient limit', module: 'PolicyVault', method: 'setPolicy', fields: [address, { ...amount, label: 'Spending limit (BNB)' }, { ...date, label: 'Expires on' }] },
    { title: 'Transfer under policy', module: 'PolicyVault', method: 'transferTo', fields: [address, amount], payable: true },
  ],
}

export const privileged: Record<string, { module: Module; role: string; actions: Action[] }> = {
  league: { module: 'League', role: 'curator', actions: [
    { title: 'Open a forecast round', module: 'League', method: 'open', fields: [
      { label: 'Binary question', type: 'text' },
      { label: 'Forecast cutoff', type: 'date' },
      { label: 'Settlement time', type: 'date' },
      { label: 'Oracle window in seconds', type: 'integer' },
      { label: 'Chainlink feed address', type: 'address' },
      { label: 'Threshold in feed units', type: 'integer' },
    ] },
    { title: 'Resolve from the oracle', module: 'League', method: 'resolve', fields: [id, { label: 'Chainlink observation ID', type: 'integer' }] },
  ] },
  trust: { module: 'TrustGraph', role: 'adjudicator', actions: [
    { title: 'Publish abuse verdict', module: 'TrustGraph', method: 'decide', fields: [
      { ...address, label: 'Endorser address' }, address, yesNo('Slash the stake?'), { ...proof, label: 'Decision evidence' },
    ] },
  ] },
}

function parse(field: Field, value: string) {
  const text = value.trim()
  switch (field.type) {
    case 'id':
      if (!/^\d{1,18}$/.test(text) || BigInt(text) === 0n) throw new Error(`${field.label} must be a positive integer`)
      if (field === project && BigInt(text) > 65_535n) throw new Error('Project ID exceeds uint16')
      return field === project ? Number(text) : BigInt(text)
    case 'integer':
      if (!/^\d{1,26}$/.test(text)) throw new Error(`${field.label} must be a nonnegative integer`)
      return BigInt(text)
    case 'address':
      if (!isAddress(text) || BigInt(text) === 0n) throw new Error(`Invalid ${field.label.toLowerCase()}`)
      return getAddress(text) as Address
    case 'proof':
      if (!text) throw new Error('Add a reference or choose a file')
      if (!text.startsWith('0x')) return keccak256(stringToHex(text))
      if (!isHex(text, { strict: true }) || text.length !== 66 || BigInt(text) === 0n) throw new Error('Enter a valid 32-byte hash or a text reference')
      return text
    case 'amount':
      if (!/^\d{1,24}(\.\d{1,18})?$/.test(text)) throw new Error('Use a nonnegative amount with up to 18 decimal places')
      return parseEther(text)
    case 'date': {
      const unix = Date.parse(text)
      if (!Number.isFinite(unix)) throw new Error('Choose a valid date and time')
      return BigInt(Math.floor(unix / 1000))
    }
    case 'percent':
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(text) || Number(text) > 100) throw new Error('Probability must be 0–100%, with up to two decimal places')
      return Math.round(Number(text) * 100)
    case 'choice': return text === 'yes'
    default:
      if (!text || new TextEncoder().encode(text).length > 256) throw new Error('Use 1–256 bytes of public text')
      if (field === uri && !/^(https:\/\/|ipfs:\/\/)/i.test(text)) throw new Error('Use a link beginning with https:// or ipfs://')
      return text
  }
}

export function parseAction(action: Action, form: FormData) {
  const args = action.fields.map((field, index) => parse(field, String(form.get(String(index)) ?? '')))
  const value = action.stake ? parseEther('0.001') : action.payable ? args.pop() as bigint : 0n
  return { args, value }
}
