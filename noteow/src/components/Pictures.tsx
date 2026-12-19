import { useEffect, useRef, useState, type ClipboardEvent } from 'react'
import type { Picture } from '../lib/types'
import { isDesktop } from '../data/storage'
import { Icon } from './ui'

// Pictures are files on this laptop, copied to the Noteow folder in Google Drive when signed in.
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const urls = new Map<string, Promise<string>>()
function urlOf(p: Picture): Promise<string> {
  let u = urls.get(p.id)
  if (!u) {
    u = import('@tauri-apps/api/core').then(c => c.invoke<ArrayBuffer>('image_get', { id: p.id, mime: p.mime })).then(b => URL.createObjectURL(new Blob([b], { type: p.mime })))
    urls.set(p.id, u)
    u.catch(() => urls.delete(p.id)) // try again next time it is shown
  }
  return u
}
async function save(f: File): Promise<Picture> {
  const { invoke } = await import('@tauri-apps/api/core')
  return { id: await invoke<string>('image_save', new Uint8Array(await f.arrayBuffer()), { headers: { mime: f.type } }), mime: f.type }
}

export function Pic({ p }: { p: Picture }) {
  const [src, setSrc] = useState(''), [gone, setGone] = useState(false)
  useEffect(() => { let on = true; urlOf(p).then(u => { if (on) setSrc(u) }, () => { if (on) setGone(true) }); return () => { on = false } }, [p])
  return src ? <img src={src} alt="" /> : <span className="pic-wait">{gone ? 'This picture is not on this laptop yet' : 'Loading picture'}</span>
}

export function Pictures({ value, onRemove }: { value: Picture[]; onRemove: (id: string) => void }) {
  return value.length ? <ul className="pics">{value.map((p, i) => <li key={p.id}><Pic p={p} /><button type="button" className="icon-btn" aria-label={`Remove picture ${i + 1}`} title="Remove picture" onClick={() => onRemove(p.id)}><Icon name="x" /></button></li>)}</ul> : null
}

/** A button, plus a paste handler to put on the surrounding box. */
export function useAddPictures(onAdd: (p: Picture[]) => void) {
  const [err, setErr] = useState(''), input = useRef<HTMLInputElement>(null)
  const take = async (files: File[]) => {
    setErr('')
    const ok = files.filter(f => TYPES.includes(f.type))
    if (ok.length < files.length) setErr('Use PNG, JPEG, WebP or GIF pictures.')
    try { const done = []; for (const f of ok) done.push(await save(f)); if (done.length) onAdd(done) } catch (e) { setErr(String(e)) }
  }
  const onPaste = (e: ClipboardEvent) => { const files = [...e.clipboardData.files].filter(f => f.type.startsWith('image/')); if (isDesktop && files.length && !e.clipboardData.types.includes('text/plain')) { e.preventDefault(); void take(files) } }
  const button = isDesktop ? <><input ref={input} type="file" accept={TYPES.join()} multiple hidden onChange={e => { void take([...e.target.files ?? []]); e.target.value = '' }} /><button type="button" className="btn quiet" onClick={() => input.current?.click()}><Icon name="image" />Add picture</button></> : null
  return { onPaste, button, error: err && <p className="late" role="alert">{err}</p> }
}
