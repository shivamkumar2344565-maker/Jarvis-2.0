import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import gsap from 'gsap'
import { Assistant, type AssistantOptions, type Topic } from './assistant'
import { Dialogue, DayStrip, Readouts, TopBar } from './Centre'
import type { PanelId } from './data'
import { CORE_H, CORE_W, createWorld } from './core/world'
import { loadFonts } from './fonts'
import { CORE, CORE_BOX, ORDER, PAGE, PANELS, thread } from './layout'
import { LINES } from './lines'
import { lookById, wear, type Look, type LookId } from './looks'
import { ComputePanel, LogPanel, RevenuePanel, ServicesPanel, TodayPanel, VisitorsPanel } from './panels'
import { AssistantContext, useDraw, useView } from './use-assistant'
import './jarvis.css'

export interface JarvisHandle {
  /** Wake it. With `aloud` the recorded "Hey Jarvis, give me an update" is heard first. */
  wake(aloud?: boolean): void
  /** Say or type something to it. */
  ask(text: string): void
  tell(topic: Topic): void
  /** Answer its question. With `aloud` the recorded answer is heard. */
  choose(id: 'yes' | 'details' | 'no', aloud?: boolean): void
  sleep(): void
}
export interface JarvisProps extends AssistantOptions {
  ref?: Ref<JarvisHandle>
  /** The colours. A new look spreads over the page from the core. */
  look?: LookId
  muted?: boolean
  /** Your own name or logo, shown to the left of the input. */
  mark?: ReactNode
}

export function Jarvis({ ref, look = 'arc-cyan', muted = false, mark, onRollback, onAsk, onSpeak, onTranscribe }: JarvisProps) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const wash = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const worn = useRef<Look>(lookById(look))
  const sweeping = useRef<gsap.core.Tween | null>(null)
  const [a] = useState(() => new Assistant())
  a.options = { onRollback, onAsk, onSpeak, onTranscribe }
  a.sounds.muted = muted

  // ── looks ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const zones = () => Array.from(stage.current?.querySelectorAll<HTMLElement>('.jv-zone') ?? [])
  const sweep = (id: LookId) => {
    const next = lookById(id)
    if (next === worn.current || !stage.current || !wash.current || !ring.current) return
    sweeping.current?.progress(1)
    worn.current = next
    a.world?.look(next)
    wear(wash.current, next)
    wear(ring.current, next)
    // every part puts the new colours on when the edge of the wave reaches it
    const waiting = zones().map((el) => {
      const r = { x: el.offsetLeft + el.offsetWidth / 2 - CORE.x, y: el.offsetTop + el.offsetHeight / 2 - CORE.y }
      return { el, at: Math.max(20, Math.hypot(r.x, r.y) - Math.min(el.offsetWidth, el.offsetHeight) / 2) }
    })
    const wave = { r: 0 }
    const draw = () => {
      wash.current!.style.clipPath = `circle(${wave.r.toFixed(1)}px at ${CORE.x}px ${CORE.y}px)`
      gsap.set(ring.current, { width: wave.r * 2, height: wave.r * 2, opacity: Math.max(0, 1 - wave.r / 950) })
      for (const z of waiting) if (z.at <= wave.r + 60) wear(z.el, next)
    }
    wash.current.style.visibility = 'visible'
    sweeping.current = gsap.to(wave, {
      r: 960,
      duration: 0.74,
      ease: 'power1.in',
      onUpdate: draw,
      onComplete: () => {
        for (const z of waiting) wear(z.el, next)
        if (root.current) wear(root.current, next)
        if (wash.current) wash.current.style.visibility = 'hidden'
        sweeping.current = null
      },
    })
  }
  useLayoutEffect(() => {
    for (const el of [root.current, ...zones()]) if (el) wear(el, worn.current)
  }, [])
  useEffect(() => sweep(look), [look])

  // ── the core ──────────────────────────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.className = 'jv-canvas'
    holder.current!.appendChild(canvas)
    const world = createWorld(canvas, worn.current)
    a.world = world
    a.sounds.warm(Object.values(LINES).map((l) => l.src))
    const frame = (_: number, ms: number) => {
      const dt = Math.min(0.05, ms / 1000)
      a.tick(dt)
      const box = canvas.getBoundingClientRect()
      world.resize(Math.min(2, (box.width / CORE_W) * (window.devicePixelRatio || 1)))
      world.render(a.core, a.now, dt)
    }
    let live = true
    void loadFonts().then(() => {
      if (live) world.render(a.core, a.now, 0)
    })
    gsap.ticker.add(frame)
    return () => {
      live = false
      gsap.ticker.remove(frame)
      a.reset()
      a.world = null
      world.dispose()
      canvas.remove()
    }
  }, [a])

  // ── the window ────────────────────────────────────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const size = () => {
      if (stage.current) stage.current.style.transform = `translate(-50%, -50%) scale(${Math.min(window.innerWidth / PAGE.w, window.innerHeight / PAGE.h)})`
    }
    size()
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        a.wake()
      } else if (e.key === 'Escape') a.sleep()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [a])

  useImperativeHandle(ref, () => ({
    wake: (aloud) => a.wake(aloud),
    ask: (text) => a.hear(text),
    tell: (topic) => a.tell(topic),
    choose: (id, aloud) => a.choose(id, aloud),
    sleep: () => a.sleep(),
  }))

  return (
    <AssistantContext value={a}>
      <div
        ref={root}
        className="jv"
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect()
          gsap.to(a.core, { px: ((e.clientX - b.left) / b.width) * 2 - 1, py: ((e.clientY - b.top) / b.height) * 2 - 1, duration: 0.9, ease: 'power2.out', overwrite: 'auto' })
        }}
      >
        <div ref={stage} className="jv-stage">
          <div className="jv-ground" />
          <div ref={wash} className="jv-ground jv-wash" />
          <Threads />
          <div ref={holder} className="jv-core jv-zone" style={{ left: CORE_BOX.x, top: CORE_BOX.y, width: CORE_W, height: CORE_H }}>
            <button type="button" className="jv-touch" onClick={() => a.wake()} aria-label="Wake Jarvis" />
          </div>
          <div ref={ring} className="jv-ring" style={{ left: CORE.x, top: CORE.y }} />
          <Unfold />
          <TopBar />
          <LogPanel />
          <ServicesPanel />
          <ComputePanel />
          <RevenuePanel />
          <VisitorsPanel />
          <TodayPanel />
          <Readouts />
          <Dialogue mark={mark} />
          <DayStrip />
        </div>
      </div>
    </AssistantContext>
  )
}

