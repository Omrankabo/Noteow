import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { normalize } from '../src/lib/normalize.ts';
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const now = '2026-12-18T10:00:00Z';
const add = (id, title, body, space) => {
  db.prepare('INSERT INTO item(id,type,title,body_md,space_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(id, 'note', title, body, space, now, now);
  db.prepare('INSERT INTO item_search(item_id,title,body) VALUES (?,?,?)').run(id, normalize(title), normalize(body));
};
add('a', 'Rust ownership', 'Borrow checker: many & or one &mut', 'studies');
add('b', 'قائمة المشتريات', 'ورق للطابعة\nقهوة\nشاحن', 'personal');
add('c', 'Tashkeel', 'قَهْوَة طازجة', 'personal');
const q = s => db.prepare('SELECT item_id FROM item_search WHERE item_search MATCH ?').all('"' + normalize(s) + '"*').map(r => r.item_id).sort();
const r = { english: q('Borrow'), arabicPlain: q('قهوة'), arabicMarks: q('قَهْوَة'), alefVariant: q('المشتريات'), none: q('zzz'), spaces: db.prepare('SELECT count(*) n FROM space').get().n };
console.log(JSON.stringify(r));
const expect = { english: ['a'], arabicPlain: ['b', 'c'], arabicMarks: ['b', 'c'], alefVariant: ['b'], none: [], spaces: 4 };
if (JSON.stringify(r) !== JSON.stringify(expect)) { console.error('FAIL, expected', JSON.stringify(expect)); process.exit(1); }
console.log('schema + search OK');
