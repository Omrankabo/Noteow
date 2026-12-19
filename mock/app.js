/* Noteow Phase 0 mock. Static data, no backend. Everything here is fake sample content. */
(() => {
const TODAY = '2026-12-18';
const NOW_H = 14, NOW_M = 40;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DOWFULL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const SPACES = { Studies: 'yellow', Work: 'orange', Personal: 'green', Sales: 'blue' };

const IC = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  cork: '<circle cx="6" cy="7" r="2"/><circle cx="18" cy="9" r="2"/><circle cx="10" cy="18" r="2"/><path d="M7.6 8l8.8.8M7 9l2.4 7M16.8 10.6L11.2 16.6"/>',
  tasks: '<path d="M4 7l2 2 3-3.5M4 16l2 2 3-3.5M12 8h8M12 17h8"/>',
  projects: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
  inbox: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  folder: '<path d="M3 7h6l2 2h10v10H3z"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  open: '<path d="M7 17L17 7M9 7h8v8"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const pinGlyph = '<svg viewBox="0 0 18 26" aria-hidden="true"><circle cx="9" cy="6" r="5" fill="currentColor"/><path d="M9 11v11M4 22h10" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';

/* ---------- sample data ---------- */
let items = [
  { id: 1, type: 'task', title: 'Submit statics lab report', body: 'Lab 4. Add the error table before uploading. Checklist is in [[Statics midterm checklist]].', space: 'Studies', pinned: true, tags: ['statics'], created: '2026-12-16', due: '2026-12-18', dueLabel: 'Today 6:00 pm' },
  { id: 2, type: 'task', title: 'Send revised quote', body: 'Drop mobilisation, add traffic control. Needed before the weekend. Context in [[Follow-up: west lot quote]].', space: 'Work', pinned: true, tags: ['quote'], created: '2026-12-17', due: '2026-12-18', dueLabel: 'Today 4:30 pm' },
  { id: 3, type: 'task', title: 'Pick up printer paper', body: 'A4, two reams. The shop closes at 8.', space: 'Personal', pinned: true, tags: ['errand'], created: '2026-12-18', due: '2026-12-18', dueLabel: 'Today 7:30 pm' },
  { id: 4, type: 'voice', title: 'Idea: weekly review on Sundays', body: 'What if the app asked me every Sunday which three notes I have not opened in a month, and what I want to do with each one.', space: 'Studies', pinned: false, tags: [], created: '2026-12-17', source: 'voice', dur: '0:24', lang: 'EN' },
  { id: 5, type: 'note', title: 'قائمة المشتريات', body: 'ورق للطابعة\nقهوة\nشاحن للهاتف', space: 'Personal', pinned: false, tags: [], created: '2026-12-15' },
  { id: 6, type: 'note', title: 'Follow-up: west lot quote', body: 'Site manager asked for two options. Send the cheaper one first and keep the full scope as option B. Call Tuesday if there is no reply.', space: 'Sales', pinned: false, tags: ['quote'], created: '2026-12-12' },
  { id: 7, type: 'checklist', title: 'Statics midterm checklist', body: '', space: 'Studies', pinned: false, tags: ['statics', 'exam'], created: '2026-12-10', lines: [['Free body diagrams', true], ['Moments about a point', true], ['Trusses: method of joints', false], ['Friction problems', false]] },
  { id: 8, type: 'note', title: 'Rust ownership, tutorial 3', body: 'Borrow checker: many & or one &mut, never both. Lifetimes: re-watch from 14:20. See also [[Tutorial: Tauri commands]].', space: 'Studies', pinned: false, tags: ['rust', 'tutorial'], created: '2026-12-05' },
  { id: 9, type: 'note', title: 'Tutorial: Tauri commands', body: 'invoke() from JS maps to a #[tauri::command] fn in Rust. Return Result so errors reach the UI.', space: 'Studies', pinned: false, tags: ['rust', 'tutorial'], created: '2026-11-25' },
  { id: 10, type: 'image', title: 'North corner, site photo', body: 'Peg missing near the kerb. Needs a re-set.', space: 'Work', pinned: false, tags: ['site'], created: '2026-11-28' },
  { id: 11, type: 'note', title: 'Gift ideas for mum', body: 'Good torch for the garden. The tea she liked from the market.', space: 'Personal', pinned: false, tags: [], created: '2026-11-20' },
  { id: 12, type: 'note', title: 'Sheet naming convention', body: 'Project code, date, revision. Example: P123_2026-11-09_rev2', space: 'Work', pinned: false, tags: ['standards'], created: '2026-11-09' },
];
let links = [[1, 7], [2, 6], [8, 9], [4, 9], [6, 10]];
let tasks = [
  { id: 't0', text: 'Statics lecture', date: '2026-12-18', time: '08:00', done: true, space: 'Studies', src: null },
  { id: 't2', text: 'Send revised quote', date: '2026-12-18', time: '16:30', done: false, space: 'Work', src: 2 },
  { id: 't1', text: 'Submit statics lab report', date: '2026-12-18', time: '18:00', done: false, space: 'Studies', src: 1 },
  { id: 't3', text: 'Pick up printer paper', date: '2026-12-18', time: '19:30', done: false, space: 'Personal', src: 3 },
  { id: 't5', text: 'Finish the trusses section', date: '2026-12-19', time: '11:00', done: false, space: 'Studies', src: 7 },
  { id: 't6', text: 'Re-watch lifetimes from 14:20', date: '2026-12-20', time: '15:00', done: false, space: 'Studies', src: 8 },
  { id: 't7', text: 'Pick a Sunday slot for the weekly review', date: '2026-12-20', time: '18:00', done: false, space: 'Studies', src: 4 },
  { id: 't4', text: 'Call the site manager if no reply', date: '2026-12-22', time: '10:00', done: false, space: 'Sales', src: 6 },
  { id: 'u1', text: 'Ask for the revised drawing set', date: null, time: null, done: false, space: 'Sales', src: 6 },
  { id: 'u2', text: 'Find a worked example for trusses', date: null, time: null, done: false, space: 'Studies', src: 7 },
];
let inbox = [4, 5, 10];
const resurfaced = [9, 11, 12];
const projects = {
  sales: { name: 'Sales pipeline', stages: ['Lead', 'Quoted', 'Following up', 'Won'], cards: [
    { t: 'West lot survey', stage: 1, space: 'Sales', who: 'SM', next: 'Send revised quote, today', src: 2 },
    { t: 'Subdivision staking', stage: 0, space: 'Sales', who: 'JP', next: 'Ask about site access', src: null },
    { t: 'Curb layout, phase 2', stage: 2, space: 'Sales', who: 'SM', next: 'Call Tuesday 22 Dec', src: 6 },
    { t: 'Parking lot as-built', stage: 3, space: 'Sales', who: 'AL', next: 'Invoice sent', src: null },
  ] },
  study: { name: 'Statics course', stages: ['To learn', 'Learning', 'Review', 'Done'], cards: [
    { t: 'Trusses: method of joints', stage: 1, space: 'Studies', who: '', next: 'Worked example needed', src: 7 },
    { t: 'Friction problems', stage: 0, space: 'Studies', who: '', next: 'Start Sunday', src: 7 },
    { t: 'Free body diagrams', stage: 3, space: 'Studies', who: '', next: '', src: 7 },
    { t: 'Moments about a point', stage: 2, space: 'Studies', who: '', next: 'Redo problems 4 to 6', src: 7 },
  ] },
};

const S = { sort: 'date', view: 'grid', space: null, stack: 0, sheet: false, sel: TODAY, cal: { y: 2026, m: 11 }, boardKey: 'sales', tab: 'account', triage: 0, expanded: new Set(), readingFont: false };

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isRTL = s => /[\u0600-\u06FF]/.test(s);
const dirOf = s => isRTL(s) ? ' dir="rtl" lang="ar"' : ' dir="auto"';
const byId = id => items.find(i => i.id === +id);
const cls = space => 'c-' + (SPACES[space] || 'yellow');
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysAgo = s => Math.round((parse(TODAY) - parse(s)) / 864e5);
const t12 = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
const hr12 = h => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'am' : 'pm'}`;
const longDate = s => { const d = parse(s); return `${DOWFULL[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const monthKey = s => s.slice(0, 7);
const monthLabel = k => { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const wiki = text => esc(text).replace(/\[\[(.+?)\]\]/g, (_, t) => { const it = items.find(i => i.title === t); return `<span class="wikilink" contenteditable="false" data-act="open" data-id="${it ? it.id : ''}">${t}</span>`; });
const toast = (msg, undo) => {
  const old = $('.toast'); if (old) old.remove();
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = esc(msg) + (undo ? ' <button class="chip" data-act="undo" style="margin-left:8px">Undo</button>' : '');
  document.body.appendChild(el); setTimeout(() => el.remove(), 4200);
};
let lastDeleted = null;

/* ---------- components ---------- */
function card(it, o = {}) {
  const tools = `<div class="card-tools"><button class="icon-btn" data-act="menu" data-id="${it.id}" aria-label="More actions for ${esc(it.title)}">${ic('dots')}</button></div>`;
  const pin = it.pinned ? `<span class="card-pin" title="Pinned">${pinGlyph}</span>` : '';
  if (it.type === 'image') {
    return `<article class="polaroid" tabindex="0" data-act="open" data-id="${it.id}">${it.pinned ? pin : '<span class="tape"></span>'}${tools}
      <div class="photo">photo placeholder</div>
      <div class="cap"><span${dirOf(it.title)}>${esc(it.title)}</span><small>${shortDate(it.created)}</small></div></article>`;
  }
  let body = esc(it.body).replace(/\[\[(.+?)\]\]/g, '$1');
  if (it.type === 'checklist') body = it.lines.map(l => (l[1] ? '☑ ' : '☐ ') + esc(l[0])).join('<br>');
  const due = it.dueLabel ? `<span class="due">${it.dueLabel}</span>` : `<span class="due">${shortDate(it.created)}</span>`;
  const kind = it.type === 'voice' ? `<span class="chip" style="padding:0 8px;background:rgb(0 0 0/.08)">${ic('mic')}${it.dur}</span>` : '';
  return `<article class="sticky ${cls(it.space)}" tabindex="0" data-act="open" data-id="${it.id}">${pin}${tools}
    <h3${dirOf(it.title)}>${esc(it.title)}</h3><div class="body"${dirOf(it.body)}>${body}</div>
    <footer>${kind}<span>${it.space}</span>${due}</footer></article>`;
}
function check(task) {
  return `<button class="check" role="checkbox" aria-checked="${task.done}" aria-label="${esc(task.text)}" data-act="toggle" data-id="${task.id}">${task.done ? ic('check') : ''}</button>`;
}
function timeline(date) {
  const ev = tasks.filter(t => t.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const isToday = date === TODAY;
  const occupied = new Map();
  ev.forEach(e => { const h = +e.time.slice(0, 2); (occupied.get(h) || occupied.set(h, []).get(h)).push(e); });
  if (isToday && !occupied.has(NOW_H)) occupied.set(NOW_H, []);
  let out = '', run = [];
  const flush = () => {
    if (!run.length) return;
    const key = date + run[0];
    const label = `${hr12(run[0])} to ${hr12(run[run.length - 1] + 1).replace(':00', ':00')}`;
    if (S.expanded.has(key)) {
      out += run.map(h => `<div class="tl-row"><div class="tl-time">${hr12(h)}</div><div class="tl-rail"><i></i></div><div class="tl-body" style="color:var(--ink-faint);padding-top:10px">free</div></div>`).join('');
    } else {
      out += `<div class="tl-row"><div class="tl-time">${label.replace(/ to .*/, '')}</div><div class="tl-rail"><i></i></div><div class="tl-body"><button class="tl-fold" data-act="fold" data-key="${key}" aria-expanded="false"><span>${run.length} empty hour${run.length > 1 ? 's' : ''} hidden</span><span>Expand</span></button></div></div>`;
    }
    run = [];
  };
  for (let h = 0; h < 24; h++) {
    if (!occupied.has(h)) { run.push(h); continue; }
    flush();
    const list = occupied.get(h);
    const nowRow = isToday && h === NOW_H ? `<div class="tl-now"><span>Now ${t12(`${NOW_H}:${pad(NOW_M)}`)}</span><i></i><hr></div>` : '';
    const rows = list.map(e => `<div class="tl-row"><div class="tl-time">${t12(e.time)}</div><div class="tl-rail"><i class="${e.done ? 'done' : ''}"></i></div><div class="tl-body"><div class="tl-event ${cls(e.space)}"><div class="t ${e.done ? 'done-text' : ''}">${esc(e.text)}</div><div class="m">${e.space}${e.src && byId(e.src).title !== e.text ? ' · from ' + esc(byId(e.src).title) : ''}</div></div></div></div>`).join('');
    // put the Now marker in time order within the hour
    if (nowRow && list.length) {
      const before = list.filter(e => e.time < `${NOW_H}:${pad(NOW_M)}`), after = list.filter(e => e.time >= `${NOW_H}:${pad(NOW_M)}`);
      const r = a => a.map(e => rows.split('<div class="tl-row">').filter(Boolean).find(p => p.includes(esc(e.text)))).map(p => '<div class="tl-row">' + p).join('');
      out += r(before) + nowRow + r(after);
    } else out += nowRow + rows;
  }
  flush();
  if (!ev.length) out = `<p class="empty" style="padding:8px 0">Nothing planned. ${isToday ? '' : 'Pick a note and give it a date.'}</p>` + out.replace(/<div class="tl-row">.*$/s, '');
  return `<div class="timeline">${out}</div>`;
}
function dateStrip() {
  const start = parse(TODAY); start.setDate(start.getDate() - 3);
  let h = '<div class="date-strip" role="group" aria-label="Choose a day">';
  for (let i = 0; i < 12; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const s = iso(d);
    h += `<button data-act="seldate" data-date="${s}" aria-pressed="${S.sel === s}" class="${s === TODAY ? 'today' : ''}"><span>${DOWFULL[d.getDay()].slice(0, 3)}</span><b>${d.getDate()}</b></button>`;
  }
  return h + '</div>';
}

/* ---------- pages ---------- */
const NAV = [['today', 'Today', 'today'], ['notes', 'Notes', 'notes'], ['calendar', 'Calendar', 'calendar'], ['cork', 'Corkboard', 'cork'], ['tasks', 'Tasks', 'tasks'], ['projects', 'Projects', 'projects'], ['inbox', 'Inbox', 'inbox'], ['settings', 'Settings', 'settings']];

function pageToday() {
  const pinned = items.filter(i => i.pinned && !i.deleted);
  const dueToday = tasks.filter(t => t.date === TODAY);
  const n = pinned.length;
  const stackHtml = n ? pinned.map((it, idx) => {
    const k = (idx - S.stack + n) % n;
    const rot = [-0.8, 0.9, 1.5][Math.min(k, 2)];
    return `<div class="stack-card ${k === 0 ? 'front' : ''}" style="transform:translate(${Math.min(k, 2) * 16}px,${Math.min(k, 2) * 14}px) rotate(${rot}deg);z-index:${10 - k};opacity:${k > 2 ? 0 : 1}">${card(it)}</div>`;
  }).join('') : '<p class="empty">Nothing pinned. Pin a note and it sits here.</p>';
  const sheet = `<section class="sheet" data-open="${S.sheet}" aria-label="Day sheet">
    <button class="sheet-handle" data-act="sheet" aria-expanded="${S.sheet}"><span class="grip"></span><span><b style="font-weight:500">Day sheet</b> <span class="label">· ${dueToday.filter(t => !t.done).length} still to do, ${inbox.length} in inbox</span></span><span class="label" style="display:inline-flex;gap:6px;align-items:center">${S.sheet ? 'Close' : 'Pull up'} ${ic(S.sheet ? 'down' : 'up')}</span></button>
    <div class="sheet-body">
      <section>
        <div class="summary-line"><div><b>${dueToday.filter(t => !t.done).length}</b><span>left today</span></div><div><b>${dueToday.filter(t => t.done).length}</b><span>done</span></div><div><b>${inbox.length}</b><span>in inbox</span></div></div>
        ${dateStrip()}
        <h2 style="margin:8px 0 8px">${longDate(S.sel)}</h2>
        ${timeline(S.sel)}
      </section>
      <section>
        <h2>You wrote these a while ago</h2>
        <ul class="mini-list">${resurfaced.map(id => { const it = byId(id); return `<li><button data-act="open" data-id="${id}" style="text-align:left;flex:1"><span${dirOf(it.title)}>${esc(it.title)}</span><br><span class="label">${daysAgo(it.created)} days ago · ${it.space}</span></button><button class="btn" data-act="open" data-id="${id}">Open</button></li>`; }).join('')}</ul>
        <div class="agent-row"><p>Send today's plan and these notes to an agent. No agent is connected yet.</p><button class="btn" disabled>Send to agent</button></div>
      </section>
    </div></section>`;
  return `<div class="today-grid">
    <div><div class="section-title"><b>Pinned</b><span>${n} on the desk</span></div>
      <div class="stack-wrap">${stackHtml}</div>
      <div class="stack-nav"><button class="icon-btn" data-act="stack" data-d="-1" aria-label="Previous note">${ic('left')}</button><span>${n ? S.stack + 1 : 0} of ${n}</span><button class="icon-btn" data-act="stack" data-d="1" aria-label="Next note">${ic('right')}</button><span class="label">arrow keys also work</span></div></div>
    <div class="today-side"><h2>Due today</h2>
      <ul class="mini-list">${dueToday.map(t => `<li>${check(t)}<span class="${t.done ? 'done-text' : ''}">${esc(t.text)}</span><span class="when">${t12(t.time)}</span></li>`).join('')}</ul>
      <p class="hello" style="margin-top:24px">Now is ${t12(`${NOW_H}:${pad(NOW_M)}`)}. Next up: ${esc((dueToday.find(t => !t.done) || { text: 'nothing' }).text)}.</p></div>
  </div>${sheet}`;
}

function sortItems(list) {
  const f = S.space ? list.filter(i => i.space === S.space) : list;
  const s = [...f];
  if (S.sort === 'date') s.sort((a, b) => b.created.localeCompare(a.created) || b.id - a.id);
  if (S.sort === 'time') s.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  if (S.sort === 'title') s.sort((a, b) => a.title.localeCompare(b.title));
  if (S.sort === 'size') s.sort((a, b) => b.body.length - a.body.length);
  return s;
}
function row(it) {
  return `<div class="list-row ${cls(it.space)}" role="button" tabindex="0" data-act="open" data-id="${it.id}"><span class="sw"></span><span class="t"${dirOf(it.title)}>${esc(it.title)}</span><span class="meta">${it.space}</span><span class="meta hide-sm">${shortDate(it.created)}</span><button class="icon-btn" data-act="menu" data-id="${it.id}" aria-label="More actions for ${esc(it.title)}">${ic('dots')}</button></div>`;
}
function pageNotes() {
  const list = sortItems(items.filter(i => !i.deleted));
  const groups = S.sort === 'date' ? [...new Set(list.map(i => monthKey(i.created)))].map(k => [monthLabel(k), list.filter(i => monthKey(i.created) === k)]) : [['', list]];
  const body = list.length ? groups.map(([label, arr]) => `${label ? `<div class="section-title"><b>${label}</b><span>${arr.length} items</span></div>` : ''}${S.view === 'grid' ? `<div class="grid">${arr.map(i => `<div class="cell">${card(i)}</div>`).join('')}</div>` : `<div class="list">${arr.map(row).join('')}</div>`}`).join('') : '<p class="empty">Nothing in this space yet. Capture with Ctrl+Space.</p>';
  return `<div class="toolbar">
    <div class="chip-row" role="group" aria-label="Sort by">${['date', 'time', 'title', 'size'].map(k => `<button class="chip" data-act="sort" data-k="${k}" aria-pressed="${S.sort === k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    <div class="chip-row" role="group" aria-label="Filter by space"><button class="chip" data-act="space" data-k="" aria-pressed="${!S.space}">All</button>${Object.keys(SPACES).map(s => `<button class="chip" data-act="space" data-k="${s}" aria-pressed="${S.space === s}"><span class="sw" style="background:var(--${SPACES[s]})"></span>${s}</button>`).join('')}</div>
    <span style="flex:1"></span>
    <div class="seg" role="group" aria-label="View"><button data-act="view" data-k="grid" aria-pressed="${S.view === 'grid'}" aria-label="Grid">${ic('grid')}</button><button data-act="view" data-k="list" aria-pressed="${S.view === 'list'}" aria-label="List">${ic('list')}</button></div></div>${body}`;
}

function pageEditor(id) {
  const it = byId(id); if (!it) return '<p class="empty">That item is gone.</p>';
  const out = links.filter(l => l[0] === it.id).map(l => byId(l[1])), back = links.filter(l => l[1] === it.id).map(l => byId(l[0]));
  const its = tasks.filter(t => t.src === it.id);
  let content;
  if (it.type === 'checklist') content = `<div style="margin-top:12px">${it.lines.map((l, i) => `<div class="task-line"><button class="check" role="checkbox" aria-checked="${l[1]}" aria-label="${esc(l[0])}" data-act="line" data-id="${it.id}" data-i="${i}">${l[1] ? ic('check') : ''}</button><span class="${l[1] ? 'done-text' : ''}">${esc(l[0])}</span></div>`).join('')}</div>`;
  else if (it.type === 'image') content = `<div class="polaroid" style="max-width:360px;margin:16px 0"><span class="tape"></span><div class="photo">photo placeholder</div><div class="cap"><span>${esc(it.title)}</span></div></div><div class="note-body" contenteditable="true"${dirOf(it.body)}>${wiki(it.body)}</div>`;
  else content = `<div class="note-body ${S.readingFont ? 'plain' : ''}" contenteditable="true" spellcheck="false"${dirOf(it.body)}>${wiki(it.body)}</div>`;
  const voice = it.type === 'voice' ? `<div class="transcript">${ic('mic')}<span>Voice note · ${it.dur} · ${it.lang} · transcribed on this laptop. The recording was deleted when you confirmed the text.</span></div>` : '';
  return `<div class="editor"><div><article class="sheet-paper ${cls(it.space)}">
      <h2 contenteditable="true" spellcheck="false"${dirOf(it.title)}>${esc(it.title)}</h2>${content}${voice}</article></div>
    <aside>
      <div class="side-block"><h3>Space</h3><div class="chip-row">${Object.keys(SPACES).map(s => `<button class="chip" data-act="setspace" data-id="${it.id}" data-k="${s}" aria-pressed="${it.space === s}"><span class="sw" style="background:var(--${SPACES[s]})"></span>${s}</button>`).join('')}</div></div>
      <div class="side-block"><h3>Tags</h3><div class="chip-row">${it.tags.map(t => `<span class="chip">#${esc(t)}</span>`).join('') || '<span class="label">No tags yet</span>'}<button class="chip" data-act="soon" data-msg="Tag editing is not wired in the mock">${ic('plus')} Add</button></div></div>
      <div class="side-block"><h3>Linked to</h3>${out.map(o => `<button class="side-link" data-act="open" data-id="${o.id}">${ic('link')}<span${dirOf(o.title)}>${esc(o.title)}</span></button>`).join('') || '<span class="label">Nothing yet. Type [[ to link.</span>'}</div>
      <div class="side-block"><h3>Linked from</h3>${back.map(o => `<button class="side-link" data-act="open" data-id="${o.id}">${ic('link')}<span${dirOf(o.title)}>${esc(o.title)}</span></button>`).join('') || '<span class="label">No backlinks</span>'}</div>
      <div class="side-block"><h3>Actions from this note</h3>${its.map(t => `<div class="task-row" style="padding:6px 0">${check(t)}<span class="${t.done ? 'done-text' : ''}">${esc(t.text)}</span></div>`).join('') || '<span class="label">None found</span>'}<button class="btn" style="margin-top:8px" data-act="soon" data-msg="Task extraction runs on save in Phase 5">${ic('tasks')} Find actions</button></div>
      <div class="side-block"><h3>Reading</h3><button class="chip" data-act="reading" aria-pressed="${S.readingFont}">Plain font for long text</button></div>
    </aside></div>`;
}

function pageCalendar() {
  const { y, m } = S.cal;
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
  let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(y, m, 1 - off + i), s = iso(d), out = d.getMonth() !== m;
    if (i >= 35 && out) break;
    const dots = tasks.filter(t => t.date === s).map(t => `<i class="${cls(t.space)}"></i>`).join('');
    cells += `<button class="day ${out ? 'out' : ''} ${s === TODAY ? 'today' : ''} ${s === S.sel ? 'sel' : ''}" data-act="seldate" data-date="${s}" aria-label="${longDate(s)}"><span class="n">${d.getDate()}</span><span class="dots">${dots}</span></button>`;
  }
  const wrote = items.filter(i => i.created === S.sel);
  return `<div class="cal-wrap"><div>
    <div class="cal-head"><b>${MONTHS[m]} ${y}</b><button class="icon-btn" data-act="calnav" data-d="-1" aria-label="Previous month">${ic('left')}</button><button class="btn" data-act="caltoday">Today</button><button class="icon-btn" data-act="calnav" data-d="1" aria-label="Next month">${ic('right')}</button></div>
    <div class="month">${cells}</div></div>
    <div><h2 style="font:500 14px/20px var(--ui);margin-bottom:8px">${longDate(S.sel)}</h2>${timeline(S.sel)}
    <div class="section-title"><b>Written this day</b></div>${wrote.map(i => `<button class="side-link" style="color:var(--ink)" data-act="open" data-id="${i.id}">${ic('notes')}<span${dirOf(i.title)}>${esc(i.title)}</span></button>`).join('') || '<span class="label">No notes</span>'}</div></div>`;
}

function pageCork() {
  const ids = [1, 7, 2, 6, 10, 8, 9, 4];
  const pos = { 1: [3, 5, -1.2], 2: [28, 3, 1], 6: [54, 6, -0.8], 10: [79, 4, 1.4], 7: [8, 48, 0.9], 8: [33, 52, -1.3], 9: [58, 56, 1.1], 4: [80, 46, -0.7] };
  return `<div class="section-title" style="margin-top:0"><b>Corkboard</b><span>${links.length} links between ${ids.length} items. Pin a note to link it.</span></div>
  <div class="cork" id="cork"><svg class="strings" id="strings"></svg>${ids.map(id => { const it = byId(id), p = pos[id]; return `<div class="pol" data-id="${id}" style="left:${p[0]}%;top:${p[1]}%;transform:rotate(${p[2]}deg)">${card({ ...it, pinned: true })}</div>`; }).join('')}
  <span class="hint">Strings show real links. Hover a note to straighten it.</span></div>`;
}
function drawStrings() {
  const cork = $('#cork'), svg = $('#strings'); if (!cork || !svg) return;
  const r = cork.getBoundingClientRect();
  const pt = id => { const el = cork.querySelector(`.pol[data-id="${id}"] .card-pin`); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2 - r.left, b.top + 8 - r.top]; };
  svg.innerHTML = links.map(([a, b]) => { const p = pt(a), q = pt(b); if (!p || !q) return ''; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 + 40; return `<path class="string-path" d="M${p[0]} ${p[1]} Q${mx} ${my} ${q[0]} ${q[1]}"/><circle class="knot" cx="${p[0]}" cy="${p[1]}" r="4"/><circle class="knot" cx="${q[0]}" cy="${q[1]}" r="4"/>`; }).join('');
}

function pageTasks() {
  const sec = (title, list, extra = '') => `<div class="section-title"><b>${title}</b><span>${list.length}</span></div>${list.map(t => `<div class="task-row">${check(t)}<span class="${t.done ? 'done-text' : ''}">${esc(t.text)}</span>${t.date ? `<span class="when">${shortDate(t.date)} ${t12(t.time)}</span>` : `<button class="chip" data-act="soon" data-msg="Date picker is not wired in the mock">Add date</button>`}${t.src ? `<button class="src" data-act="open" data-id="${t.src}">${ic('link')}${esc(byId(t.src).title)}</button>` : ''}</div>`).join('') || '<p class="empty" style="padding:8px 0">Nothing here.</p>'}`;
  const open = tasks.filter(t => !t.done);
  return `<div class="task-cols">${sec('Today', open.filter(t => t.date === TODAY))}${sec('Upcoming', open.filter(t => t.date && t.date > TODAY).sort((a, b) => a.date.localeCompare(b.date)))}${sec('Found in notes, no date yet', open.filter(t => !t.date))}${sec('Done', tasks.filter(t => t.done))}</div>`;
}

function pageProjects() {
  const p = projects[S.boardKey];
  return `<div class="toolbar"><div class="seg" role="group" aria-label="Project"><button data-act="board" data-k="sales" aria-pressed="${S.boardKey === 'sales'}">Sales pipeline</button><button data-act="board" data-k="study" aria-pressed="${S.boardKey === 'study'}">Statics course</button></div><span class="label">Stages come from a template you can change per project.</span></div>
  <div class="board" style="margin-top:20px">${p.stages.map((st, i) => `<div class="col"><h3><span>${st}</span><span>${p.cards.filter(c => c.stage === i).length}</span></h3><div class="stack">${p.cards.filter(c => c.stage === i).map(c => `<div class="pcard ${cls(c.space)}"><span class="t">${c.t}</span><span class="m">${c.who ? `<span class="avatar" title="Assigned contact">${c.who}</span>` : ''}${c.next ? esc(c.next) : ''}</span>${c.src ? `<button class="side-link" style="padding:0;font-size:12px" data-act="open" data-id="${c.src}">${ic('link')}${esc(byId(c.src).title)}</button>` : ''}</div>`).join('')}</div></div>`).join('')}</div>`;
}

function pageInbox() {
  const q = inbox.map(byId).filter(Boolean), it = q[S.triage];
  if (!it) return `<div class="triage"><p class="empty">Nothing waiting. Capture with Ctrl+Space.</p></div>`;
  return `<div class="triage"><p class="progress">${S.triage + 1} of ${q.length} to sort</p><div class="stage">${card(it)}</div>
    <div class="section-title" style="margin-top:0"><b>Where does it live?</b></div>
    <div class="chip-row">${Object.keys(SPACES).map(s => `<button class="chip" data-act="setspace" data-id="${it.id}" data-k="${s}" aria-pressed="${it.space === s}"><span class="sw" style="background:var(--${SPACES[s]})"></span>${s}</button>`).join('')}</div>
    <div class="section-title"><b>Tags</b></div><input class="field" placeholder="Type a tag and press Enter" aria-label="Add a tag">
    <div class="actions" style="margin-top:24px"><button class="btn primary" data-act="triage" data-k="keep">${ic('check')} Sorted</button><button class="btn" data-act="triage" data-k="tasks">${ic('tasks')} Pull out tasks</button><button class="btn" data-act="triage" data-k="skip">Skip for now</button></div></div>`;
}

const TABS = [['account', 'Account & sync'], ['storage', 'Storage'], ['voice', 'Voice'], ['appearance', 'Appearance'], ['spaces', 'Spaces, tags & stages'], ['reminders', 'Reminders'], ['agents', 'Agents (MCP)'], ['export', 'Export'], ['keys', 'Shortcuts']];
const row2 = (t, p, ctl) => `<div class="set-row"><div><div>${t}</div>${p ? `<p>${p}</p>` : ''}</div>${ctl}</div>`;
const tog = (on, dis = '') => `<button class="toggle" role="switch" aria-checked="${on}" ${dis} data-act="tog"></button>`;
function pageSettings() {
  const panes = {
    account: row2('Google account', 'Sign-in opens your browser, then returns here.', '<button class="btn" data-act="soon" data-msg="Sign-in arrives in Phase 3">Sign in</button>') + row2('Sync', 'Notes sync through Firestore. Everything works offline first.', tog(true)) + row2('Last synced', '', '<span class="label">never, mock data</span>'),
    storage: row2('Images folder', 'Photos and attachments go to a Noteow folder in your Google Drive. Only files Noteow made are visible to it.', '<button class="btn" data-act="soon" data-msg="Drive connection arrives in Phase 3">Connect Drive</button>') + row2('Audio', 'Recordings are deleted once you confirm the transcript. They are never uploaded.', tog(true, 'disabled')) + row2('On this laptop', 'Database, search index and cached thumbnails.', '<div class="meter" aria-label="Local use"><i style="width:6%"></i></div>'),
    voice: row2('Language', 'Choose per recording, or let the model decide.', `<div class="seg" role="group" aria-label="Language">${['Auto', 'English', 'Arabic'].map((l, i) => `<button aria-pressed="${i === 0}" data-act="seg">${l}</button>`).join('')}</div>`) + row2('Model', 'Small runs on the processor. Large-turbo is slower to load but better at Arabic and mixed speech.', `<div class="seg" role="group" aria-label="Model"><button aria-pressed="true" data-act="seg">Small · 190 MB</button><button aria-pressed="false" data-act="seg">Large-turbo · GPU</button></div>`) + row2('Push to talk', 'Hold anywhere in Windows to record.', '<span class="kbd">Ctrl Alt Space</span>') + row2('Unload model when idle', 'Frees memory on an 8 GB machine.', '<select class="field" style="width:120px" aria-label="Idle time"><option>5 minutes</option><option>1 minute</option><option>Never</option></select>'),
    appearance: row2('Sticky colours', 'One colour per space.', `<div class="chip-row">${Object.entries(SPACES).map(([n, c]) => `<span class="chip"><span class="sw" style="background:var(--${c})"></span>${n}</span>`).join('')}</div>`) + row2('Density', '', `<div class="seg"><button aria-pressed="true" data-act="seg">Comfortable</button><button aria-pressed="false" data-act="seg">Compact</button></div>`) + row2('Dark mode', 'Planned after the first release.', tog(false, 'disabled')),
    spaces: `<div class="section-title"><b>Spaces</b></div><div class="chip-row">${Object.entries(SPACES).map(([n, c]) => `<span class="chip"><span class="sw" style="background:var(--${c})"></span>${n}</span>`).join('')}<button class="chip" data-act="soon" data-msg="Not wired in the mock">${ic('plus')} New space</button></div><div class="section-title"><b>Stage templates</b></div>${Object.values(projects).map(p => row2(p.name, p.stages.join(' → '), '<button class="btn" data-act="soon" data-msg="Not wired in the mock">Edit</button>')).join('')}`,
    reminders: row2('Desktop notifications', 'A banner when a task is due.', tog(true)) + row2('Daily resurfacing', 'Three older notes in the day sheet each morning.', tog(true)) + row2('Weekly review', 'Sunday evening: empty the inbox, check open actions.', tog(true)),
    agents: `<div class="note-card" style="margin-top:0;border-style:solid;background:var(--paper-raised)"><b style="color:var(--ink);font-weight:500">No agent connected.</b> When you connect one, it runs on this laptop and sees only what you allow. This page is a placeholder in the first release.</div>
      <div class="section-title"><b>Clients</b></div>${['Claude', 'ChatGPT', 'Gemini CLI', 'Custom client'].map(n => `<div class="client-row"><span class="name">${n}</span><span class="state">not connected</span><button class="btn" disabled>Connect</button></div>`).join('')}
      <div class="section-title"><b>What an agent could do later</b></div><p class="label">Every button in the app already calls one named command. A local MCP server would expose the same commands.</p>
      <div class="chip-row" style="margin-top:12px">${['item.create', 'item.search', 'task.list', 'day.summary'].map(c => `<span class="chip">${c}</span>`).join('')}</div>`,
    export: row2('Markdown folder', 'One .md file per item, wikilinks kept, so Obsidian can open it.', '<button class="btn" data-act="soon" data-msg="Export arrives later">Export</button>'),
    keys: `<dl class="kv"><dt>Capture</dt><dd><span class="kbd">Ctrl Space</span></dd><dt>Search</dt><dd><span class="kbd">Ctrl K</span></dd><dt>Push to talk</dt><dd><span class="kbd">Ctrl Alt Space</span> hold</dd><dt>Cycle pinned</dt><dd><span class="kbd">←</span> <span class="kbd">→</span></dd><dt>Close</dt><dd><span class="kbd">Esc</span></dd></dl>`,
  };
  return `<div class="settings"><nav aria-label="Settings sections">${TABS.map(([k, l]) => `<button data-act="tab" data-k="${k}" aria-current="${S.tab === k}">${l}</button>`).join('')}</nav><div><h2 style="font:500 16px/24px var(--ui);margin-bottom:8px">${TABS.find(t => t[0] === S.tab)[1]}</h2>${panes[S.tab]}</div></div>`;
}

/* ---------- router ---------- */
function route() { const h = location.hash.replace(/^#\/?/, '') || 'today'; const [name, arg] = h.split('/'); return { name, arg }; }
function render() {
  const { name, arg } = route();
  const unsorted = inbox.length;
  $('#nav').innerHTML = NAV.map(([k, l, i]) => `<button class="nav-item" data-act="go" data-k="${k}" ${(name === k || (name === 'note' && k === 'notes')) ? 'aria-current="page"' : ''}>${ic(i)}<span class="lbl">${l}</span>${k === 'inbox' && unsorted ? `<span class="count">${unsorted}</span>` : ''}</button>`).join('');
  const n = items.filter(i => !i.deleted).length;
  const titles = {
    today: [longDate(TODAY), `${tasks.filter(t => t.date === TODAY && !t.done).length} left today`], notes: ['Notes', `${n} items`], calendar: ['Calendar', ''], cork: ['Corkboard', ''], tasks: ['Tasks', `${tasks.filter(t => !t.done).length} open`], projects: ['Projects', ''], inbox: ['Inbox', `${unsorted} to sort`], settings: ['Settings', ''], note: [byId(arg) ? byId(arg).type[0].toUpperCase() + byId(arg).type.slice(1) : 'Note', byId(arg) ? `${byId(arg).space} · ${shortDate(byId(arg).created)}` : '']
  };
  const [t, sub] = titles[name] || titles.today;
  $('#topbar').innerHTML = `${name === 'note' ? `<button class="icon-btn" data-act="go" data-k="notes" aria-label="Back to notes">${ic('left')}</button>` : ''}<h1>${t}</h1><span class="sub">${sub}</span><span class="grow"></span><button class="btn" data-act="palette">${ic('search')} Search <span class="kbd">Ctrl K</span></button>`;
  const pages = { today: pageToday, notes: pageNotes, calendar: pageCalendar, cork: pageCork, tasks: pageTasks, projects: pageProjects, inbox: pageInbox, settings: pageSettings, note: () => pageEditor(arg) };
  const v = $('#view'), top = v.scrollTop;
  v.innerHTML = (pages[name] || pageToday)();
  v.style.overflow = name === 'today' ? 'hidden' : 'auto';
  v.scrollTop = top;
  if (name === 'cork') requestAnimationFrame(drawStrings);
}
const go = k => { location.hash = '#/' + k; };
window.addEventListener('hashchange', () => { S.sheet = false; render(); });
window.addEventListener('resize', () => { if (route().name === 'cork') drawStrings(); });

/* ---------- overlays ---------- */
const overlay = () => $('#overlay');
const closeOverlay = () => { overlay().innerHTML = ''; closeMenu(); };
function closeMenu() { const m = $('.menu'); if (m) m.remove(); }
function openMenu(id, btn) {
  closeMenu();
  const it = byId(id), b = btn.getBoundingClientRect();
  const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button role="menuitem" data-act="open" data-id="${id}">${ic('edit')} Edit</button><button role="menuitem" data-act="pin" data-id="${id}">${ic('pin')} ${it.pinned ? 'Unpin' : 'Pin'}</button><button role="menuitem" data-act="movemenu" data-id="${id}">${ic('folder')} Move to space</button><button role="menuitem" data-act="soon" data-msg="Link picker arrives in Phase 4">${ic('link')} Link to…</button><hr><button role="menuitem" class="danger" data-act="del" data-id="${id}">${ic('trash')} Delete</button>`;
  document.body.appendChild(m);
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.min(b.right - w, innerWidth - w - 8) + 'px';
  m.style.top = Math.min(b.bottom + 4, innerHeight - h - 8) + 'px';
  m.querySelector('button').focus();
}
function openCapture() {
  closeOverlay();
  overlay().innerHTML = `<div class="scrim" data-act="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-label="Quick capture">
    <textarea id="cap-text" placeholder="Write it down…" aria-label="Note text"></textarea>
    <div id="cap-voice"></div>
    <div class="chip-row" id="cap-spaces">${Object.keys(SPACES).map((s, i) => `<button class="chip" data-act="capspace" data-k="${s}" aria-pressed="${i === 0}"><span class="sw" style="background:var(--${SPACES[s]})"></span>${s}</button>`).join('')}</div>
    <div class="row"><button class="hold" id="hold" aria-label="Hold to record a voice note">${ic('mic')} Hold to talk</button><button class="btn" data-act="soon" data-msg="Image drop arrives with Drive in Phase 3">${ic('image')} Image</button><span style="flex:1"></span><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="capsave">Save</button></div>
    <p class="label">Voice is transcribed on this laptop. The recording is deleted when you confirm the text.</p></div></div>`;
  $('#cap-text').focus();
  const hold = $('#hold'); let timer, rec = false;
  const start = e => { e.preventDefault(); if (rec) return; rec = true; hold.dataset.rec = 'true'; hold.lastChild.textContent = ' Recording… release to stop'; $('#cap-voice').innerHTML = `<div class="level" aria-hidden="true">${'<i></i>'.repeat(28)}</div>`; timer = setInterval(() => document.querySelectorAll('.level i').forEach(i => i.style.height = (4 + Math.random() * 20) + 'px'), 90); };
  const stop = () => { if (!rec) return; rec = false; clearInterval(timer); hold.dataset.rec = 'false'; hold.lastChild.textContent = ' Hold to talk'; $('#cap-voice').innerHTML = `<div class="transcript-box" contenteditable="true" spellcheck="false">Remind me to call the site manager on Tuesday and ask for the revised drawing set.</div><div class="row" style="margin-top:8px"><span class="label">Transcribed locally in 3.1 s. Fix anything, then confirm.</span><span style="flex:1"></span><button class="btn" data-act="voicediscard">Discard</button><button class="btn primary" data-act="voiceok">Confirm</button></div>`; };
  hold.addEventListener('mousedown', start); hold.addEventListener('touchstart', start, { passive: false });
  addEventListener('mouseup', stop); hold.addEventListener('touchend', stop);
  hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') start(e); }); hold.addEventListener('keyup', stop);
}
let capSpace = 'Studies';
function openPalette() {
  closeOverlay();
  overlay().innerHTML = `<div class="scrim" data-act="scrim"><div class="dialog palette" role="dialog" aria-modal="true" aria-label="Search"><input id="pal" placeholder="Search notes, tasks, pages…" aria-label="Search" autocomplete="off"><ul id="pal-list"></ul></div></div>`;
  const input = $('#pal'); input.focus();
  const fill = () => {
    const q = input.value.toLowerCase();
    const hits = [...NAV.map(([k, l]) => ({ label: l, meta: 'page', go: k, space: null })), ...items.filter(i => !i.deleted).map(i => ({ label: i.title, meta: i.space, go: 'note/' + i.id, space: i.space }))].filter(h => (h.label + h.meta).toLowerCase().includes(q) || (h.go.startsWith('note/') && byId(h.go.split('/')[1]).body.toLowerCase().includes(q))).slice(0, 8);
    $('#pal-list').innerHTML = hits.map((h, i) => `<li><button class="${i === 0 ? 'hl' : ''}" data-act="palgo" data-k="${h.go}"><span class="sw ${h.space ? cls(h.space) : ''}" ${h.space ? '' : 'style="background:var(--ink-faint)"'}></span><span${dirOf(h.label)}>${esc(h.label)}</span><span class="meta">${h.meta}</span></button></li>`).join('') || '<li style="padding:12px;color:var(--ink-soft)">Nothing matches.</li>';
  };
  input.addEventListener('input', fill); fill();
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('#pal-list button'); if (b) b.click(); } });
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const m = $('.menu'); if (m && !m.contains(e.target) && !e.target.closest('[data-act="menu"]')) closeMenu();
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id, k = el.dataset.k;
  if (a === 'scrim') { if (e.target === el) closeOverlay(); return; }
  switch (a) {
    case 'go': go(k); break;
    case 'open': if (id) { closeOverlay(); go('note/' + id); } break;
    case 'menu': e.stopPropagation(); openMenu(id, el); break;
    case 'pin': { const it = byId(id); it.pinned = !it.pinned; closeMenu(); render(); toast(it.pinned ? 'Pinned. It now sits on Today.' : 'Unpinned.'); break; }
    case 'del': { const it = byId(id); it.deleted = true; lastDeleted = it; inbox = inbox.filter(x => x !== it.id); closeMenu(); S.stack = 0; if (route().name === 'note') go('notes'); else render(); toast(`Deleted "${it.title}".`, true); break; }
    case 'undo': if (lastDeleted) { lastDeleted.deleted = false; lastDeleted = null; render(); toast('Restored.'); } break;
    case 'movemenu': { const it = byId(id), m2 = $('.menu'); m2.innerHTML = Object.keys(SPACES).map(s => `<button role="menuitem" data-act="setspace" data-id="${id}" data-k="${s}"><span class="sw" style="width:10px;height:10px;border-radius:2px;background:var(--${SPACES[s]})"></span>${s}${it.space === s ? ' ✓' : ''}</button>`).join(''); break; }
    case 'setspace': { byId(id).space = k; closeMenu(); render(); break; }
    case 'soon': closeMenu(); toast(el.dataset.msg || 'Not wired in the mock'); break;
    case 'toggle': { const t = tasks.find(x => x.id === id); t.done = !t.done; render(); break; }
    case 'line': { const it = byId(id); it.lines[+el.dataset.i][1] = !it.lines[+el.dataset.i][1]; render(); break; }
    case 'sheet': S.sheet = !S.sheet; render(); break;
    case 'stack': { const n = items.filter(i => i.pinned && !i.deleted).length; S.stack = (S.stack + +el.dataset.d + n) % (n || 1); render(); break; }
    case 'seldate': S.sel = el.dataset.date; render(); break;
    case 'fold': S.expanded.add(el.dataset.key); render(); break;
    case 'sort': S.sort = k; render(); break;
    case 'space': S.space = k || null; render(); break;
    case 'view': S.view = k; render(); break;
    case 'calnav': { const d = new Date(S.cal.y, S.cal.m + +el.dataset.d, 1); S.cal = { y: d.getFullYear(), m: d.getMonth() }; render(); break; }
    case 'caltoday': S.cal = { y: 2026, m: 11 }; S.sel = TODAY; render(); break;
    case 'board': S.boardKey = k; render(); break;
    case 'tab': S.tab = k; render(); break;
    case 'tog': el.setAttribute('aria-checked', el.getAttribute('aria-checked') !== 'true'); break;
    case 'seg': el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); break;
    case 'reading': S.readingFont = !S.readingFont; render(); break;
    case 'triage': { const q = inbox.map(byId); const it = q[S.triage]; if (k === 'skip') S.triage = (S.triage + 1) % q.length; else { if (k === 'tasks') toast('Two tasks pulled out. See Tasks.'); inbox = inbox.filter(x => x !== it.id); S.triage = 0; } render(); break; }
    case 'capture': openCapture(); break;
    case 'close': closeOverlay(); break;
    case 'capspace': capSpace = k; document.querySelectorAll('#cap-spaces .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.k === k)); break;
    case 'capsave': { const txt = $('#cap-text').value.trim(); if (!txt) { toast('Write something first.'); break; } const [first, ...rest] = txt.split('\n'); items.unshift({ id: Date.now(), type: 'note', title: first.slice(0, 60), body: rest.join('\n') || first, space: capSpace, pinned: false, tags: [], created: TODAY }); closeOverlay(); inbox.push(items[0].id); render(); toast('Saved to your inbox.'); break; }
    case 'voiceok': { const txt = $('.transcript-box').textContent; items.unshift({ id: Date.now(), type: 'voice', title: txt.split(/[.,]/)[0].slice(0, 50), body: txt, space: capSpace, pinned: false, tags: [], created: TODAY, dur: '0:06', lang: 'EN' }); inbox.push(items[0].id); closeOverlay(); render(); toast('Saved. The recording was deleted.'); break; }
    case 'voicediscard': $('#cap-voice').innerHTML = ''; break;
    case 'palette': openPalette(); break;
    case 'palgo': closeOverlay(); go(k); break;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeOverlay(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
  if (e.ctrlKey && e.code === 'Space') { e.preventDefault(); openCapture(); return; }
  if (route().name === 'today' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !overlay().innerHTML) {
    const n = items.filter(i => i.pinned && !i.deleted).length;
    if (e.key === 'ArrowRight') { S.stack = (S.stack + 1) % (n || 1); render(); }
    if (e.key === 'ArrowLeft') { S.stack = (S.stack - 1 + n) % (n || 1); render(); }
  }
  if (e.key === 'Enter' && e.target.matches('[data-act="open"][tabindex]')) e.target.click();
});
render();
})();
