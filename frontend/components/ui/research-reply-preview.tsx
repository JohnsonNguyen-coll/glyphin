import { researchWorkspace as copy } from '@/locales/research-workspace'
import { ResearchAgentLabel } from './research-agent-label'

export function ResearchReplyPreview({ text }: { text?: string }) {
  const writing = !!text

  return <article className="chat-message" data-role="assistant">
    <header>
      <ResearchAgentLabel>{copy.assistant}</ResearchAgentLabel>
      {writing && <span className="research-reply-writing" role="status">{copy.responding}</span>}
    </header>
    {writing ? <p>{text}</p> : <div className="research-reply-loading" role="status">
      <span className="research-reply-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>{copy.researchingReply}</span>
    </div>}
  </article>
}
