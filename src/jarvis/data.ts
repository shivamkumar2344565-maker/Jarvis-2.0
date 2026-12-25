/**
 * The day the assistant reports on. Everything on the page is read from here, so a figure in the log, in a panel, in the
 * core and in a spoken sentence is always the same figure. Swap these for your own numbers.
 */
export type PanelId = 'log' | 'services' | 'compute' | 'revenue' | 'visitors' | 'today'

export interface Service {
  id: string
  name: string
  note: string
  /** Response time in ms. */
  ms: number
}

/** One ring of the core per service, from the inside out. */
export const SERVICES: Service[] = [
  { id: 'cdn', name: 'cdn', note: 'edge · 31 pops', ms: 9 },
  { id: 'db', name: 'db', note: 'primary + 2', ms: 12 },
  { id: 'auth', name: 'auth', note: 'sessions', ms: 18 },
  { id: 'queue', name: 'queue', note: '0 waiting', ms: 6 },
  { id: 'api', name: 'api', note: '6 pods', ms: 42 },
  { id: 'deploy', name: 'deploy', note: 'v2.14.0', ms: 0 },
]
export const DEPLOY = SERVICES.length - 1

export const RELEASE = { bad: 'v2.14.0', good: 'v2.13.4', failedAt: '04:12' }

/** Takings today so far, in rupees, and at the same time yesterday. */
export const REVENUE = 482_310
export const REVENUE_YESTERDAY = 430_630
export const VISITORS = 1_284

/** Takings per hour (thousands of rupees): six earlier days, then today up to now (09:41). */
const DAY = [22, 16, 11, 9, 12, 24, 48, 74, 96, 118, 128, 134, 126, 117, 122, 131, 140, 152, 168, 181, 174, 142, 96, 51]
const WEEK = [0.78, 0.84, 0.81, 0.9, 1.02, 0.97]
const TODAY = [27.4, 20.1, 14.2, 11.6, 15.3, 31.5, 61.2, 92.8, 116.4]
const NOW = REVENUE / 1000 - TODAY.reduce((a, b) => a + b, 0)
export const HOURS: number[][] = [...WEEK.map((k, d) => DAY.map((v, h) => v * k * (1 + 0.09 * Math.sin(h * 1.7 + d * 2.3)))), [...TODAY, NOW]]
/** Yesterday, scaled so that its first 9 h 41 min add up to the figure above. */
export const YESTERDAY = (() => {
  const day = HOURS[5]
  const sum = day.slice(0, 9).reduce((a, b) => a + b, 0) + day[9] * (41 / 60)
  return day.map((v) => (v * REVENUE_YESTERDAY) / 1000 / sum)
})()

export interface City {
  name: string
  at: [lon: number, lat: number]
  people: number
}
export const CITIES: City[] = [
  { name: 'Mumbai', at: [72.9, 19.1], people: 486 },
  { name: 'Delhi', at: [77.2, 28.6], people: 203 },
  { name: 'Bengaluru', at: [77.6, 13], people: 168 },
  { name: 'London', at: [-0.1, 51.5], people: 121 },
  { name: 'New York', at: [-74, 40.7], people: 104 },
  { name: 'Dubai', at: [55.3, 25.2], people: 83 },
  { name: 'Singapore', at: [103.8, 1.4], people: 61 },
  { name: 'Sydney', at: [151.2, -33.9], people: 34 },
  { name: 'São Paulo', at: [-46.6, -23.5], people: 24 },
]

export const AGENDA = [
  { at: '11:00', what: 'Client call', who: 'Meet · 45 min' },
  { at: '13:30', what: 'Design review', who: '3 people' },
  { at: '15:30', what: 'Launch video goes live', who: 'scheduled' },
  { at: '18:00', what: 'Week plan', who: 'solo · 30 min' },
]

/** The rollback, step by step. `share` is how much of the broken ring is whole again after it. */
export const STEPS: { source: string; text: string; seconds: number; share: number }[] = [
  { source: 'deploy', text: `rollback ${RELEASE.bad} → ${RELEASE.good}`, seconds: 0.55, share: 0.08 },
  { source: 'edge', text: 'draining traffic from 6 pods', seconds: 0.6, share: 0.2 },
  { source: 'image', text: 'restore sha 9f3c1e7 (412 MB)', seconds: 0.75, share: 0.38 },
  { source: 'db', text: 'migration 0142 → 0141', seconds: 0.6, share: 0.52 },
  { source: 'pods', text: 'starting 6 / 6', seconds: 0.65, share: 0.7 },
  { source: 'health', text: 'checks passed 3 / 3', seconds: 0.6, share: 0.86 },
  { source: 'edge', text: `traffic 100% on ${RELEASE.good}`, seconds: 0.55, share: 1 },
]
/** Where a failing rollback stops (the third step). */
export const STUCK_AT = 2

/** 482310 → 4,82,310 (Indian grouping). */
export const rupees = (n: number) => Math.round(n).toLocaleString('en-IN')
export const thousands = (n: number) => Math.round(n).toLocaleString('en-US')
