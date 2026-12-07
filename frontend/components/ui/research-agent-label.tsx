import type { ReactNode } from 'react'

export function ResearchAgentLabel({ children }: { children: ReactNode }) {
  return <strong className="research-agent-label">
    <span className="research-agent-emblem" aria-hidden="true"><span /></span>
    {children}
  </strong>
}
