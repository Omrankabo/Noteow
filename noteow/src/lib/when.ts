import { normalize } from './normalize.ts'
import { addDays, dayKey } from './dates.ts'

/** The date of a checklist line, as it is written in the note: "@2026-12-20" or "@2026-12-20 06:00". */
export const DUE = /(^|\s)@(\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))(?:[ T]([01]\d:[0-5]\d|2[0-3]:[0-5]\d))?(?!\S)/
export const stripDue = (s: string) => s.replace(DUE, '').trim()
export const dueMark = (at: string) => '@' + at.replace('T', ' ')

// \b does not know Arabic letters, so words are fenced by "not next to a letter or digit".
const W = (src: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])`, 'u')
const EN_DAYS = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday', AR_DAYS = 'الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت'
const EN_MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'.split('|')
const AR_MON = ['يناير|كانون الثاني', 'فبراير|شباط', 'مارس|اذار', 'ابريل|نيسان', 'مايو|ايار', 'يونيو|حزيران', 'يوليو|تموز', 'اغسطس|اب', 'سبتمبر|ايلول', 'اكتوبر|تشرين الاول', 'نوفمبر|تشرين الثاني', 'ديسمبر|كانون الاول']
const MON = ['(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', ...AR_MON].join('|')
const month = (w: string) => { const e = EN_MON.indexOf(w.slice(0, 3)); return e >= 0 ? e : AR_MON.findIndex(m => m.split('|').includes(w)) }
const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 }
const pad = (n: number) => String(n).padStart(2, '0')

const DAY_PART: [RegExp, string, boolean][] = [ // words, usual time, is it after noon
  [W('morning|صباحا|الصبح|الصباح|ص'), '09:00', false], [W('noon|الظهر|ظهرا'), '12:00', true], [W('afternoon|العصر|عصرا'), '15:00', true],
  [W('evening|tonight|المساء|مساء|المغرب|م'), '18:00', true], [W('الليله|بالليل|ليلا'), '20:00', true],
]

function timeIn(s: string, dated: boolean): string | null {
  const part = DAY_PART.find(([re]) => re.test(s))
  const en = W('(\\d{1,2})(?:[:.](\\d\\d))?\\s*([ap])\\.?m').exec(s)
  const m = en ?? W('(?:at|الساعه)\\s+(\\d{1,2})(?::(\\d\\d))?').exec(s) ?? (dated ? W('(\\d{1,2}):(\\d\\d)').exec(s) : null) ?? W('(\\d{1,2})(?::(\\d\\d))?(?=\\s*(?:صباحا|الصبح|ص|مساء|م|ظهرا|عصرا|ليلا)(?!\\p{L}))').exec(s)
  if (!m) return part && (dated || /tonight|الليله/.test(s)) ? (/tonight/.test(s) ? '20:00' : part[1]) : null
  let h = +m[1]; const min = +(m[2] ?? 0), half = en?.[3]
  if (h > 23 || min > 59 || (half && (h < 1 || h > 12))) return null
  if (half) h = (h % 12) + (half === 'p' ? 12 : 0)
  else if (part && h <= 12) h = part[2] ? (h % 12) + 12 : h % 12
  else if (!part && m[2] === undefined && h >= 1 && h <= 6) h += 12 // "at 3" is an afternoon
  return `${pad(h)}:${pad(min)}`
}

/** Finds a date or time in English or Arabic words. Returns "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm", or null. */
export function whenIn(text: string, now: Date): string | null {
  const s = normalize(text).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))), today = dayKey(now)
  // "May" and "March" are also plain words, so they need their capital.
  const isMonth = (w: string) => !/^(may|march)$/.test(w) || text.includes(w[0].toUpperCase() + w.slice(1))
  let m: RegExpExecArray | null, day: string | null = null

  // "in 2 hours" names a moment, not a day.
  if ((m = W('in (\\d{1,3}|an?|one|two|three) (minute|min|hour|day|week)s?').exec(s))) {
    const n = COUNT[m[1]] ?? +m[1]
    if (/^(min|hour)/.test(m[2])) return moment(now, n * (m[2] === 'hour' ? 60 : 1))
    day = addDays(today, n * (m[2] === 'week' ? 7 : 1))
  } else if ((m = W('بعد (?:(\\d{1,3}) )?(دقيقه|دقايق|دقائق|ساعه|ساعات|ساعتين|يوم|ايام|يومين|اسبوع|اسابيع|اسبوعين)').exec(s))) {
    const u = m[2], n = /تين$|ين$/.test(u) ? 2 : +(m[1] ?? 1)
    if (u.startsWith('دق') || u.startsWith('ساع')) return moment(now, n * (u.startsWith('ساع') ? 60 : 1))
    day = addDays(today, n * (u.startsWith('اس') ? 7 : 1))
  } else if ((m = /(?<!\d)(\d{4}-\d\d-\d\d)(?!\d)/.exec(s)) && dayKey(new Date(m[1] + 'T12:00')) === m[1]) day = m[1]
  else if (W('day after tomorrow|بعد غد|بعد بكره|بعد بكرا').test(s)) day = addDays(today, 2)
  else if (W('tomorrow|غدا|بكره|بكرا').test(s)) day = addDays(today, 1)
  else if (W('today|tonight|اليوم|الليله').test(s)) day = today
  else if (W('next week|الاسبوع (?:القادم|الجاي|المقبل)').test(s)) day = addDays(today, 7)
  else if ((m = W(`(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MON})(?: (\\d{4}))?`).exec(s)) && isMonth(m[2])) day = dated(+m[1], month(m[2]), m[3], now)
  else if ((m = W(`(${MON}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`).exec(s)) && isMonth(m[1])) day = dated(+m[2], month(m[1]), m[3], now)
  else if ((m = W(`(next )?(${EN_DAYS}|${AR_DAYS})(?: (القادم|القادمه|الجاي|الجايه|المقبل|المقبله))?`).exec(s))) {
    const i = Math.max(EN_DAYS.split('|').indexOf(m[2]), AR_DAYS.split('|').indexOf(m[2]))
    day = addDays(today, (i - now.getDay() + 7) % 7 || 7)
  }

  const time = timeIn(s, !!day)
  if (!time) return day
  if (day) return `${day}T${time}`
  return `${time > `${pad(now.getHours())}:${pad(now.getMinutes())}` ? today : addDays(today, 1)}T${time}`
}
function moment(now: Date, minutes: number) { const d = new Date(now.getTime() + minutes * 60_000); return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
/** No year means the next time that day comes round. */
function dated(d: number, m: number, year: string | undefined, now: Date): string | null {
  const on = (y: number) => { const x = new Date(y, m, d); return x.getMonth() === m && d > 0 ? dayKey(x) : null }
  if (year) return on(+year)
  const k = on(now.getFullYear()); return k && k < dayKey(now) ? on(now.getFullYear() + 1) : k
}
