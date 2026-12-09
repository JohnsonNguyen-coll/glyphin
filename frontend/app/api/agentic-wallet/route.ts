import { randomBytes } from 'node:crypto'
import { getAddress, parseAbi, type Hex } from 'viem'
import { bsc } from 'viem/chains'
import { z } from 'zod'
import { agenticAccessData, agenticAccessSchema, type AgenticChallenge } from '@/lib/data/agentic-access'
import { nonzeroWallet } from '@/lib/data/catalog-schema'
import { chainReader } from '@/lib/data/catalog-server'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { chatAccessCurrent, chatAccessDuration } from '@/lib/data/research-chat-access'
import { requestOrigin } from '@/lib/data/request-origin'

const cookieName = 'glyphin-agentic-challenge'
const path = '/api/agentic-wallet'
const requestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('prepare'), address: nonzeroWallet }),
  z.object({ action: z.literal('verify'), access: agenticAccessSchema }),
])
const cache = { 'Cache-Control': 'no-store' }
const identityAbi = parseAbi(['function balanceOf(address) view returns (uint256)'])

const binding = ({ address, nonce, expires }: AgenticChallenge) => [address.toLowerCase(), nonce, expires].join('.')
const challengeCookie = (value: string, maxAge: number, secure: boolean) =>
  `${cookieName}=${value}; Path=${path}; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403, headers: cache })
  const raw = await request.text()
  if (raw.length > 6000) return new Response(null, { status: 413, headers: cache })
  let value: unknown
  try { value = JSON.parse(raw) } catch { return new Response(null, { status: 400, headers: cache }) }
  const parsed = requestSchema.safeParse(value)
  if (!parsed.success) return new Response(null, { status: 400, headers: cache })

  try {
    const origin = requestOrigin(request)
    if (request.headers.get('origin') !== origin) return new Response(null, { status: 403, headers: cache })
    const secure = origin.startsWith('https:')
    const body = parsed.data
    const address = getAddress(body.action === 'prepare' ? body.address : body.access.address)
    if (await chainReader.getChainId() !== bsc.id) return new Response(null, { status: 503, headers: cache })
    const balance = await chainReader.readContract({ address: AGENT_ID_REGISTRY,
      abi: identityAbi, functionName: 'balanceOf', args: [address] })
    if (balance === 0n) return new Response(null, { status: 403, headers: cache })

    if (body.action === 'prepare') {
      const challenge = { address, nonce: `0x${randomBytes(32).toString('hex')}` as Hex,
        expires: Math.floor((Date.now() + chatAccessDuration) / 1000) * 1000 }
      return Response.json({ challenge, origin }, { headers: {
        ...cache, 'Set-Cookie': challengeCookie(binding(challenge), chatAccessDuration / 1000, secure),
      } })
    }

    const proof = body.access
    const supplied = request.headers.get('cookie')?.split(';').map(item => item.trim())
      .find(item => item.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
    if (!chatAccessCurrent(proof.expires) || supplied !== binding(proof)
      || !await chainReader.verifyTypedData({ ...agenticAccessData(origin, proof), address, signature: proof.signature }))
      return new Response(null, { status: 403, headers: cache })
    return Response.json({ address }, { headers: { ...cache, 'Set-Cookie': challengeCookie('', 0, secure) } })
  } catch { return new Response(null, { status: 503, headers: cache }) }
}
