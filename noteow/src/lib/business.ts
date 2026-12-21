// Contacts, deals and invoices. Money is always whole cents so totals never drift.
export type Kind = 'contact' | 'deal' | 'invoice' | 'profile' | 'project'
export interface Base { id: string; createdAt: string; deletedAt?: string }

export const ROLES = ['Client', 'Lead', 'Supplier', 'Teammate', 'Other'] as const
export interface Contact extends Base { name: string; company: string; email: string; phone: string; address: string; role: (typeof ROLES)[number]; notes: string }

export const STAGES = ['Lead', 'Quoted', 'Following up', 'Won', 'Lost'] as const
export type Stage = (typeof STAGES)[number]
export interface Deal extends Base { title: string; contactId?: string; stage: Stage; valueCents: number; next: string; nextDate?: string }

export interface Line { id: string; desc: string; qty: number; unitCents: number }
export interface BillTo { name: string; company: string; address: string; email: string }
export interface Invoice extends Base {
  number: string; contactId?: string; dealId?: string; billTo: BillTo
  issued: string; due: string; currency: string; lines: Line[]; taxRate: number; notes: string
  status: 'draft' | 'sent' | 'paid'
}
export interface Profile extends Base { name: string; address: string; email: string; phone: string; taxId: string; payment: string; currency: string; taxRate: number; termsDays: number }

export const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'JOD', 'EGP']
export const EMPTY_PROFILE: Profile = { id: 'profile', createdAt: '', name: '', address: '', email: '', phone: '', taxId: '', payment: '', currency: 'USD', taxRate: 0, termsDays: 30 }

const digits = (currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
/** Amounts are stored in the currency's smallest unit (cents; fils for JOD, which has three decimals). */
export const unitScale = (currency: string) => 10 ** digits(currency)
export const money = (amount: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / unitScale(currency))

/** "1,250.50" → 125050. Returns null when it is not a number. */
export function parseMoney(text: string, currency: string): number | null {
  const n = Number(text.replace(/[,\s]/g, ''))
  return text.trim() && Number.isFinite(n) ? Math.round(n * unitScale(currency)) : null
}

export const lineTotal = (l: Line) => Math.round(+(l.qty * l.unitCents).toFixed(4))
export function totals(inv: Pick<Invoice, 'lines' | 'taxRate'>) {
  const subtotal = inv.lines.reduce((s, l) => s + lineTotal(l), 0)
  const tax = Math.round(+((subtotal * inv.taxRate) / 100).toFixed(4))
  return { subtotal, tax, total: subtotal + tax }
}

/** Next number for the year, continuing from the highest one used, deleted invoices included. */
export function nextNumber(existing: { number: string }[], year: number): string {
  const used = existing.map(i => i.number.match(new RegExp(`^INV-${year}-(\\d+)$`))).filter(m => m !== null).map(m => Number(m[1]))
  return `INV-${year}-${String(Math.max(0, ...used) + 1).padStart(3, '0')}`
}
export const statusOf = (inv: Invoice, today: string) => (inv.status === 'sent' && inv.due < today ? 'overdue' : inv.status)
export const contactLabel = (c: { name: string; company: string }) => c.name || c.company || 'Unnamed contact'
