export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
export const DOW_FULL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (day: string, n: number) => { const d = parseDay(day); d.setDate(d.getDate() + n); return dayKey(d) }
// Saved timestamps end in Z (UTC); turn them into the local day so late-evening notes keep their date.
export const localDay = (s: string) => (s.endsWith('Z') ? dayKey(new Date(s)) : s.slice(0, 10))
export const parseDay = (s: string) => { const [y, m, d] = localDay(s).split('-').map(Number); return new Date(y, m - 1, d) }
export const longDate = (s: string) => { const d = parseDay(s); return `${DOW_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}` }
export const shortDate = (s: string) => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` }
export const monthKey = (s: string) => localDay(s).slice(0, 7)
export const monthLabel = (k: string) => { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${y}` }
export const hour12 = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'am' : 'pm'}`
export const time12 = (stamp: string) => { const h = +stamp.slice(11, 13), m = stamp.slice(14, 16); return `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'am' : 'pm'}` }
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5)
export const dueLabel = (due: string, today: string) => {
  const day = due.slice(0, 10)
  const rel = day === today ? 'Today' : shortDate(day)
  return due.length > 10 ? `${rel} ${time12(due)}` : rel
}
