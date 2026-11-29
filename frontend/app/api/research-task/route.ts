import { getAddress, isAddress, zeroAddress } from 'viem'

export function GET() {
  const value = process.env.GLYPHIN_RESEARCH_REGISTRY
  const address = value && isAddress(value) && getAddress(value) !== zeroAddress ? getAddress(value) : null
  return Response.json({ address })
}
