import { CITIES, HOURS } from '../data'
import { landDots } from './land'

/**
 * What the particles of the core can become. A shape is one position per particle plus two numbers: its colour
 * (0 the main colour, 1 the second, 2 trouble, 3 all well) and its brightness. Every shape has the same number of
 * particles, so any one can turn into any other.
 */
export type ShapeName = 'orb' | 'city' | 'globe' | 'racks' | 'tick'
export interface Shape {
  /** x, y, z per particle. */
  at: Float32Array
  /** colour, brightness per particle. */
  ink: Float32Array
}

const TAU = Math.PI * 2
/** Seeded random numbers, so the picture is the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function make(count: number, seed: number, put: (i: number, rnd: () => number) => [number, number, number, number, number]): Shape {
  const rnd = seeded(seed)
  const at = new Float32Array(count * 3)
  const ink = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const [x, y, z, c, b] = put(i, rnd)
    at.set([x, y, z], i * 3)
    ink.set([c, b], i * 2)
  }
  return { at, ink }
}

/** The resting shape: a shell, a tilted disc and a little dust inside. */
const orb = (count: number) =>
  make(count, 7, (i, rnd) => {
    const t = i / count
    if (t < 0.72) {
      const n = count * 0.72
      const y = 1 - (2 * (i + 0.5)) / n
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.399963
      const R = 0.93 + 0.03 * rnd()
      return [Math.cos(a) * r * R, y * R, Math.sin(a) * r * R, 0, 0.55 + 0.45 * rnd()]
    }
    if (t < 0.88) {
      const a = rnd() * TAU
      const R = 0.55 + 0.36 * Math.sqrt(rnd())
      const [x, z] = [Math.cos(a) * R, Math.sin(a) * R]
      // leaning towards the viewer and to one side, so that it is seen as a disc and not as a line
      return [x * 0.93 - z * 0.2, x * 0.36 + z * 0.52 + (rnd() - 0.5) * 0.04, z * 0.83, rnd() < 0.25 ? 1 : 0, 0.3 + 0.35 * rnd()]
    }
    const a = rnd() * TAU
    const y = rnd() * 2 - 1
    const R = 0.75 * Math.cbrt(rnd())
    const r = Math.sqrt(1 - y * y)
    return [Math.cos(a) * r * R, y * R, Math.sin(a) * r * R, 1, 0.4 + 0.6 * rnd()]
  })

/** Takings as a city: a street per day, a tower per hour. Today is the front street, in the second colour. */
function city(count: number): Shape {
  const top = Math.max(...HOURS.flat())
  const dx = 0.122
  const dz = 0.215
  const towers = HOURS.flatMap((day, d) =>
    day.map((v, h) => ({ x: (h - 11.5) * dx, z: (d - 3) * dz, h: 0.05 + (v / top) * 1.75, today: d === HOURS.length - 1 })),
  )
  // particles go where there is edge to draw; today's street gets three times its share
  const weight = towers.map((t) => (1 + t.h * 1.6) * (t.today ? 4 : 1))
  const sum = weight.reduce((a, b) => a + b, 0)
  const pick: number[] = []
  towers.forEach((_, k) => {
    const n = Math.round((weight[k] / sum) * count)
    for (let j = 0; j < n && pick.length < count; j++) pick.push(k)
  })
  while (pick.length < count) pick.push(towers.length - 1 - (pick.length % 10))
  const w = dx * 0.36
  const l = dz * 0.3
  return make(count, 21, (i, rnd) => {
    const t = towers[pick[i]]
    const side = Math.floor(rnd() * 4)
    const sx = side < 2 ? 1 : -1
    const sz = side % 2 ? 1 : -1
    const kind = rnd()
    let p: [number, number, number]
    let b: number
    if (kind < 0.42) {
      // the roof's outline
      const u = rnd() * 2 - 1
      p = rnd() < 0.5 ? [u * w, t.h, sz * l] : [sx * w, t.h, u * l]
      b = 1
    } else if (kind < 0.86) {
      // the upright edges, brighter towards the top
      const y = Math.pow(rnd(), 0.7)
      p = [sx * w, y * t.h, sz * l]
      b = 0.2 + 0.7 * y
    } else {
      p = [(rnd() * 2 - 1) * w, 0, (rnd() * 2 - 1) * l]
      b = 0.35
    }
    return [t.x + p[0], -1.02 + p[1], t.z + p[2], t.today ? 1 : 0, b * (t.today ? 1.25 : 0.62)]
  })
}

const RAD = Math.PI / 180
export const GLOBE_R = 1.3
/** A place on the globe; longitude 0 faces the viewer. */
export const onGlobe = (lon: number, lat: number, r = GLOBE_R): [number, number, number] => [
  Math.cos(lat * RAD) * Math.sin(lon * RAD) * r,
  Math.sin(lat * RAD) * r,
  Math.cos(lat * RAD) * Math.cos(lon * RAD) * r,
]

