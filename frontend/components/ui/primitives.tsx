'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@/lib/i18n'

export const buttonStyles = cva('button', {
  variants: { variant: { primary: 'button-primary', secondary: 'button-secondary', ghost: 'button-ghost' } },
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

export function Chip({ pressed, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }) {
  return <button {...props} type="button" aria-pressed={pressed} className={cn('chip', className)} />
}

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

export function DataTable<Row>({ label, rows, columns, rowKey }: { label: string; rows: Row[]; columns: Column<Row>[]; rowKey: (row: Row) => string }) {
  const [sort, setSort] = useState<{ key: string; descending: boolean }>()
  const comparator = columns.find(column => column.key === sort?.key)?.compare
  const ordered = comparator ? [...rows].sort((a, b) => comparator(a, b) * (sort?.descending ? -1 : 1)) : rows

  return <div className="data-scroll" tabIndex={0} role="region" aria-label={label}>
    <table><caption className="sr-only">{label}</caption><thead><tr>{columns.map(column => {
      const active = sort?.key === column.key
      const Icon = active ? sort.descending ? ArrowDown : ArrowUp : ArrowUpDown
      return <th key={column.key} scope="col" aria-sort={active ? sort.descending ? 'descending' : 'ascending' : undefined}>
        {column.compare ? <button type="button" onClick={() => setSort({ key: column.key, descending: active ? !sort.descending : false })}>
          {column.label}<Icon size={14} aria-hidden="true" /></button> : column.label}
      </th>
    })}</tr></thead><tbody>{ordered.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody></table>
  </div>
}
