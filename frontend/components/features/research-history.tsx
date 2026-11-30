'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, type Ref } from 'react'
import { useConnection } from 'wagmi'
import { useSavedBriefs } from '@/lib/data/briefs'
import { chatChangeEvent, chatStorageKey, readChat } from '@/lib/data/research-chat-store'
import { workspacePath } from '@/lib/data/research-task'
import { useWalletDialog } from '@/components/wallet-dialog'
import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { PaginatedList } from '@/components/ui/pagination'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { locale, t } from '@/locales'

const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

export function ResearchHistory({ active, searchRef, compact = false }: {
  active?: string; searchRef?: Ref<HTMLInputElement>; compact?: boolean
}) {
  const { address } = useConnection()
  const briefs = useSavedBriefs()
  const connect = useWalletDialog()
  const [search, setSearch] = useState('')
  const [revision, bump] = useState(0)

  useEffect(() => {
    function refresh() { bump(value => value + 1) }
    function refreshStorage(event: StorageEvent) {
      if (event.key?.startsWith('glyphin.chat.')) refresh()
    }
    window.addEventListener(chatChangeEvent, refresh)
    window.addEventListener('storage', refreshStorage)
    return () => { window.removeEventListener(chatChangeEvent, refresh); window.removeEventListener('storage', refreshStorage) }
  }, [])

  const rows = useMemo(() => {
    if (!address || !briefs.data) return []
    return briefs.data.flatMap(record => {
      if (!record.task) return []
      const { id, contract, brief } = record.task
      let label = ''
      let recent = record.createdAt
      let excerpt = ''
      let searchable = ''
      try {
        const chat = readChat(chatStorageKey(address, contract, id))
        const last = chat.messages.at(-1)
        recent = last?.at ?? recent
        excerpt = chat.draft.trim() || last?.text || ''
        label = chat.draft.trim() ? copy.unsent : last?.awaiting ? copy.waiting : ''
        searchable = [chat.draft, ...chat.messages.map(message => message.text)].join(' ').toLowerCase()
      } catch { /* The task link still works when local conversation data is unavailable. */ }
      return [{ id: record.id, title: record.title, href: workspacePath(id, contract), source: brief.source, recent, excerpt, label, searchable }]
    }).sort((a, b) => (Date.parse(b.recent ?? '') || 0) - (Date.parse(a.recent ?? '') || 0))
  }, [address, briefs.data, revision])

  if (briefs.isPending) return <LoadingState />
  if (briefs.isError) return <ErrorState detail={t.common.unexpected} onRetry={() => void briefs.refetch()} />
  if (!address) return <EmptyState title={copy.history} detail={copy.connect}
    action={<Button variant="secondary" onClick={connect}>{t.wallet.connect}</Button>} />
  if (!rows.length) return <EmptyState title={t.sections.research.empty} detail={t.sections.research.detail} />

  const query = search.trim().toLowerCase()
  const filtered = rows.filter(row => [row.title.toLowerCase(), row.source.toLowerCase(), row.searchable].some(value => value.includes(query)))
  return <div className="research-history" data-compact={compact}>
    <div className="research-history-toolbar"><input type="search" className="text-input" value={search} maxLength={160}
      onChange={event => setSearch(event.target.value)} placeholder={copy.search} aria-label={copy.search} ref={searchRef} />
      {!compact && <p>{copy.local}</p>}
    </div>
    {filtered.length ? <PaginatedList key={query} label={copy.history} items={filtered} size={compact ? 4 : 8}>{visible =>
      <ul className="research-history-list">{visible.map(row => <li key={row.id}>
        <Link href={row.href} aria-current={active === row.href ? 'page' : undefined}>
          <span className="research-history-entry">
            <strong>{row.title}</strong>
            {row.excerpt && <span className="research-history-excerpt">{row.label ? row.label + ' · ' : ''}{row.excerpt}</span>}
          </span>
          {row.recent && Number.isFinite(Date.parse(row.recent)) && <time dateTime={row.recent}>{date.format(new Date(row.recent))}</time>}
        </Link>
      </li>)}</ul>}
    </PaginatedList> : <p role="status">{copy.noMatch}</p>}
  </div>
}
