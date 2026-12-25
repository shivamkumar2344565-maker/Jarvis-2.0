/**
 * The colour looks. One object is the whole look: the page sets it as CSS variables, the core's shaders read the same
 * values, so panels, rings, particles and charts can never disagree. Add a look by adding an object.
 */
export type LookId = 'arc-cyan' | 'ember-gold' | 'crimson-ops' | 'emerald-grid' | 'violet' | 'ice'

export interface Look {
  id: LookId
  label: string
  tone: 'light' | 'dark'
  /** Page: the edge and the glow in the middle. */
  bg: string
  bg2: string
  /** Panels: fill, hairline. */
  panel: string
  line: string
  /** Text: main, quiet, faint. */
  ink: string
  dim: string
  faint: string
  /** Main colour, the second colour, trouble, all well. */
  accent: string
  second: string
  hot: string
  ok: string
}

export const LOOKS: Look[] = [
  {
    id: 'arc-cyan', label: 'Arc Cyan', tone: 'dark',
    bg: '#04070c', bg2: '#0b1c2a', panel: 'rgba(120, 200, 240, 0.05)', line: 'rgba(130, 212, 250, 0.17)',
    ink: '#eefaff', dim: '#8fb0c2', faint: '#55758a', accent: '#4fd8ff', second: '#ffb86b', hot: '#ff4a55', ok: '#4dffb0',
  },
  {
    id: 'ember-gold', label: 'Ember Gold', tone: 'dark',
    bg: '#0a0603', bg2: '#2a1707', panel: 'rgba(255, 190, 110, 0.05)', line: 'rgba(255, 196, 120, 0.18)',
    ink: '#fff6e9', dim: '#c4a581', faint: '#86694a', accent: '#ffb347', second: '#ff7a45', hot: '#ff3b3b', ok: '#8dffb0',
  },
  {
    id: 'crimson-ops', label: 'Crimson Ops', tone: 'dark',
    bg: '#090405', bg2: '#2a0a10', panel: 'rgba(255, 110, 125, 0.055)', line: 'rgba(255, 120, 135, 0.2)',
    ink: '#fff0f1', dim: '#c9979c', faint: '#87595e', accent: '#ff4d5e', second: '#ffc2a8', hot: '#fff3d6', ok: '#7dffc4',
  },
  {
    id: 'emerald-grid', label: 'Emerald Grid', tone: 'dark',
    bg: '#030807', bg2: '#08251a', panel: 'rgba(90, 255, 180, 0.045)', line: 'rgba(100, 255, 185, 0.17)',
    ink: '#ecfff6', dim: '#86b8a1', faint: '#4d7a66', accent: '#3dffa8', second: '#c9ff5c', hot: '#ffa62e', ok: '#3dffa8',
  },
  {
    id: 'violet', label: 'Violet', tone: 'dark',
    bg: '#06051a', bg2: '#1c1650', panel: 'rgba(165, 150, 255, 0.065)', line: 'rgba(175, 162, 255, 0.2)',
    ink: '#f5f2ff', dim: '#aaa2d6', faint: '#6d659c', accent: '#9b8cff', second: '#ff9ad5', hot: '#ff6b5e', ok: '#6dffd0',
  },
  {
    id: 'ice', label: 'Ice', tone: 'light',
    bg: '#e9eef5', bg2: '#ffffff', panel: 'rgba(255, 255, 255, 0.72)', line: 'rgba(24, 50, 120, 0.16)',
    ink: '#0b1533', dim: '#52608a', faint: '#8b97b8', accent: '#1d3bd1', second: '#0b8fb3', hot: '#e02b36', ok: '#0a8f5b',
  },
]

export const lookById = (id: string | undefined) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

const VARS = ['bg', 'bg2', 'panel', 'line', 'ink', 'dim', 'faint', 'accent', 'second', 'hot', 'ok'] as const

/** Put a look on an element (its children inherit it). */
export function wear(el: HTMLElement, look: Look) {
  for (const v of VARS) el.style.setProperty(`--jv-${v}`, look[v])
  el.dataset.tone = look.tone
}
