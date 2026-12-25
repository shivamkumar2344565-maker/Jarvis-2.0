import type { PanelId } from './data'
import { CORE_H, CORE_W } from './core/world'

/** The page: 1440 × 810 px, everything at a fixed place. */
export const PAGE = { w: 1440, h: 810 }
/** The middle of the core. */
export const CORE = { x: 720, y: 290 }
export const CORE_BOX = { x: CORE.x - CORE_W / 2, y: CORE.y - CORE_H / 2, w: CORE_W, h: CORE_H }

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export const PANELS: Record<PanelId, Box> = {
  log: { x: 18, y: 54, w: 322, h: 306 },
  services: { x: 18, y: 372, w: 322, h: 204 },
  compute: { x: 18, y: 588, w: 322, h: 168 },
  revenue: { x: 1100, y: 54, w: 322, h: 232 },
  visitors: { x: 1100, y: 298, w: 322, h: 262 },
  today: { x: 1100, y: 572, w: 322, h: 184 },
}
export const ORDER: PanelId[] = ['services', 'visitors', 'log', 'revenue', 'compute', 'today']

/** The thread from the core to a panel: out of the rings, one bend, into the panel's side. */
export function thread(id: PanelId) {
  const b = PANELS[id]
  const left = b.x < CORE.x
  const x = left ? b.x + b.w : b.x
  const y = b.y + (id === 'log' || id === 'revenue' ? 46 : b.h / 2)
  const dir = left ? -1 : 1
  const lift = Math.max(-150, Math.min(150, (y - CORE.y) * 0.62))
  const x0 = CORE.x + dir * Math.sqrt(216 * 216 - lift * lift)
  const y0 = CORE.y + lift
  const bend = x0 + dir * Math.min(46, Math.abs(x - x0) * 0.4)
  return { d: `M${x0.toFixed(1)} ${y0.toFixed(1)}H${(bend - dir * 8).toFixed(1)}L${(bend + dir * Math.min(30, Math.abs(y - y0) * 0.5 + 4)).toFixed(1)} ${y}H${x}`, x, y }
}
