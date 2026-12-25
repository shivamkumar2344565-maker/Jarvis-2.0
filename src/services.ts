import type { JarvisProps } from './jarvis'

/** The AI services, reached through server.mjs. Switch each one on in .env. */
const post = async (path: string, body: string | Blob) => {
  const r = await fetch(path, { method: 'POST', body })
  if (!r.ok) throw new Error(`${path} answered ${r.status}`)
  return r
}
const on = (flag: unknown) => flag === 'on'

export const services: Pick<JarvisProps, 'onAsk' | 'onSpeak' | 'onTranscribe'> = {
  onAsk: on(import.meta.env.VITE_LLM) ? async (question) => (await post('/api/ask', question)).text() : undefined,
  onSpeak: on(import.meta.env.VITE_TTS) ? async (text) => (await post('/api/speak', text)).blob() : undefined,
  onTranscribe: on(import.meta.env.VITE_STT) ? async (audio) => (await post('/api/transcribe', audio)).text() : undefined,
}
