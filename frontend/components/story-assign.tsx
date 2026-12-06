'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useConnection, useSwitchChain } from 'wagmi'
import { bsc } from 'viem/chains'
import type { StoryDetail } from '../../backend/research/news'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useTaskCreation } from '@/lib/data/task-hooks'
import { researchSources, walletAddresses, workspacePath, type ResearchSource, type TaskBrief } from '@/lib/data/research-task'
import { chatStorageKey, queueTaskResearch } from '@/lib/data/research-chat-store'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { t } from '@/locales'
import { researchWorkspace } from '@/locales/research-workspace'
import { useWalletDialog } from '@/components/wallet-dialog'
import { Button, buttonStyles, Card } from '@/components/ui/primitives'
import { Dropdown } from '@/components/ui/dropdown'
import { StoryVoice } from './story-voice'

export function StoryAssign({ story, focusAssignment, initialPrompt, layout = 'story' }: {
  story: Pick<StoryDetail, 'id' | 'title' | 'url'> & Partial<Pick<StoryDetail, 'category'>>; focusAssignment: boolean; initialPrompt?: string; layout?: 'story' | 'inline'
}) {
  const identity = useAgentIdentity()
  const router = useRouter()
  const { address } = useConnection()
  const switchChain = useSwitchChain()
  const showWallet = useWalletDialog()
  const heading = useRef<HTMLHeadingElement>(null)
  const started = useRef('')
  const formId = useId()
  const technology = story.category === 'quantum' || story.category === 'technology'
  const suggested = (technology ? t.story.technologySuggested : t.story.suggested).replace('{title}', story.title).slice(0, 1200)
  const [question, setQuestion] = useState(initialPrompt?.trim().slice(0, 1200) || suggested)
  const [isPublic, setPublic] = useState(false)
  const [sources, setSources] = useState<ResearchSource[]>(technology ? ['official', 'academic'] : ['official', 'governance', 'onchain'])
  const [walletInput, setWalletInput] = useState('')
  const [hypothesis, setHypothesis] = useState('')
  const [deadline, setDeadline] = useState('')
  const [validation, setValidation] = useState('')

  const wantsWallets = sources.includes('wallets')
  const publicWallets = wantsWallets ? walletAddresses(walletInput) : []
  const claim = hypothesis.trim()
  const deadlineDate = deadline ? new Date(deadline + 'T23:59:59') : undefined
  const deadlineValid = !!deadlineDate && Number.isFinite(deadlineDate.valueOf()) && deadlineDate.valueOf() > Date.now()
  const validBrief = !!question.trim() && sources.length > 0 && !!publicWallets && (!wantsWallets || publicWallets.length > 0)
    && (!claim && !deadline || !!claim && deadlineValid)
  const brief: TaskBrief | undefined = validBrief ? {
    storyId: story.id, source: story.url, question: question.trim(), isPublic, sources,
    publicWallets, hypothesis: claim, deadline: deadlineDate?.toISOString() ?? '',
  } : undefined
  const eligible = identity.data?.status === 'held'
  const task = useTaskCreation(story.id, brief, eligible)
  const disabled = task.busy || !!task.pending || !!task.success
  useEffect(() => { if (focusAssignment) heading.current?.focus() }, [focusAssignment])

  useEffect(() => {
    const success = task.success
    if (!success?.localSaved) return
    const key = chatStorageKey(success.owner, success.contract, success.id)
    if (started.current === key) return
    started.current = key
    queueTaskResearch(key)
    router.replace(workspacePath(success.id, success.contract))
  }, [router, task.success])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!question.trim()) { setValidation(t.story.questionRequired); return }
    if (!sources.length) { setValidation(t.story.sourceRequired); return }
    if (!publicWallets || (wantsWallets && !publicWallets.length)) { setValidation(t.story.addressError); return }
    if (!brief) { setValidation(t.story.deadlineError); return }
    setValidation('')
    void task.submit()
  }

  const action = task.success
    ? <Link className={buttonStyles()} href={workspacePath(task.success.id, task.success.contract)}>{t.story.workspace}</Link>
    : task.pending
      ? <a className={buttonStyles({ variant: 'secondary' })} href={`https://bscscan.com/tx/${task.pending.hash}`} target="_blank" rel="noreferrer">{t.common.explorer}</a>
      : !address
        ? <Button onClick={showWallet}>{t.wallet.connect}</Button>
        : identity.isPending
          ? <Button disabled>{t.wallet.checking}</Button>
          : identity.isError
            ? <Button variant="secondary" onClick={() => void identity.refetch()}>{t.common.retry}</Button>
            : !eligible
              ? <a className={buttonStyles()} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>
              : task.wrongChain
                ? <Button disabled={switchChain.isPending} onClick={() => switchChain.mutate({ chainId: bsc.id })}>{t.story.switchNetwork}</Button>
                : <Button form={formId} type="submit" disabled={task.busy || !task.contract}>{task.busy ? t.story.preparing : task.failure ? t.story.retryCreate : t.story.create}</Button>

  return <div className={layout === 'story' ? 'story-assignment' : 'research-inline-assignment'}>
    <Card className="assign-card">
      <h2 id="assign" ref={heading} tabIndex={-1}>{t.story.assign}</h2>
      <p>{t.tracking.assignDetail}</p>
      <p className="assignment-risk">{researchWorkspace.startAfterCreate}</p>
      {!address && <p className="assignment-gate">{t.story.connectGate}</p>}
      {address && identity.data?.status === 'not-held' && <p className="assignment-gate">{t.tracking.gateDetail}</p>}
      {address && identity.isError && <p role="alert">{t.wallet.unknown}</p>}
      {switchChain.isError && <p role="alert">{t.story.networkFailed}</p>}
      {task.success ? <div className="assignment-feedback" role="status"><strong>{t.story.success}</strong>
        {!task.success.localSaved && <p>{t.story.detailsNotSaved}</p>}</div>
        : <form id={formId} className="assign-form" onSubmit={onSubmit}>
          <fieldset className="assign-fields" disabled={disabled} onChange={() => setValidation('')}>
            <label htmlFor={formId + '-question'}>{t.tracking.question}</label>
            <textarea id={formId + '-question'} className="text-input" rows={4} maxLength={1200} value={question} required onChange={event => setQuestion(event.target.value)} />
            <div className="example-prompts" role="group" aria-label={t.story.examples}>
              {(technology ? t.story.technologyPrompts : t.story.prompts).map(prompt => <button key={prompt.label} type="button" className="chip" onClick={() => {
                setValidation('')
                setQuestion(prompt.text.replace('{title}', story.title).slice(0, 1200))
              }}>{prompt.label}</button>)}
            </div>
            <StoryVoice onTranscript={transcript => setQuestion(current => (current === suggested ? transcript : (current + ' ' + transcript).trim()).slice(0, 1200))} />
            <div className="assign-options">
              <div><label htmlFor={formId + '-visibility'}>{t.story.visibility}</label>
                <Dropdown id={formId + '-visibility'} descriptionId={formId + '-visibility-help'} disabled={disabled}
                  value={isPublic ? 'public' : 'private'} onChange={value => { setPublic(value === 'public'); setValidation('') }}
                  options={[{ value: 'private', label: t.story.private }, { value: 'public', label: t.story.public }]} />
                <small id={formId + '-visibility-help'}>{t.story.visibilityHelp}</small>
              </div>
            </div>
            <fieldset className="assign-sources"><legend>{t.story.sources}</legend>
              {researchSources.map(source => <label key={source}><input type="checkbox" checked={sources.includes(source)}
                onChange={event => setSources(previous => event.target.checked ? researchSources.filter(item => item === source || previous.includes(item)) : previous.filter(item => item !== source))} />
                {t.story.sourceLabels[source]}</label>)}
            </fieldset>
            {wantsWallets && <label>{t.story.addresses}<textarea className="text-input" rows={2} maxLength={450} spellCheck={false} autoComplete="off"
              placeholder={t.story.addressPlaceholder} value={walletInput} onChange={event => setWalletInput(event.target.value)} />
              {walletInput.trim() && !publicWallets && <small className="field-error" role="status">{t.story.addressError}</small>}</label>}
            <fieldset className="assign-hypothesis"><legend>{t.story.hypothesis}</legend>
              <p>{t.story.hypothesisHelp}</p>
              <label>{t.story.claim}<input className="text-input" maxLength={240} value={hypothesis} onChange={event => setHypothesis(event.target.value)} /></label>
              <label>{t.story.deadline}<input type="date" className="text-input" value={deadline} onChange={event => setDeadline(event.target.value)} /></label>
            </fieldset>
          </fieldset>
          <div className="assignment-fee"><span>{t.story.fee}</span><strong>{task.fee ?? (task.quoting ? t.story.estimating : t.home.unavailable)}</strong></div>
          {task.registry.isError && <p role="alert">{t.story.registryError} <Button variant="ghost" onClick={() => void task.registry.refetch()}>{t.common.retry}</Button></p>}
          {task.registry.isSuccess && !task.contract && <p>{t.story.registryMissing}</p>}
          {task.feeError && !task.failure && <p role="status">{t.story.feeFailed}</p>}
          {task.busy && <p role="status">{t.story.preparing}</p>}
          {task.pending && <div className="assignment-feedback" role="status"><strong>{t.story.pending}</strong>
            {task.receiptError && <><p>{t.story.stillPending}</p><Button variant="secondary" onClick={task.checkReceipt}>{t.story.checkReceipt}</Button></>}</div>}
          {(validation || task.failure) && <p className="field-error" role="alert">{validation || task.failure}</p>}
        </form>}
      <div className="assign-primary">{action}</div>
      <p className="assignment-risk">{t.footer.disclaimer}</p>
    </Card>
    {layout === 'story' && <div className="story-mobile-cta">{action}</div>}
  </div>
}
