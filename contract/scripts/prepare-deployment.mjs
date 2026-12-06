import { encodeDeployData, getAddress, zeroAddress } from 'viem'
import { readFileSync } from 'node:fs'

const AGENT_ID = getAddress('0x60b9262456de011f7d15a54cdd8c48baaa8b022f')

const [name, ...addresses] = process.argv.slice(2)
const parents = {
  PassportRegistry: [AGENT_ID],
  CredentialHub: ['PassportRegistry'],
  League: ['CredentialHub'],
  Market: ['CredentialHub', 'League'],
  Court: ['Market'],
  Rounds: ['PassportRegistry'],
  TrustGraph: ['PassportRegistry'],
  PolicyVault: [],
  WorkAccess: ['CredentialHub', 'Market'],
  ResearchRegistry: ['Agent ID registry', 'Hypothesis reviewer'],
}
if (!Object.hasOwn(parents, name)) throw new Error(`Choose a contract: ${Object.keys(parents).join(', ')}`)
const args = name === 'PassportRegistry' ? parents[name] : addresses.map(address => getAddress(address))
if (args.length !== parents[name].length || (name === 'PassportRegistry' && addresses.length)) {
  throw new Error(`Expected constructor addresses for ${parents[name].join(', ')}`)
}
if (name === 'ResearchRegistry' && (args[0] !== AGENT_ID || args[1] === zeroAddress)) {
  throw new Error('ResearchRegistry requires the official Agent ID registry and a nonzero reviewer address')
}
const { abi, bytecode } = JSON.parse(readFileSync(new URL(`../artifacts/${name}.json`, import.meta.url), 'utf8'))
const data = encodeDeployData({ abi, bytecode, args })
console.log(JSON.stringify({ chainId: 56, contract: name, constructorArguments: args, value: '0', data }, null, 2))
