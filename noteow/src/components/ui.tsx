import type { Item } from '../lib/types'
import { SPACES } from '../lib/types'
import { Pic } from './Pictures'
import { labelOf, plain } from '../lib/links'
import { DUE } from '../lib/when'
import { dueLabel, shortDate } from '../lib/dates'

const IC: Record<string, string> = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  board: '<rect x="3" y="4" width="7" height="6"/><rect x="14" y="14" width="7" height="6"/><path d="M10 7c5 0 7.5 2 7.5 7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  projects: '<path d="M6 21V4h12l-2.5 4 2.5 4H6"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
  folder: '<path d="M3 7h6l2 2h10v10H3z"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  contacts: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
  deals: '<rect x="4" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="10" rx="1"/><rect x="16" y="4" width="4" height="13" rx="1"/>',
  invoices: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3"/><path d="M7 14h10v6H7z"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="1"/><circle cx="9" cy="10" r="1.5"/><path d="M5 18l5-5 3 3 2-2 4 4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
}
export function Icon({ name }: { name: keyof typeof IC | string }) {
  return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[name] ?? '' }} />
}
export const colorOf = (space: string) => 'c-' + (SPACES.find(s => s.name === space)?.color ?? 'yellow')
/** The language with more letters decides, so one Arabic name does not turn an English note around, or the reverse. */
const mostlyArabic = (s: string) => { const ar = s.match(/[\u0620-\u064A]/g)?.length ?? 0; return ar > 0 && ar >= (s.match(/[a-z]/gi)?.length ?? 0) }
export const dirProps = (s: string) => (mostlyArabic(s) ? { dir: 'rtl' as const, lang: 'ar' } : { dir: /[a-z]/i.test(s) ? 'ltr' as const : 'auto' as const })
export const PinGlyph = () => (
  <svg viewBox="0 0 18 26" aria-hidden="true"><circle cx="9" cy="6" r="5" fill="currentColor" /><path d="M9 11v11M4 22h10" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
)

export function Check({ done, label, onChange }: { done: boolean; label: string; onChange: () => void }) {
  return <button className="check" role="checkbox" aria-checked={done} aria-label={label} onClick={onChange}>{done && <Icon name="check" />}</button>
}

const DATES = new RegExp(DUE, 'gm')
const preview = (body: string, today: string) => plain(body).replace(DATES, (_, gap: string, d: string, t?: string) => `${gap}(${dueLabel(t ? `${d}T${t}` : d, today)})`).replace(/^- \[x\] /gim, '☑ ').replace(/^- \[ \] /gm, '☐ ')

export function Card({ item, today, onOpen, onMenu }: { item: Item; today: string; onOpen: () => void; onMenu: (el: HTMLElement) => void }) {
  const label = labelOf(item)
  return (
    <article className={`sticky ${colorOf(item.space)}`} onClick={onOpen}>
      {item.pinned && <span className="card-pin" title="Pinned"><PinGlyph /></span>}
      <button className="icon-btn card-menu" aria-label={`More actions for ${label}`} onClick={e => { e.stopPropagation(); onMenu(e.currentTarget) }}><Icon name="dots" /></button>
      {item.images?.[0] && <div className="card-pic"><Pic p={item.images[0]} /></div>}
      {item.title && <h3 {...dirProps(item.title)}><button onClick={e => { e.stopPropagation(); onOpen() }}>{item.title}</button></h3>}
      {item.title
        ? <div className="body" {...dirProps(item.body)}>{preview(item.body, today)}</div>
        : <button className="body" {...dirProps(item.body)} onClick={e => { e.stopPropagation(); onOpen() }}>{preview(item.body, today) || label}</button>}
      <footer><span>{item.space}</span><span className={item.dueAt ? 'due' : ''}>{item.dueAt ? dueLabel(item.dueAt, today) : shortDate(item.createdAt)}</span></footer>
    </article>
  )
}
