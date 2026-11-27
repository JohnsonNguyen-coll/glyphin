import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createPublicClient, http } from 'viem'

const upstream = new URL(process.env.GLYPHIN_FORK_URL || 'https://bsc-rpc.publicnode.com')
if (upstream.protocol !== 'https:') throw new Error('BNB Chain upstream must use HTTPS')
if (await createPublicClient({ transport: http(upstream) }).getChainId() !== 56) {
  throw new Error('Fork upstream must be BNB Smart Chain (56)')
}
const architecture = { x64: 'amd64', arm64: 'arm64' }[process.arch]
const executable = process.platform === 'win32' ? 'anvil.exe' : 'anvil'
const platform = `${process.platform}-${architecture}`
const bundled = fileURLToPath(new URL(`../../node_modules/@foundry-rs/anvil-${platform}/bin/${executable}`, import.meta.url))
const command = existsSync(bundled) ? bundled : 'anvil'
console.log('Starting the BNB Chain fork at http://127.0.0.1:8545 (chain 31337)')
const fork = spawn(command, [
  '--chain-id', '31337', '--hardfork', 'shanghai', '--host', '127.0.0.1', '--port', '8545',
  '--fork-url', upstream.toString(), '--no-storage-caching', '--silent',
], { stdio: 'inherit' })
fork.on('error', error => {
  console.error(error.code === 'ENOENT' ? 'Install the Anvil binary from Foundry or npm for this platform.' : error.message)
  process.exitCode = 1
})
fork.on('exit', (code, signal) => {
  if (code !== null) process.exitCode = code
  else if (signal && signal !== 'SIGINT') process.exitCode = 1
})
