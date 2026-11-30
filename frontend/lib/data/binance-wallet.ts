import type { EIP1193Provider } from 'viem'

export function getBinanceWalletProvider() {
  if (typeof window === 'undefined') return undefined
  const host = window as Window & { binancew3w?: { ethereum?: EIP1193Provider } }
  const provider = host.binancew3w?.ethereum
  return typeof provider?.request === 'function' ? provider : undefined
}