/** Who is here: land as dots, people as light over their cities, and the lines they arrive on. */
function globe(count: number): Shape {
  const land = landDots(2.05, true)
  const people = CITIES.reduce((a, c) => a + c.people, 0)
  const home = onGlobe(...CITIES[0].at, 1)
  const nLand = Math.floor(count * 0.62)
  const nCity = Math.floor(count * 0.16)
  return make(count, 33, (i, rnd) => {
    if (i < nLand) {
      const [lon, lat] = land[i % land.length]
      const again = i >= land.length ? 0.7 : 0
      return [...onGlobe(lon + (rnd() - 0.5) * again, lat + (rnd() - 0.5) * again), 0, 0.42 + 0.3 * rnd()]
    }
    if (i < nLand + nCity) {
      let n = rnd() * people
      const c = CITIES.find((x) => (n -= x.people) <= 0) ?? CITIES[0]
      // a column of light as tall as the city is busy
      const busy = c.people / 486
      const spread = (1.3 + 1.9 * busy) * Math.sqrt(-2 * Math.log(1 - rnd() * 0.98))
      const a = rnd() * TAU
      const up = Math.pow(rnd(), 1.6) * (0.06 + (c.people / 486) * 0.42)
      return [...onGlobe(c.at[0] + Math.cos(a) * spread, c.at[1] + Math.sin(a) * spread * 0.9, GLOBE_R + up), 1, (0.5 - 0.32 * busy) * (0.7 + 0.6 * rnd())]
    }
    // arcs from every city to the first one
    const c = CITIES[1 + (i % (CITIES.length - 1))]
    const from = onGlobe(...c.at, 1)
    const t = rnd()
    const angle = Math.acos(Math.min(1, from[0] * home[0] + from[1] * home[1] + from[2] * home[2]))
    const ka = Math.sin((1 - t) * angle) / Math.sin(angle)
    const kb = Math.sin(t * angle) / Math.sin(angle)
    const lift = GLOBE_R * (1 + Math.sin(t * Math.PI) * 0.34 * Math.min(1, angle))
    return [(from[0] * ka + home[0] * kb) * lift, (from[1] * ka + home[1] * kb) * lift, (from[2] * ka + home[2] * kb) * lift, 1, 0.75 - 0.5 * t]
  })
}

/** The machines: three cabinets of drawers with their lights on. */
function racks(count: number): Shape {
  const boxes: { x: number; y: number; z: number; w: number; h: number; d: number }[] = []
  for (let c = 0; c < 3; c++) for (let u = 0; u < 9; u++) boxes.push({ x: (c - 1) * 0.92, y: -0.94 + u * 0.255, z: c === 1 ? 0.12 : -0.12, w: 0.39, h: 0.1, d: 0.36 })
  return make(count, 45, (i, rnd) => {
    const k = i % boxes.length
    const b = boxes[k]
    const s = () => (rnd() < 0.5 ? -1 : 1)
    const u = () => rnd() * 2 - 1
    const kind = rnd()
    if (kind < 0.2) {
      // status lights on the front of a drawer
      const col = Math.floor(rnd() * 9)
      const lit = (k * 7 + col * 5) % 6 !== 0
      return [b.x - 0.3 + col * 0.062 + (rnd() - 0.5) * 0.016, b.y + (rnd() - 0.5) * 0.02, b.z + b.d, col > 6 ? 1 : 3, lit ? 1.2 : 0.15]
    }
    const axis = rnd()
    const front = rnd() < 0.68 ? 1 : -1
    if (axis < 0.62) return [b.x + u() * b.w, b.y + s() * b.h, b.z + front * b.d, 0, front > 0 ? 0.85 : 0.3]
    if (axis < 0.8) return [b.x + s() * b.w, b.y + u() * b.h, b.z + front * b.d, 0, front > 0 ? 0.85 : 0.3]
    return [b.x + s() * b.w, b.y + s() * b.h, b.z + u() * b.d, 0, 0.45]
  })
}

/** All well: a tick. */
function tick(count: number): Shape {
  const a = [-0.78, 0.02]
  const b = [-0.22, -0.56]
  const c = [0.86, 0.62]
  const len1 = Math.hypot(b[0] - a[0], b[1] - a[1])
  const len2 = Math.hypot(c[0] - b[0], c[1] - b[1])
  return make(count, 58, (_, rnd) => {
    if (rnd() < 0.14) {
      const t = rnd() * TAU
      const r = 1.06 + (rnd() - 0.5) * 0.03
      return [Math.cos(t) * r, Math.sin(t) * r, 0, 3, 0.7]
    }
    const s = rnd() * (len1 + len2)
    const first = s < len1
    const [p, q, t] = first ? [a, b, s / len1] : [b, c, (s - len1) / len2]
    // a round tube of light, denser on its surface
    const angle = rnd() * TAU
    const r = 0.13 * Math.pow(rnd(), 0.3)
    const nx = -(q[1] - p[1]) / (first ? len1 : len2)
    const ny = (q[0] - p[0]) / (first ? len1 : len2)
    return [p[0] + (q[0] - p[0]) * t + nx * Math.cos(angle) * r, p[1] + (q[1] - p[1]) * t + ny * Math.cos(angle) * r, Math.sin(angle) * r, 3, 0.6 + 0.6 * rnd()]
  })
}

const MAKERS: Record<ShapeName, (count: number) => Shape> = { orb, city, globe, racks, tick }
export const makeShapes = (count: number) => Object.fromEntries(Object.entries(MAKERS).map(([k, f]) => [k, f(count)])) as Record<ShapeName, Shape>
