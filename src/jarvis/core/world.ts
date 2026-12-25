import * as THREE from 'three'
import type { Look } from '../looks'
import { SERVICES } from '../data'
import * as glsl from './shaders'
import { makeShapes, type ShapeName } from './shapes'

/** Size of the core's picture on the page, in px. 100 px are one unit of the scene. */
export const CORE_W = 740
export const CORE_H = 484

/** One ring of the core (one service). */
export interface RingState {
  /** 0 – 1: how many of its pieces are in place. */
  whole: number
  alert: number
  green: number
  light: number
  /** A short kick outwards. */
  jolt: number
}

/** Everything the core shows. Plain numbers: animate them, the picture follows on the next frame. */
export interface CoreState {
  /** 0 asleep … 1 awake. */
  wake: number
  /** The rings: 1 lying on the floor as a projector / 1 facing the viewer. Neither: turning in space. */
  floor: number
  face: number
  /** Loudness of whoever is talking, and of the sharp sounds in it. */
  level: number
  high: number
  listen: number
  think: number
  alert: number
  green: number
  glitch: number
  /** 0 → 1 once: a wave of light goes out. */
  shock: number
  /** 0 → 1 while particles travel to their new shape. */
  morph: number
  /** Turn and tip of the shape on show, and of the one before it. */
  turn: number
  tip: number
  turnWas: number
  tipWas: number
  /** Where the visitor's pointer is, -1 … 1. */
  px: number
  py: number
  rings: RingState[]
}

export const restState = (): CoreState => ({
  wake: 0, floor: 0, face: 0, level: 0, high: 0, listen: 0, think: 0, alert: 0, green: 0, glitch: 0, shock: 0, morph: 1,
  turn: 0, tip: 0, turnWas: 0, tipWas: 0, px: 0, py: 0,
  rings: SERVICES.map(() => ({ whole: 1, alert: 0, green: 0, light: 1, jolt: 0 })),
})

/** Pieces, thickness and depth of each ring, from the inside out, and how it leans when it turns in space. */
const RINGS = [
  { r: 1.2, pieces: 54, wide: 0.035, deep: 0.05, gap: 0.3, tilt: [1.18, 0.2], pace: 0.5 },
  { r: 1.34, pieces: 18, wide: 0.06, deep: 0.1, gap: 0.12, tilt: [-0.86, 0.72], pace: -0.32 },
  { r: 1.5, pieces: 90, wide: 0.03, deep: 0.04, gap: 0.42, tilt: [0.62, -0.92], pace: 0.24 },
  { r: 1.64, pieces: 30, wide: 0.055, deep: 0.08, gap: 0.16, tilt: [-1.2, -0.3], pace: -0.2 },
  { r: 1.8, pieces: 72, wide: 0.05, deep: 0.05, gap: 0.34, tilt: [0.3, 0.56], pace: 0.16 },
  { r: 1.99, pieces: 40, wide: 0.1, deep: 0.13, gap: 0.12, tilt: [-0.24, -0.34], pace: -0.12 },
]
const TAU = Math.PI * 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

function ringGeometry({ r, pieces, wide, deep, gap }: (typeof RINGS)[number]) {
  const position: number[] = []
  const seg: number[] = []
  const face: number[] = []
  const index: number[] = []
  const step = TAU / pieces
  const half = (step * (1 - gap)) / 2
  const cuts = Math.max(2, Math.round((step * r) / 0.06))
  const [r0, r1] = [1 - wide / 2 / r, 1 + wide / 2 / r]
  const z = deep / 2
  // four long sides of a bent bar: front, back, outside, inside
  const sides: [number, number, number, number, number][] = [
    [r0, z, r1, z, 1],
    [r0, -z, r1, -z, 0.4],
    [r1, -z, r1, z, 0.7],
    [r0, -z, r0, z, 0.55],
  ]
  for (let k = 0; k < pieces; k++) {
    const mid = k * step
    // repair starts at the top and goes round, slightly out of order
    const order = 0.02 + 0.98 * Math.min(1, Math.max(0, (((k + pieces * 0.25) % pieces) / pieces) * 0.94 + hash(k + r * 9) * 0.06))
    for (const [ra, za, rb, zb, light] of sides) {
      const base = position.length / 3
      for (let c = 0; c <= cuts; c++) {
        const u = c / cuts
        const a = mid - half + u * half * 2
        position.push(a, ra, za, a, rb, zb)
        seg.push(mid, order, hash(k * 3.7 + r), mid, order, hash(k * 3.7 + r))
        face.push(u, 0, light, u, 1, light)
        if (c < cuts) index.push(base + c * 2, base + c * 2 + 1, base + c * 2 + 2, base + c * 2 + 1, base + c * 2 + 3, base + c * 2 + 2)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('aSeg', new THREE.Float32BufferAttribute(seg, 3))
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 3))
  g.setIndex(index)
  return g
}

function dialGeometry() {
  const bar: number[] = []
  const kind: number[] = []
  const index: number[] = []
  const put = (a: number, k: number) => {
    const base = kind.length
    bar.push(a, 0, -1, a, 1, -1, a, 0, 1, a, 1, 1)
    kind.push(k, k, k, k)
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
  }
  for (let i = 0; i < 180; i++) put((i / 180) * TAU, i % 15 ? 0 : 1)
  for (let i = 0; i < 180; i++) put(((i + 0.5) / 180) * TAU, 2)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(bar.length), 3))
  g.setAttribute('aBar', new THREE.Float32BufferAttribute(bar, 3))
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
  g.setIndex(index)
  return g
}

