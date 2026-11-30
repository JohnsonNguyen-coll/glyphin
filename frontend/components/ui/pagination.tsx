'use client'

import { useState, type ReactNode } from 'react'
import { t } from '@/locales'
import { landing } from '@/locales/landing'
import { Button } from './primitives'

export function Pagination({ label, page, total, canAdvance, pending, onChange }: {
  label: string; page: number; total?: number; canAdvance?: boolean; pending?: boolean; onChange: (page: number) => void
}) {
  const current = String(page + 1)
  return <nav className="workspace-pagination" aria-label={t.ui.pagination.replace('{table}', label)}>
    <Button variant="secondary" disabled={page === 0} onClick={() => onChange(page - 1)}>{t.ui.previous}</Button>
    <span aria-live="polite">{total === undefined ? landing.page.replace('{current}', current)
      : t.ui.page.replace('{current}', current).replace('{total}', String(total))}</span>
    <Button variant="secondary" disabled={pending || !(canAdvance ?? (total !== undefined && page + 1 < total))} onClick={() => onChange(page + 1)}>{t.ui.next}</Button>
  </nav>
}

export function PaginatedList<Item>({ label, items, size = 8, children }: {
  label: string; items: readonly Item[]; size?: number; children: (visible: readonly Item[]) => ReactNode;
}) {
  const [current, setCurrent] = useState(0)
  const total = Math.ceil(items.length / size)
  const page = Math.min(current, Math.max(0, total - 1))

  return <>
    {children(items.slice(page * size, (page + 1) * size))}
    {total > 1 && <Pagination label={label} page={page} total={total} onChange={setCurrent} />}
  </>
}
