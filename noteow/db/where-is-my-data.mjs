// Read-only: prints where Noteow's data is and how much is in it. Never prints note text.
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
const dir = process.env.APPDATA + '/com.noteow.app'
const real = fs.realpathSync.native(dir + '/noteow.db')
const db = new DatabaseSync(dir + '/noteow.db', { readOnly: true })
const n = q => db.prepare(q).get().n
console.log('file      ', real)
console.log('changed   ', fs.statSync(real).mtime.toISOString())
console.log('samples   ', n("select count(*) n from item where id like 'seed-%'"))
console.log('own notes ', n("select count(*) n from item where id not like 'seed-%' and deleted_at is null"))
console.log('text only in title', n("select count(*) n from item where id not like 'seed-%' and deleted_at is null and title<>'' and coalesce(body_md,'')=''"))
console.log('business table', n("select count(*) n from sqlite_master where name='record'") ? 'yes' : 'no')
console.log('voice files', fs.existsSync(dir + '/voice') ? fs.readdirSync(dir + '/voice').filter(f => /whisper-cli|\.bin$/.test(f)).join(', ') || 'folder is empty' : 'no voice folder')