export function createWorld(canvas: HTMLCanvasElement, first: Look, particles = 15000) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.autoClear = false

  const scene = new THREE.Scene()
  const tan = Math.tan((13 * Math.PI) / 180)
  const camera = new THREE.PerspectiveCamera(26, CORE_W / CORE_H, 0.1, 40)
  camera.position.z = CORE_H / 200 / tan

  // ── colours: one set of uniforms shared by every shader
  const colour = (css: string) => {
    const c = new THREE.Color()
    c.setStyle(css, THREE.LinearSRGBColorSpace) // the numbers as they are written: the page is not colour managed either
    return c
  }
  const inks = { uMain: { value: colour(first.accent) }, uSecond: { value: colour(first.second) }, uHot: { value: colour(first.hot) }, uOk: { value: colour(first.ok) } }
  const target = { uMain: inks.uMain.value.clone(), uSecond: inks.uSecond.value.clone(), uHot: inks.uHot.value.clone(), uOk: inks.uOk.value.clone(), ink: first.tone === 'light' ? 1 : 0 }
  const time = { value: 0 }
  const level = { value: 0 }
  const high = { value: 0 }

  const add = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...inks, uTime: time, uLevel: level, uHigh: high, ...uniforms },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
    })
  const num = (value = 0) => ({ value })

  const turntable = new THREE.Group()
  scene.add(turntable)

  // ── halo and the wave of light
  const haloU = { uLight: num(), uShock: num(), uAlert: num(), uGreen: num() }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), add(glsl.FLAT_VERT, glsl.HALO_FRAG, haloU))
  scene.add(halo)

  // ── the heart
  const heartU = { uLight: num(1), uAlert: num(), uGreen: num(), uThink: num(), uListen: num() }
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.56, 64, 48), add(glsl.HEART_VERT, glsl.HEART_FRAG, heartU))
  ;(heart.material as THREE.ShaderMaterial).side = THREE.FrontSide
  turntable.add(heart)

  // ── particles
  const shapes = makeShapes(particles)
  const dust = new THREE.BufferGeometry()
  const rand = new Float32Array(particles).map((_, i) => hash(i * 1.31))
  let from: Float32Array = shapes.orb.at.slice()
  let to: Float32Array = shapes.orb.at.slice()
  let inkA: Float32Array = shapes.orb.ink.slice()
  let inkB: Float32Array = shapes.orb.ink.slice()
  const attribute = (name: string, data: Float32Array, size: number) => dust.setAttribute(name, new THREE.BufferAttribute(data as Float32Array<ArrayBuffer>, size))
  const load = () => {
    attribute('position', from, 3)
    attribute('aTo', to, 3)
    attribute('aInkA', inkA, 2)
    attribute('aInkB', inkB, 2)
  }
  load()
  attribute('aRand', rand, 1)
  let shape: ShapeName = 'orb'
  let was: ShapeName = 'orb'
  const dustU = { uMorph: num(1), uSize: num(3), uWake: num(), uOrb: num(1), uGlitch: num(), uThink: num(), uAlert: num(), uGreen: num(), uPoseA: { value: new THREE.Vector3() }, uPoseB: { value: new THREE.Vector3() } }
  const cloud = new THREE.Points(dust, add(glsl.DUST_VERT, glsl.DUST_FRAG, dustU))
  cloud.frustumCulled = false
  turntable.add(cloud)
  const LIFT: Record<ShapeName, number> = { orb: 0, city: -0.2, globe: 0.14, racks: 0.12, tick: 0 }

  // ── rings
  const rings = RINGS.map((spec) => {
    const u = { uRadius: num(spec.r), uWhole: num(1), uGlitch: num(1), uJolt: num(), uAlert: num(), uGreen: num(), uLight: num(1), uSweep: num() }
    const mesh = new THREE.Mesh(ringGeometry(spec), add(glsl.RING_VERT, glsl.RING_FRAG, u))
    mesh.frustumCulled = false
    turntable.add(mesh)
    return { spec, u, mesh, spun: hash(spec.r) * TAU }
  })

  // ── dial, beam
  const dialU = { uOpen: num(), uListen: num(), uAlert: num(), uGreen: num() }
  const dial = new THREE.Mesh(dialGeometry(), add(glsl.DIAL_VERT, glsl.DIAL_FRAG, dialU))
  dial.frustumCulled = false
  scene.add(dial)
  const beamU = { uLight: num() }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 0.5, 2.7, 96, 1, true), add(glsl.FLAT_VERT, glsl.BEAM_FRAG, beamU))
  beam.position.y = -0.12
  turntable.add(beam)

  // ── buffers: the picture, and two blurred copies of it for the glow
  const options = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  const picture = new THREE.WebGLRenderTarget(4, 4, { ...options, samples: 4 })
  const near = [new THREE.WebGLRenderTarget(4, 4, options), new THREE.WebGLRenderTarget(4, 4, options)]
  const far = [new THREE.WebGLRenderTarget(4, 4, options), new THREE.WebGLRenderTarget(4, 4, options)]
  const passScene = new THREE.Scene()
  const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  passScene.add(quad)
  const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: glsl.PASS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
  const blur = flat(glsl.BLUR_FRAG, { uMap: { value: null }, uStep: { value: new THREE.Vector2() } })
  const finish = flat(glsl.FINISH_FRAG, { uMap: { value: picture.texture }, uNear: { value: near[0].texture }, uFar: { value: far[0].texture }, uInk: num(target.ink) })
  const pass = (material: THREE.ShaderMaterial, out: THREE.WebGLRenderTarget | null) => {
    quad.material = material
    renderer.setRenderTarget(out)
    renderer.render(passScene, passCamera)
  }
  const soften = (source: THREE.Texture, pair: THREE.WebGLRenderTarget[], rounds: number) => {
    let read = source
    for (let i = 0; i < rounds; i++) {
      blur.uniforms.uMap.value = read
      blur.uniforms.uStep.value.set((1 + i) / pair[1].width, 0)
      pass(blur, pair[1])
      blur.uniforms.uMap.value = pair[1].texture
      blur.uniforms.uStep.value.set(0, (1 + i) / pair[0].height)
      pass(blur, pair[0])
      read = pair[0].texture
    }
  }

  let density = 0
  /** Pixels per px of the page. It only ever grows: a picture that was sharp never turns soft. */
  function resize(wanted: number) {
    const next = Math.min(wanted, 2800 / CORE_W)
    if (next <= density * 1.02) return
    density = next
    const [w, h] = [Math.round(CORE_W * density), Math.round(CORE_H * density)]
    renderer.setSize(w, h, false)
    picture.setSize(w, h)
    // the glow is measured in px of the page, so it looks the same at every size
    for (const t of near) t.setSize(CORE_W / 2, CORE_H / 2)
    for (const t of far) t.setSize(CORE_W / 6, CORE_H / 6)
  }
  resize(1)

  const euler = new THREE.Euler()
  const poseA = new THREE.Quaternion()
  const poseB = new THREE.Quaternion()

  return {
    resize,
    look(next: Look) {
      target.uMain = colour(next.accent)
      target.uSecond = colour(next.second)
      target.uHot = colour(next.hot)
      target.uOk = colour(next.ok)
      target.ink = next.tone === 'light' ? 1 : 0
    },
    /**
     * Send the particles to a new shape. Animate `state.morph` from 0 to 1 afterwards. Called in mid-flight, they carry
     * on from where they are.
     */
    become(next: ShapeName, state: CoreState) {
      const k = (i: number) => {
        const t = Math.min(1, Math.max(0, state.morph * 1.45 - rand[i] * 0.45))
        return t * t * t * (t * (t * 6 - 15) + 10)
      }
      const at = new Float32Array(particles * 3)
      const ink = new Float32Array(particles * 2)
      for (let i = 0; i < particles; i++) {
        const t = k(i)
        for (let a = 0; a < 3; a++) at[i * 3 + a] = lerp(from[i * 3 + a], to[i * 3 + a], t)
        const src = t > 0.5 ? inkB : inkA
        ink[i * 2] = src[i * 2]
        ink[i * 2 + 1] = src[i * 2 + 1]
      }
      from = at
      inkA = ink
      to = shapes[next].at
      inkB = shapes[next].ink
      load()
      was = shape
      shape = next
      state.morph = 0
      state.turnWas = state.turn
      state.tipWas = state.tip
    },
    render(s: CoreState, now: number, dt: number) {
      time.value = now % 1000
      level.value = s.level
      high.value = s.high
      // a new look fades in from here; the page follows as the sweep reaches it
      const f = 1 - Math.exp(-dt * 11)
      for (const key of ['uMain', 'uSecond', 'uHot', 'uOk'] as const) inks[key].value.lerp(target[key], f)
      finish.uniforms.uInk.value += (target.ink - finish.uniforms.uInk.value) * f

      const orb = shape === 'orb' ? (was === 'orb' ? 1 : s.morph) : was === 'orb' ? 1 - Math.min(1, s.morph * 1.6) : 0
      turntable.rotation.set(s.py * 0.09, s.px * 0.14, 0)

      dustU.uMorph.value = s.morph
      dustU.uWake.value = s.wake
      dustU.uOrb.value = orb
      dustU.uGlitch.value = s.glitch
      dustU.uThink.value = s.think
      dustU.uAlert.value = s.alert
      dustU.uGreen.value = s.green
      dustU.uPoseA.value.set(s.turnWas, s.tipWas, LIFT[was])
      dustU.uPoseB.value.set(s.turn, s.tip, LIFT[shape])
      dustU.uSize.value = density * 3.1

      const small = s.floor
      heart.position.y = lerp(0, -1.46, small)
      heart.scale.setScalar(lerp(lerp(0.62, 1, s.wake), 0.3, small) * (1 + s.level * 0.1 - s.think * 0.12) * (shape === 'tick' ? 1 - s.morph * 0.999 : was === 'tick' ? s.morph + 0.001 : 1))
      heart.rotation.y = now * 0.25
      heartU.uLight.value = lerp(lerp(0.5, 1, s.wake), 1.3, small)
      heartU.uAlert.value = s.alert
      heartU.uGreen.value = s.green
      heartU.uThink.value = s.think
      heartU.uListen.value = s.listen

      haloU.uLight.value = lerp(0.5, 1, s.wake)
      haloU.uShock.value = s.shock
      haloU.uAlert.value = s.alert
      haloU.uGreen.value = s.green

      beamU.uLight.value = s.floor
      dialU.uOpen.value = s.wake
      dialU.uListen.value = s.listen
      dialU.uAlert.value = s.alert
      dialU.uGreen.value = s.green

      rings.forEach((ring, i) => {
        const state = s.rings[i]
        const { spec, u, mesh } = ring
        const last = rings.length - 1
        ring.spun += dt * spec.pace * (0.5 + s.think * 9 + s.level * 0.9) * lerp(0.3, 1, s.wake) * (1 - 0.8 * s.face)
        // asleep: close round the heart, all in one plane
        const open = Math.min(1, Math.max(0, s.wake * 1.5 - (i / last) * 0.5))
        u.uRadius.value = lerp(0.68 + i * 0.075, spec.r, open)
        // turning in space …
        const lean = open * (1 - s.listen * 0.55)
        euler.set(spec.tilt[0] * lean + Math.sin(ring.spun * 0.7) * 0.16 * open, spec.tilt[1] * lean + s.level * 0.12 * (i % 2 ? 1 : -1), 0)
        poseA.setFromEuler(euler)
        // … or lying flat as a projector, or facing the viewer
        euler.set(-1.3, 0, 0)
        poseB.setFromEuler(euler)
        poseA.slerp(poseB, s.floor)
        euler.set(0, 0, 0)
        poseB.setFromEuler(euler)
        poseA.slerp(poseB, s.face)
        mesh.quaternion.copy(poseA)
        mesh.rotateZ(ring.spun * (1 - s.face) + 0)
        mesh.position.y = lerp(0, -1.46 + (last - i) * 0.035, s.floor)
        u.uWhole.value = state.whole
        u.uAlert.value = state.alert
        u.uGreen.value = Math.max(state.green, s.green)
        u.uJolt.value = state.jolt
        u.uLight.value = state.light * lerp(0.35, 1, open) * lerp(1, 0.72, s.floor)
        u.uSweep.value = now * (0.8 + s.think * 7) * Math.sign(spec.pace) + i
      })

      renderer.setRenderTarget(picture)
      renderer.clear()
      renderer.render(scene, camera)
      soften(picture.texture, near, 2)
      soften(near[0].texture, far, 3)
      renderer.setRenderTarget(null)
      renderer.clear()
      pass(finish, null)
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      quad.geometry.dispose()
      blur.dispose()
      finish.dispose()
      for (const t of [picture, ...near, ...far]) t.dispose()
      renderer.dispose()
    },
  }
}
export type World = ReturnType<typeof createWorld>
