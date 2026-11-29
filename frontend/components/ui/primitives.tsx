'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@/locales'

export const buttonStyles = cva('button', {
  variants: { variant: { primary: 'button-primary', secondary: 'button-secondary', ghost: 'button-ghost', danger: 'button-danger' } },
  defaultVariants: { variant: 'primary' },
})

export function Button({ className, variant, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>) {
  return <button type={type} className={cn(buttonStyles({ variant }), className)} {...props} />
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...props} />
}

export type Tone = 'neutral' | 'positive' | 'caution' | 'negative'

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return <span className="badge" data-tone={tone}>{children}</span>
}

export function FilterPill({ pressed, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }) {
  return <button {...props} type="button" aria-pressed={pressed} className={cn('chip', className)} />
}

export { FilterPill as Chip }

export function StatusDot({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return <span className="status" data-tone={tone}><span aria-hidden="true" />{label}</span>
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton', className)} />
}

export function LoadingState() {
  return <div className="state" role="status"><span className="sr-only">{t.common.loading}</span>
    <Skeleton className="h-6 w-40" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <section className="state"><h2>{title}</h2><p>{detail}</p>{action}</section>
}

export function ErrorState({ title = t.common.error, detail, onRetry }: { title?: string; detail: string; onRetry?: () => void }) {
  return <section className="state" role="alert"><h2>{title}</h2><p>{detail}</p>
    {onRetry && <Button variant="secondary" onClick={onRetry}>{t.common.retry}</Button>}</section>
}

export type Column<Row> = { key: string; label: string; render: (row: Row) => ReactNode; compare?: (a: Row, b: Row) => number }

export function DataTable<Row>({ label, rows, columns, rowKey, pageSize }: {
  label: string; rows: Row[]; columns: Column<Row>[]; rowKey: (row: Row) => string; pageSize?: number;
}) {
  const [sort, setSort] = useState<{ key: string; descending: boolean }>()
  const [page, setPage] = useState(0)
  const comparator = columns.find(column => column.key === sort?.key)?.compare
  const ordered = comparator ? [...rows].sort((a, b) => comparator(a, b) * (sort?.descending ? -1 : 1)) : rows
  const paginate = pageSize !== undefined && Number.isInteger(pageSize) && pageSize > 0
  const pageCount = paginate ? Math.max(1, Math.ceil(ordered.length / pageSize)) : 1
  const current = Math.min(page, pageCount - 1)
  const visible = paginate ? ordered.slice(current * pageSize, (current + 1) * pageSize) : ordered

  return <><div className="data-scroll" tabIndex={0} role="region" aria-label={label}>
    <table><caption className="sr-only">{label}</caption><thead><tr>{columns.map(column => {
      const active = sort?.key === column.key
      const Icon = active ? sort.descending ? ArrowDown : ArrowUp : ArrowUpDown
      return <th key={column.key} scope="col" aria-sort={active ? sort.descending ? 'descending' : 'ascending' : undefined}>
        {column.compare ? <button type="button" onClick={() => { setPage(0); setSort({ key: column.key, descending: active ? !sort.descending : false }) }}>
          {column.label}<Icon size={14} aria-hidden="true" /></button> : column.label}
      </th>
    })}</tr></thead><tbody>{visible.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody></table>
  </div>{pageCount > 1 && <nav className="table-pagination" aria-label={t.ui.pagination.replace('{table}', label)}>
    <span role="status">{t.ui.page.replace('{current}', String(current + 1)).replace('{total}', String(pageCount))}</span>
    <div className="show-controls">
      <Button variant="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>{t.ui.previous}</Button>
      <Button variant="secondary" disabled={current + 1 === pageCount} onClick={() => setPage(current + 1)}>{t.ui.next}</Button>
    </div>
  </nav>}</>
}