/** Everything comes out of the core along its thread, and goes back into it. */
function Unfold() {
  const { open } = useView()
  const mark = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  useLayoutEffect(() => {
    const page = mark.current!.parentElement!
    const get = (part: string) => page.querySelectorAll<HTMLElement>(`[data-part="${part}"]`)
    const tl = gsap.timeline()
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ORDER.forEach((id, i) => {
      const slot = page.querySelector(`[data-panel="${id}"]`)
      const b = PANELS[id]
      const away = { x: CORE.x - (b.x + b.w / 2), y: CORE.y - (b.y + b.h / 2) }
      if (open) {
        const at = 0.1 + i * 0.07
        // a line of light flies out, then opens
        tl.fromTo(slot, { ...away, scaleX: 0.05, scaleY: 0.006, autoAlpha: 0 }, { x: 0, y: 0, scaleX: 1, duration: 0.8, ease: 'expo.out' }, at)
        tl.to(slot, { autoAlpha: 1, duration: 0.12 }, at)
        tl.to(slot, { scaleY: 1, duration: 0.62, ease: 'expo.out' }, at + 0.3)
      } else {
        const at = (ORDER.length - 1 - i) * 0.05
        tl.to(slot, { scaleY: 0.006, duration: 0.3, ease: 'power3.in' }, at)
        tl.to(slot, { ...away, scaleX: 0.05, duration: 0.5, ease: 'power3.in' }, at + 0.2)
        tl.to(slot, { autoAlpha: 0, duration: 0.12 }, at + 0.58)
      }
    })
    tl.to(get('bar'), { scaleX: open ? 1 : 0.2, autoAlpha: open ? 1 : 0, duration: open ? 0.9 : 0.4, ease: open ? 'expo.out' : 'power2.in' }, open ? 0.25 : 0.1)
    tl.to(get('mini'), { autoAlpha: open ? 1 : 0, scale: open ? 1 : 0.7, duration: open ? 0.6 : 0.3, ease: open ? 'expo.out' : 'power2.in', stagger: open ? 0.06 : 0 }, open ? 0.5 : 0)
    if (first.current || still) tl.progress(1)
    first.current = false
    return () => {
      tl.progress(1).kill()
    }
  }, [open])
  return <span ref={mark} hidden />
}

const IDS = Object.keys(PANELS) as PanelId[]
/** The lines between the core and its panels. The one in use carries light in time with the voice. */
function Threads() {
  const { focus, open } = useView()
  const flows = useRef<Partial<Record<PanelId, SVGPathElement | null>>>({})
  const run = useRef(0)
  useDraw((dt) => {
    run.current += dt * 60
    if (focus) flows.current[focus]?.setAttribute('stroke-dashoffset', (run.current % 26).toFixed(2))
  })
  return (
    <svg className="jv-threads jv-zone" width={PAGE.w} height={PAGE.h} aria-hidden data-open={open}>
      {IDS.map((id) => {
        const t = thread(id)
        return (
          <g key={id} data-on={focus === id}>
            <path d={t.d} className="jv-thread" pathLength={100} />
            <path d={t.d} className="jv-thread-lit" pathLength={100} />
            <path d={t.d} className="jv-thread-flow" strokeDasharray="3 10" ref={(el) => void (flows.current[id] = el)} />
            <circle cx={t.x} cy={t.y} r="2.6" />
          </g>
        )
      })}
    </svg>
  )
}
