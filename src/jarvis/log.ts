import { CITIES, RELEASE, SERVICES } from './data'

export type Tone = 'plain' | 'good' | 'warn' | 'bad' | 'step'
export interface LogLine {
  n: number
  time: string
  source: string
  text: string
  result: string
  tone: Tone
  /** Part of the rollback: stands out from the traffic. */
  mark?: boolean
}

const hash = (n: number) => {
  const s = Math.sin(n * 78.233) * 43758.5453
  return s - Math.floor(s)
}
const pick = <T,>(list: readonly T[], n: number) => list[Math.floor(hash(n) * list.length)]
const hex = (n: number, digits: number) => Math.floor(hash(n) * 16 ** digits).toString(16).padStart(digits, '0')
const PATHS = ['/', '/products', '/products/42', '/cart', '/checkout', '/api/session', '/api/price', '/api/search?q=orb', '/account', '/api/orders']

/** The page's clock: 09:41:07 plus the seconds since it opened. */
export const clockAt = (seconds: number) => {
  const t = 9 * 3600 + 41 * 60 + 7 + Math.floor(seconds)
  return [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60].map((v) => String(v).padStart(2, '0')).join(':')
}

/** Ordinary traffic: line n is always the same line. */
export function traffic(n: number, seconds: number, broken: boolean): LogLine {
  const line = (source: string, text: string, result: string, tone: Tone = 'plain'): LogLine => ({ n, time: clockAt(seconds), source, text, result, tone })
  const kind = hash(n + 0.5)
  const ms = (service: string) => Math.round((SERVICES.find((s) => s.id === service)?.ms ?? 20) * (0.8 + hash(n + 9) * 0.5))
  if (broken && n % 13 === 6) return line('deploy', `${RELEASE.bad} health check`, 'FAIL', 'bad')
  if (kind < 0.34) return line('api', `GET ${pick(PATHS, n + 1)}`, `200 ${ms('api')}ms`)
  if (kind < 0.5) return line('cdn', `${pick(['bom1', 'del1', 'lhr1', 'iad1', 'sin1', 'dxb1'], n + 2)} ${hex(n, 6)}.webp`, 'HIT', 'good')
  if (kind < 0.64) return line('db', `select orders idx_${hex(n, 3)}`, `${ms('db')}ms`)
  if (kind < 0.75) return line('auth', `session ${hex(n, 8)}`, 'ok', 'good')
  if (kind < 0.86) return line('queue', `job mail.receipt #${40_000 + (n % 9000)}`, 'done')
  if (kind < 0.94) return line('visit', `${pick(CITIES, n + 3).name} joined`, '+1', 'good')
  return line('api', `POST ${pick(PATHS, n + 4)}`, `201 ${ms('api') + 9}ms`, 'warn')
}
