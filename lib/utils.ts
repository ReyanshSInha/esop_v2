import { format, parseISO, isAfter, isBefore } from 'date-fns'

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n)
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '—'
  try { return format(parseISO(date), 'dd MMM yyyy') } catch { return date }
}

export function formatDateShort(date: string | null | undefined): string {
  if (!date) return '—'
  try { return format(parseISO(date), 'dd/MM/yy') } catch { return date }
}

export function pct(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 100)
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}

export function getVestingStats(events: { options_count: number; status: string }[]) {
  const total = events.reduce((s, e) => s + e.options_count, 0)
  const vested = events.filter(e => e.status === 'vested').reduce((s, e) => s + e.options_count, 0)
  const lapsed = events.filter(e => e.status === 'lapsed').reduce((s, e) => s + e.options_count, 0)
  const unvested = total - vested - lapsed
  return { total, vested, lapsed, unvested, pct: pct(vested, total) }
}
