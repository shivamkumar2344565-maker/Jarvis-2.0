// A small server between the page and your AI services, so that your keys never reach the browser.
//   npm run server      (reads .env, needs Node 20.6 or newer)
import { createServer } from 'node:http'

const env = process.env
const PORT = Number(env.PORT ?? 8787)
const PROMPT = `You are Jarvis, a calm and friendly assistant in a control room. Answer in one or two short, spoken sentences, without lists or formatting.`

const call = async (service, path, body, headers = {}) => {
  const url = env[`${service}_URL`]
  if (!url || !env[`${service}_MODEL`]) throw new Error(`Set ${service}_URL, ${service}_KEY and ${service}_MODEL in .env`)
  const r = await fetch(url.replace(/\/$/, '') + path, { method: 'POST', headers: { Authorization: `Bearer ${env[`${service}_KEY`] ?? ''}`, ...headers }, body })
  if (!r.ok) throw new Error(`${service} answered ${r.status}: ${(await r.text()).slice(0, 300)}`)
  return r
}
const json = { 'Content-Type': 'application/json' }

const routes = {
  // question (text) → answer (text)
  async '/api/ask'(body) {
    const messages = [{ role: 'system', content: PROMPT }, { role: 'user', content: body.toString() }]
    const r = await call('LLM', '/chat/completions', JSON.stringify({ model: env.LLM_MODEL, messages }), json)
    return ['text/plain; charset=utf-8', (await r.json()).choices[0].message.content]
  },
  // sentence (text) → sound
  async '/api/speak'(body) {
    const r = await call('TTS', '/audio/speech', JSON.stringify({ model: env.TTS_MODEL, voice: env.TTS_VOICE, input: body.toString() }), json)
    return [r.headers.get('content-type') ?? 'audio/mpeg', Buffer.from(await r.arrayBuffer())]
  },
  // sound → words (text)
  async '/api/transcribe'(body, type) {
    const form = new FormData()
    form.append('file', new Blob([body], { type }), type.includes('mp4') ? 'speech.mp4' : 'speech.webm')
    form.append('model', env.STT_MODEL ?? '')
    const r = await call('STT', '/audio/transcriptions', form)
    return ['text/plain; charset=utf-8', (await r.json()).text]
  },
}

createServer(async (req, res) => {
  const route = req.method === 'POST' ? routes[req.url] : undefined
  if (!route) return res.writeHead(404).end()
  try {
    const parts = []
    let size = 0
    for await (const part of req) {
      size += part.length
      if (size > 10_000_000) return res.writeHead(413).end()
      parts.push(part)
    }
    const [type, reply] = await route(Buffer.concat(parts), req.headers['content-type'] ?? '')
    res.writeHead(200, { 'Content-Type': type }).end(reply)
  } catch (e) {
    console.error(e.message)
    res.writeHead(502).end()
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Jarvis server on http://localhost:${PORT}`))
