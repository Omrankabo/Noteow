import { isDesktop } from '../data/storage'

export interface VoiceStatus { ready: boolean; hasProgram: boolean; hasModel: boolean; models: string[]; dir: string }
export interface Transcript { text: string; seconds: number }
export const NOT_INSTALLED = 'voice_not_installed'
export const friendly = (e: unknown) => (String(e) === NOT_INSTALLED ? 'Voice is not set up yet. Open Settings, Voice.' : String(e))

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}
export const voiceStatus = () => call<VoiceStatus>('voice_status')
export const voiceStart = () => call<void>('voice_start')
export const voiceStop = () => call<Transcript>('voice_stop')
export const getLang = async () => ((await call<string | null>('meta_get', { key: 'voice.lang' })) ?? 'auto')
export const setLang = (value: string) => call<void>('meta_set', { key: 'voice.lang', value })

export async function onVoice<T>(event: string, fn: (payload: T) => void): Promise<() => void> {
  if (!isDesktop) return () => {}
  const { listen } = await import('@tauri-apps/api/event')
  return listen<T>(event, e => fn(e.payload))
}
export const getModel = async () => ((await call<string | null>('meta_get', { key: 'voice.model' })) ?? 'base')
export const setModel = (value: string) => call<void>('meta_set', { key: 'voice.model', value })
