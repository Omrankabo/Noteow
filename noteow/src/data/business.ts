import { create } from 'zustand'
import { EMPTY_PROFILE, nextNumber, type Base, type Contact, type Deal, type Invoice, type Kind, type Profile } from '../lib/business'
import type { Project } from '../lib/projects'
import { dayKey } from '../lib/dates'
import { storage, type StoredRecord } from './storage'
import { useStore } from './store'

export const uid = () => crypto.randomUUID()
interface Biz {
  contacts: Contact[]; deals: Deal[]; invoices: Invoice[]; projects: Project[]; profile: Profile
  load(): Promise<void>
  receiving?: boolean
  receive(rows: StoredRecord[]): void
  saveContact(c: Contact): void
  saveDeal(d: Deal): void
  saveInvoice(i: Invoice): void
  saveProject(p: Project): void
  saveProfile(p: Profile): void
  newInvoice(from?: { contact?: Contact; deal?: Deal }): Invoice
}

const put = <T extends Base>(list: T[], x: T) => (list.some(y => y.id === x.id) ? list.map(y => (y.id === x.id ? x : y)) : [x, ...list])
const persist = (kind: Kind, x: Base) =>
  storage.saveRecord({ id: x.id, kind, json: JSON.stringify(x), updatedAt: new Date().toISOString() }).catch(e => useStore.setState({ saveError: String(e) }))

export const useBiz = create<Biz>((set, get) => ({
  contacts: [], deals: [], invoices: [], projects: [], profile: EMPTY_PROFILE,
  async load() {
    const rows = await storage.loadRecords()
    const of = <T extends Base>(k: Kind) => rows.filter(r => r.kind === k).map(r => JSON.parse(r.json) as T).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    set({ contacts: of('contact'), deals: of('deal'), invoices: of('invoice'), projects: of('project'), profile: { ...EMPTY_PROFILE, ...of<Profile>('profile')[0] } })
  },
  receive(rows) {
    if (!rows.length) return
    const merge = <T extends Base>(k: Kind, list: T[]) => rows.filter(r => r.kind === k).reduce((l, r) => put(l, JSON.parse(r.json) as T), list)
    const s = get()
    set({ contacts: merge('contact', s.contacts), deals: merge('deal', s.deals), invoices: merge('invoice', s.invoices), projects: merge('project', s.projects), profile: { ...EMPTY_PROFILE, ...merge<Profile>('profile', [s.profile])[0] }, receiving: true })
    set({ receiving: false })
  },
  saveContact(c) { set({ contacts: put(get().contacts, c) }); void persist('contact', c) },
  saveDeal(d) { set({ deals: put(get().deals, d) }); void persist('deal', d) },
  saveInvoice(i) { set({ invoices: put(get().invoices, i) }); void persist('invoice', i) },
  saveProject(p) { set({ projects: put(get().projects, p) }); void persist('project', p) },
  saveProfile(p) { set({ profile: p }); void persist('profile', p) },
  newInvoice({ contact, deal } = {}) {
    const { profile, invoices } = get(), now = new Date(), due = new Date(now)
    due.setDate(due.getDate() + profile.termsDays)
    const inv: Invoice = {
      id: uid(), createdAt: now.toISOString(), number: nextNumber(invoices, now.getFullYear()), contactId: contact?.id, dealId: deal?.id,
      billTo: { name: contact?.name ?? '', company: contact?.company ?? '', address: contact?.address ?? '', email: contact?.email ?? '' },
      issued: dayKey(now), due: dayKey(due), currency: profile.currency, taxRate: profile.taxRate, notes: '', status: 'draft',
      lines: [{ id: uid(), desc: deal?.title ?? '', qty: 1, unitCents: deal?.valueCents ?? 0 }],
    }
    get().saveInvoice(inv)
    return inv
  },
}))
export const live = <T extends Base>(xs: T[]) => xs.filter(x => !x.deletedAt)
