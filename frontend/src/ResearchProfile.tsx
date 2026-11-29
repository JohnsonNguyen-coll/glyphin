import { useState, type FormEvent } from 'react'
import { getAddress, isAddress, type Address, type EIP1193Provider } from 'viem'
import { agentIDBalance } from '../../backend/sdk/index'

function browserWallet() {
  return (window as unknown as { ethereum?: EIP1193Provider }).ethereum
}

export function ResearchProfile() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<{ address: Address; eligible: boolean }>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function checkAddress(readAddress: () => Promise<string>) {
    setBusy(true)
    setMessage('')
    setResult(undefined)
    try {
      const inputAddress = (await readAddress()).trim()
      if (!isAddress(inputAddress)) { setMessage('Enter a valid BNB Chain wallet address.'); return }
      const address = getAddress(inputAddress)
      setInput(address)
      const balance = await agentIDBalance(address)
      setResult({ address, eligible: balance > 0n })
    } catch {
      setMessage('The Agent ID check could not finish. Try again or enter your wallet address directly.')
    } finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void checkAddress(async () => input)
  }

  function connectWallet() {
    const wallet = browserWallet()
    if (!wallet) { setMessage('Use a browser wallet or enter your Agentic Wallet’s public address below.'); return }
    void checkAddress(async () => (await wallet.request({ method: 'eth_requestAccounts' }))[0] ?? '')
  }

  return <section className="rs-wrap rs-desk">
    <header><h1>Profile</h1><p>Check the BNB Chain wallet that holds your Agent ID.</p></header>
    <div className="rs-profile-layout">
      <section className="rs-profile-card" aria-labelledby="agent-identity">
        <p className="rs-kicker">BNB Chain</p>
        <h2 id="agent-identity">Agent ID</h2>
        <p role="status" className="rs-profile-status" data-eligible={result?.eligible}>
          {busy ? 'Checking Agent ID…' : result ? result.eligible ? 'Agent ID verified' : 'No Agent ID found for this wallet' : 'Choose a wallet to check its Agent ID.'}
        </p>
        {result && <a className="rs-profile-address" href={`https://bscscan.com/address/${result.address}`} target="_blank" rel="noreferrer">{result.address}</a>}
      </section>
      <form className="rs-form" onSubmit={submit}>
        <h2>Check your wallet</h2>
        {browserWallet() && <button type="button" className="rs-button rs-primary" onClick={connectWallet} disabled={busy}>Connect browser wallet</button>}
        <label>Public wallet address<input autoComplete="off" value={input} onChange={event => { setInput(event.target.value); setResult(undefined); setMessage('') }}
          placeholder="0x…" required disabled={busy} spellCheck={false} /></label>
        <button type="submit" className="rs-button rs-secondary" disabled={busy}>Check Agent ID</button>
        {message && <p role="status">{message}</p>}
      </form>
    </div>
  </section>
}
