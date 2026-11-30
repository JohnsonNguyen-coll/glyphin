'use client'
import { AnchorBadge, CitationChip } from '@/components/ui/research-primitives'
import { Badge, Button, Card } from '@/components/ui/primitives'
import { t, locale } from '@/locales'
import type { WorkspaceVersion } from '@/lib/data/workspace-schema'

const formatDate = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'})
export function EvidenceCard({ item, previous, onAsk }: { item: WorkspaceVersion; previous?: WorkspaceVersion; onAsk?: (value: string) => void }) {
  const content = item.content
  const lists = content ? item.version === 1 ? [[t.product.findings,content.findings],[t.product.assumptions,content.assumptions]] as const
    : [[t.product.changed,content.changed],[t.product.stillUnclear,content.unclear]] as const : []
  return <Card className="feature-card evidence-card">
    <div className="section-heading"><h2>{item.version === 1 ? t.product.initial : t.product.update}</h2><time dateTime={item.at}>{formatDate.format(new Date(item.at))}</time></div>
    <div className="show-controls"><Badge>{t.product.version} {item.version}</Badge><AnchorBadge anchor={item} />
      {content?.confidence !== undefined && <Badge>{t.product.confidence} {content.confidence}%</Badge>}</div>
    {content ? <><p>{content.summary}</p>
      {lists.map(([label,items]) => items.length > 0 && <section key={label}><h3>{label}</h3><ul className="story-bullets">
        {items.map((line,index) => <li key={index} className={previous?.content && !previous.content.changed.includes(line) && content.changed.includes(line) ? 'version-diff' : undefined}>{line}</li>)}
      </ul></section>)}
      {!!content.evidence.length && <div className="show-controls" aria-label={t.product.evidence}>
        {content.evidence.map((source,index) => <CitationChip citation={source} key={source.url + index} number={index + 1} />)}
      </div>}
      {!!content.tools?.length && <details><summary>{t.product.activity}</summary><ul>{content.tools.map((tool,index) => <li key={index}>
        {tool.title} {tool.sources.map((source,number) => <CitationChip citation={source} key={source.url + number} number={number + 1} />)}
      </li>)}</ul></details>}
      {onAsk && <Button variant="secondary" onClick={() => onAsk(content.summary)}>{t.product.askUpdate}</Button>}
    </> : item.markdown ? <pre className="source-evidence-preview">{item.markdown}</pre> : <p>{t.product.noEvidence}</p>}
  </Card>
}
