import gsap from 'gsap'
import { DEPLOY, REVENUE, SERVICES, STEPS, STUCK_AT, VISITORS, rupees, type PanelId } from './data'
import type { ShapeName } from './core/shapes'
import { restState, type CoreState, type World } from './core/world'
import { LINES, type Line, type LineId, type Word } from './lines'
import { clockAt, traffic, type LogLine } from './log'
import { loadSound, Sounds } from './sound'

export type Phase = 'standby' | 'listening' | 'thinking' | 'speaking' | 'asking' | 'acting' | 'ready'
export type Topic = 'revenue' | 'visitors' | 'servers'
export type Deploy = 'failed' | 'rolling' | 'stuck' | 'ok'
export interface Choice {
  id: 'yes' | 'details' | 'no'
  label: string
}
export interface Call {
  n: number
  name: string
  result: string
}

/** What the page shows that is not drawn every frame. A new object each time something in it changes. */
export interface View {
  phase: Phase
  /** The sentence on screen, and who says it. */
  caption: { who: 'jarvis' | 'you'; words: Word[]; n: number } | null
  /** The panel being talked about. */
  focus: PanelId | null
  /** Its figure has just been said. */
  landed: boolean
  /** The large figure under the core. */
  readout: { label: string; value: string; note: string; tone: 'plain' | 'bad' | 'good' } | null
  choices: Choice[]
  chosen: Choice['id'] | null
  deploy: Deploy
  /** Steps of the rollback that are done (-1: none running). */
  step: number
  calls: Call[]
  open: boolean
}

export interface AssistantOptions {
  /** Do the real rollback here. Resolve to false (or throw) and the assistant says that it stopped and offers a retry. */
  onRollback?: () => Promise<boolean | void> | boolean | void
  /** Answer anything the assistant does not know itself, for example with a language model. */
  onAsk?: (question: string) => Promise<string>
  /** Text to speech: return the sentence as audio (a Blob, or the address of a file). Without it the browser's voice is used. */
  onSpeak?: (text: string) => Promise<Blob | string>
  /** Speech to text: gets what the microphone heard, returns the words. Without it the browser's own recognition is used. */
  onTranscribe?: (audio: Blob) => Promise<string>
}

const CANCELLED = Symbol('cancelled')
const digit = (s: string, i: number) => (i < 0 || i >= s.length ? 0 : parseInt(s[i], 36) / 35)
const sample = (s: string, seconds: number) => {
  const f = seconds * 60
  const i = Math.floor(f)
  return digit(s, i) + (digit(s, i + 1) - digit(s, i)) * (f - i)
}
const START_VIEW: View = { phase: 'standby', caption: null, focus: null, landed: false, readout: null, choices: [], chosen: null, deploy: 'failed', step: -1, calls: [], open: false }

/**
 * The assistant. It runs the conversation as one readable script (`briefing`, `rollback`), holds every live figure, and
 * advances once per frame; panels, core and transcript only draw what is in here. That is why a word, the panel it is
 * about and the shape in the middle always happen together.
 */
export class Assistant {
  core: CoreState = restState()
  view: View = START_VIEW
  sounds = new Sounds()
  options: AssistantOptions = {}
  world: World | null = null

  /** Seconds since the page opened. */
  now = 0
  /** Live figures. */
  revenue = REVENUE
  visitors = VISITORS
  load = 0.34
  /** The log, newest last, and how far the newest line has slid in (0 – 1). */
  log: LogLine[] = []
  logShift = 1
  /** Seconds into the sentence being said, or -1. */
  spoken = -1

  private listeners = new Set<() => void>()
  private frames = new Set<(dt: number) => void>()
  private run = 0
  private lineN = 0
  private logDue = 0
  private logRate = 5
  private voice: { line: Line; at: number; cues: (() => void)[]; ran: number } | null = null
  private mic: (() => number) | null = null
  private failNext = false
  private pending: { waits: Set<gsap.core.Tween> } = { waits: new Set() }

  constructor() {
    for (let i = 0; i < 26; i++) this.push(traffic(this.lineN, i * 0.3 - 8, true))
  }

  // ── for the page ────────────────────────────────────────────────────────────────────────────────────────────
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  getView = () => this.view
  /** Called on every frame, after the figures have moved on. */
  onFrame(fn: (dt: number) => void) {
    this.frames.add(fn)
    return () => void this.frames.delete(fn)
  }
  private set(next: Partial<View>) {
    this.view = { ...this.view, ...next }
    this.listeners.forEach((fn) => fn())
  }

  // ── what a person can do ────────────────────────────────────────────────────────────────────────────────────
  /** "Hey Jarvis, give me an update." `aloud` also plays that sentence. */
  wake(aloud = true) {
    if (this.view.phase !== 'standby') return this.update()
    this.script(async () => {
      this.sounds.music(true)
      if (aloud) {
        this.set({ phase: 'listening' })
        this.to({ listen: 1, wake: 0.34 }, 0.5)
        await this.say('ask', { tail: -0.22 })
      }
      await this.unfold()
      await this.briefing()
    })
  }
  /** The whole briefing again. */
  update() {
    this.script(async () => {
      this.set({ phase: 'thinking', choices: [], chosen: null, focus: null, readout: null, landed: false })
      await this.think(0.7)
      await this.briefing()
    })
  }
  /** One subject only. */
  tell(topic: Topic) {
    if (!this.view.open) return
    this.script(async () => {
      this.set({ choices: [], chosen: null, readout: null, landed: false })
      await this.topic(topic)
      await this.settle()
    })
  }
  /** Answer the question on screen. `aloud` also plays the answer ("Do it."). */
  choose(id: Choice['id'], aloud = false) {
    if (!this.view.choices.some((c) => c.id === id) || this.view.chosen) return
    const again = this.view.deploy === 'stuck'
    this.script(async () => {
      this.set({ chosen: id })
      this.sounds.effect('click', 0.7)
      if (id === 'details') {
        await this.wait(0.25)
        this.call('deploy.logs("2.14.0")', 'ENV_KEY missing')
        this.set({ readout: { label: 'health check', value: '0 / 3', note: 'ENV_KEY is not set', tone: 'bad' } })
        await this.say('details')
        this.ask(false)
        return
      }
      if (id === 'no') {
        await this.wait(0.2)
        await this.say('standby')
        await this.settle()
        return
      }
      if (aloud) {
        this.set({ phase: 'listening' })
        this.to({ listen: 1 }, 0.2)
        await this.say(again ? 'again' : 'doit', { tail: 0 })
        this.to({ listen: 0 }, 0.3)
      } else await this.wait(0.25)
      await this.rollback()
    })
  }
  /** Typed or spoken words. */
  hear(text: string) {
    const said = text.toLowerCase()
    const has = (...words: string[]) => words.some((w) => new RegExp(`\\b${w}`).test(said)) // the start of a word: "rolling" counts, "now" is not a no
    const asking = this.view.choices.length > 0
    if (has('break it')) {
      this.failNext = true
      return this.answer(text, 'Understood. The next rollback will stop half way.')
    }
    if (this.view.phase === 'standby') return this.wake(false)
    if (asking && has('yes', 'do it', 'roll', 'again', 'go ahead', 'retry')) return this.choose('yes')
    if (asking && has('detail', 'why', 'what happened')) return this.choose('details')
    if (asking && has('no\\b', 'leave', 'later')) return this.choose('no')
    if (has('sleep', 'stand down', 'goodbye', 'good night')) return this.sleep()
    if (has('revenue', 'sales', 'money')) return this.tell('revenue')
    if (has('visitor', 'people', 'traffic', 'online')) return this.tell('visitors')
    if (has('server', 'latency', 'health', 'speed')) return this.tell('servers')
    if (has('update', 'brief', 'status', 'morning', 'hey')) return this.update()
    this.script(async () => {
      if (!this.view.open) await this.unfold()
      this.quote('you', text)
      this.set({ phase: 'thinking', choices: [], readout: null, focus: null })
      this.to({ think: 1 }, 0.4)
      let reply = 'I can report on revenue, visitors, servers and the last deploy.'
      try {
        if (this.options.onAsk) reply = await this.options.onAsk(text)
        else await this.wait(0.7)
      } catch {
        reply = 'I could not reach the model. Please ask again.'
      }
      this.to({ think: 0 }, 0.4)
      await this.read(reply)
      await this.settle()
    })
  }
  /** Level of the microphone (0 – 1) while it is open; null when it closes. */
  listenTo(level: (() => number) | null) {
    this.mic = level
    this.to({ listen: level ? 1 : 0 }, 0.3)
    if (level) {
      this.sounds.hush()
      this.voice = null
      this.set({ phase: this.view.phase === 'standby' ? 'standby' : 'listening' })
    } else if (this.view.phase === 'listening') this.set({ phase: 'ready' })
  }
  /** Fold everything back into the core. */
  sleep() {
    if (this.view.phase === 'standby') return
    this.script(async () => {
      this.set({ phase: 'standby', open: false, focus: null, choices: [], chosen: null, caption: null, readout: null, landed: false })
      this.shape('orb', 0.9)
      this.sounds.effect('shift')
      this.to({ floor: 0, face: 0, green: 0, alert: 0, listen: 0, think: 0, glitch: 0 }, 0.8)
      this.to({ wake: 0 }, 1.15, 'power3.inOut')
      gsap.delayedCall(2.5, () => this.view.phase === 'standby' && this.sounds.music(false))
    })
  }
  /** Start again from the beginning. */
  reset() {
    this.cancel()
    this.sounds.silence()
    gsap.killTweensOf([this.core, ...this.core.rings])
    Object.assign(this.core, restState())
    this.world?.become('orb', this.core)
    this.core.morph = 1
    this.failNext = false
    this.view = START_VIEW
    this.set({})
  }
  dispose() {
    this.cancel()
    this.sounds.silence()
    gsap.killTweensOf([this.core, ...this.core.rings])
    this.frames.clear()
  }

  // ── the script ──────────────────────────────────────────────────────────────────────────────────────────────
  private async unfold() {
    this.sounds.effect('open')
    this.set({ phase: 'thinking', open: true })
    this.to({ listen: 0 }, 0.4)
    this.to({ wake: 1 }, 1.25, 'expo.out')
    const ring = this.core.rings[DEPLOY]
    // the fault is there from the first second, long before it is mentioned
    gsap.to(ring, { whole: this.view.deploy === 'ok' ? 1 : 0.62, duration: 0.5, delay: 1.15, ease: 'power2.in' })
    await this.think(1.15)
  }
  private async briefing() {
    await this.say('morning')
    await this.wait(0.2)
    await this.topic('revenue')
    await this.topic('visitors')
    await this.topic('servers')
    if (this.view.deploy === 'ok') return this.settle()
    await this.fault()
  }
  private async topic(topic: Topic) {
    if (topic === 'revenue') {
      this.stage('revenue', 'city', [-0.62, 0.42])
      this.core.turn = -0.95
      this.to({ turn: 0.34 }, 3.6, 'sine.out')
      const total = `₹${rupees(this.revenue)}`
      this.call('revenue.today()', total)
      await this.wait(0.5)
      await this.say('revenue', {
        cues: [() => this.land({ label: 'revenue today', value: total, note: '▲ 12% on yesterday', tone: 'plain' })],
      })
    } else if (topic === 'visitors') {
      this.stage('visitors', 'globe', [-3.4, 0.34])
      // the turn ends with the first city in front, a little to the side, so that the lines to it are seen as arcs
      this.to({ turn: -0.9 }, 5.4, 'power2.out')
      this.call('visitors.live()', '1,284')
      await this.wait(0.45)
      await this.say('visitors', {
        cues: [
          () => this.land({ label: 'people online', value: '1,284', note: 'live', tone: 'plain' }),
          () => this.set({ readout: { label: 'people online', value: '1,284', note: 'Mumbai · 486', tone: 'plain' } }),
        ],
      })
    } else {
      this.stage('services', 'racks', [-0.75, 0.2])
      this.to({ turn: 0.42 }, 3.8, 'sine.out')
      this.call('servers.health()', 'p50 42 ms')
      await this.wait(0.45)
      await this.say('servers', { cues: [() => this.land({ label: 'response time', value: '42 ms', note: '5 of 6 services well', tone: 'plain' })] })
    }
    await this.wait(0.16)
  }
  private async fault() {
    this.set({ focus: 'services', landed: false, readout: null })
    this.shape('orb', 0.9)
    this.core.turn = 0
    this.core.tip = 0
    this.to({ floor: 0, face: 1 }, 1.0, 'power3.inOut')
    this.others(0.32)
    this.call('deploy.status()', 'failed 04:12')
    const ring = this.core.rings[DEPLOY]
    await this.wait(0.3)
    await this.say('alert', {
      cues: [
        () => {
          this.sounds.effect('alert')
          this.to({ alert: 1 }, 0.25)
          this.core.glitch = 1
          this.to({ glitch: 0 }, 0.7, 'power2.in')
          gsap.to(ring, { alert: 1, light: 1.5, whole: 0.5, duration: 0.3 })
          this.set({ landed: true, readout: { label: 'deploy v2.14.0', value: 'FAILED', note: 'health check 04:12', tone: 'bad' } })
        },
      ],
    })
    this.ask(false)
  }
  private ask(again: boolean) {
    this.set({
      phase: 'asking',
      chosen: null,
      choices: [
        { id: 'yes', label: again ? 'Try again' : 'Roll it back' },
        { id: 'details', label: 'Details' },
        { id: 'no', label: 'Leave it' },
      ],
    })
  }
  private async rollback() {
    const ring = this.core.rings[DEPLOY]
    const stop = this.failNext
    this.failNext = false
    // the real work starts now; the last step waits for it
    const work = Promise.resolve()
      .then(() => this.options.onRollback?.())
      .then((ok) => ok !== false, () => false)
    void this.say('rolling').catch(() => {})
    this.set({ phase: 'acting', deploy: 'rolling', focus: 'log', step: 0, landed: false, readout: { label: 'rolling back', value: '0%', note: 'v2.13.4', tone: 'plain' } })
    this.call('deploy.rollback()', 'running')
    this.logRate = 0
    this.to({ alert: 0 }, 0.6)
    gsap.to(ring, { whole: 0, duration: 0.45, ease: 'power2.in' })
    await this.wait(0.7)
    this.set({ choices: [], chosen: null })
    for (let i = 0; i < STEPS.length; i++) {
      const step = STEPS[i]
      const broken = stop && i === STUCK_AT
      const last = i === STEPS.length - 1
      this.push({ n: this.lineN, time: clockAt(this.now), source: step.source, text: step.text, result: '…', tone: 'step', mark: true })
      const line = this.log[this.log.length - 1]
      gsap.to(ring, { whole: broken ? step.share - 0.08 : step.share, duration: step.seconds, ease: 'power1.inOut' })
      await this.wait(step.seconds)
      const well = !broken && (!last || (await this.guard(work)))
      if (!well) return this.stuck(line)
      line.result = last ? 'done' : 'ok'
      line.tone = 'good'
      this.sounds.effect('click', 0.45 + i * 0.05)
      this.set({ step: i + 1, readout: { label: 'rolling back', value: `${Math.round(step.share * 100)}%`, note: step.source, tone: 'plain' } })
    }
    await this.wait(0.12)
    // whole again
    this.sounds.effect('lock')
    this.set({ deploy: 'ok', focus: null, readout: null, step: STEPS.length })
    this.shape('tick', 1.0)
    this.core.turn = -0.5
    this.to({ turn: 0 }, 1.5, 'power3.out')
    this.to({ alert: 0, green: 1 }, 0.35)
    this.core.shock = 0.001
    this.to({ shock: 1 }, 1.5, 'power2.out')
    this.others(1)
    for (const r of this.core.rings) gsap.fromTo(r, { jolt: 1 }, { jolt: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' })
    gsap.to(ring, { alert: 0, light: 1, duration: 0.3 })
    this.logRate = 5
    this.push({ n: this.lineN, time: clockAt(this.now), source: 'deploy', text: 'rollback complete', result: 'OK', tone: 'good', mark: true })
    this.call('deploy.status()', 'healthy')
    await this.wait(0.3)
    await this.say('done', { cues: [() => this.set({ readout: { label: 'all systems', value: 'GREEN', note: '6 of 6 services well', tone: 'good' } })] })
    await this.settle()
  }
  private async stuck(line: LogLine) {
    const ring = this.core.rings[DEPLOY]
    line.result = 'FAIL'
    line.tone = 'bad'
    this.sounds.effect('alert')
    this.set({ deploy: 'stuck', readout: { label: 'rollback', value: 'STOPPED', note: `step ${STUCK_AT + 1} of ${STEPS.length}`, tone: 'bad' } })
    this.to({ alert: 1 }, 0.2)
    this.core.glitch = 1
    this.to({ glitch: 0 }, 0.7, 'power2.in')
    gsap.to(ring, { whole: 0.26, duration: 0.35 })
    this.logRate = 5
    await this.wait(0.35)
    await this.say('stuck')
    this.ask(true)
  }
  /** Back to rest, awake: everything live, nothing in front. */
  private async settle() {
    await this.wait(0.5)
    this.others(1)
    if (this.view.deploy !== 'ok') gsap.to(this.core.rings[DEPLOY], { alert: 0, light: 1, whole: 0.62, duration: 0.6 })
    this.set({ phase: 'ready', focus: null, landed: false, readout: null, choices: [], chosen: null })
    this.shape('orb', 1.1)
    this.core.turn = 0
    this.core.tip = 0
    this.to({ floor: 0, face: 0, green: 0, alert: 0 }, 1.1, 'power3.inOut')
  }

  // ── small parts of the script ───────────────────────────────────────────────────────────────────────────────
  private stage(panel: PanelId, shape: ShapeName, [turn, tip]: [number, number]) {
    this.set({ phase: 'speaking', focus: panel, landed: false, readout: null })
    this.sounds.effect('shift')
    this.shape(shape, 0.95)
    this.core.turn = turn
    this.core.tip = tip
    this.to({ floor: 1, face: 0, alert: 0, green: 0 }, 1.0, 'power3.inOut')
  }
  private shape(name: ShapeName, seconds: number) {
    gsap.killTweensOf(this.core, 'turn,tip,morph')
    this.world?.become(name, this.core)
    this.to({ morph: 1 }, seconds, 'none')
  }
  private land(readout: NonNullable<View['readout']>) {
    this.set({ landed: true, readout })
  }
  private others(light: number) {
    this.core.rings.forEach((r, i) => i !== DEPLOY && gsap.to(r, { light, duration: 0.5 }))
  }
  private async think(seconds: number) {
    this.logRate = 16
    this.to({ think: 1 }, 0.3)
    await this.wait(seconds)
    this.logRate = 5
    this.to({ think: 0 }, 0.5)
  }
  private call(name: string, result: string) {
    this.set({ calls: [...this.view.calls.slice(-4), { n: (this.view.calls.at(-1)?.n ?? 0) + 1, name, result }] })
  }
  /** Say a recorded line. `cues` run on its key figures, in order. */
  private async say(id: LineId, { cues = [], tail = 0 }: { cues?: (() => void)[]; tail?: number } = {}) {
    const line: Line = LINES[id]
    if (line.who === 'jarvis' && this.view.phase !== 'acting') this.set({ phase: 'speaking' })
    this.set({ caption: { who: line.who, words: line.words, n: (this.view.caption?.n ?? 0) + 1 } })
    this.voice = { line, at: this.now, cues, ran: 0 }
    this.sounds.speak(line.src)
    await this.wait(line.seconds + tail)
  }
  /** Put a sentence on screen all at once. */
  private quote(who: 'jarvis' | 'you', text: string) {
    this.voice = null
    this.set({ caption: { who, words: text.split(/\s+/).map((t) => ({ text: t, at: 0, end: 0 })), n: (this.view.caption?.n ?? 0) + 1 } })
  }
  /** Read out a sentence there is no sound file of: with `onSpeak`, or else with the browser's own voice. */
  private async read(text: string) {
    const { onSpeak } = this.options
    const sound = onSpeak && !this.sounds.muted ? await this.guard(onSpeak(text).then(loadSound).catch(() => null)) : null
    let at = 0
    const words: Word[] = text.split(/\s+/).map((t) => {
      const start = at
      at += 0.12 + t.length * 0.052 + (/[.,!?]$/.test(t) ? 0.22 : 0)
      return { text: t, at: start, end: at - 0.04 }
    })
    if (sound?.seconds) {
      // spread the words over the real length
      const k = sound.seconds / at
      for (const w of words) Object.assign(w, { at: w.at * k, end: w.end * k })
      at = sound.seconds
    }
    // no loudness to follow: the core moves with the syllables that are due
    const beat = Array.from({ length: Math.ceil(at * 60) }, (_, i) => Math.round((0.45 + 0.45 * Math.sin(i * 0.42) * Math.sin(i * 0.11)) * 35).toString(36)).join('')
    this.set({ phase: 'speaking', caption: { who: 'jarvis', words, n: (this.view.caption?.n ?? 0) + 1 } })
    this.voice = { line: { src: '', who: 'jarvis', seconds: at, words, level: beat, high: beat }, at: this.now, cues: [], ran: 0 }
    this.sounds.hush()
    if (sound) this.sounds.speak(sound.url)
    else if (!this.sounds.muted && typeof speechSynthesis !== 'undefined') {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'en-GB'
      speechSynthesis.cancel()
      speechSynthesis.speak(u)
    }
    await this.wait(at + 0.3)
  }
  /** Say one sentence of your own. */
  tellYou(text: string) {
    this.script(async () => {
      if (!this.view.open) await this.unfold()
      await this.read(text)
      if (this.view.choices.length) this.set({ phase: 'asking' })
      else await this.settle()
    })
  }
  private answer(question: string, reply: string) {
    this.script(async () => {
      if (!this.view.open) await this.unfold()
      this.quote('you', question)
      await this.wait(0.5)
      await this.read(reply)
      if (this.view.choices.length) this.set({ phase: 'asking' })
      else await this.settle()
    })
  }

  // ── time ────────────────────────────────────────────────────────────────────────────────────────────────────
  private to(values: Partial<CoreState>, duration: number, ease = 'power2.out') {
    gsap.to(this.core, { ...values, duration, ease, overwrite: 'auto' })
  }
  private cancel() {
    this.run++
    this.pending.waits.forEach((t) => t.kill())
    this.pending.waits.clear()
    this.voice = null
    this.spoken = -1
    this.logRate = 5
  }
  /** Start a new script; whatever was being said or done before stops. */
  private script(body: () => Promise<void>) {
    this.cancel()
    this.sounds.hush()
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
    if (this.view.deploy === 'rolling') this.set({ deploy: 'failed', step: -1 })
    this.to({ think: 0, listen: 0 }, 0.3)
    body().catch((e) => {
      if (e !== CANCELLED) throw e
    })
  }
  private wait(seconds: number) {
    const run = this.run
    return new Promise<void>((done, stop) => {
      const t = gsap.delayedCall(Math.max(0, seconds), () => {
        this.pending.waits.delete(t)
        if (run === this.run) done()
        else stop(CANCELLED)
      })
      this.pending.waits.add(t)
    })
  }
  private async guard<T>(work: Promise<T>) {
    const run = this.run
    const value = await work
    if (run !== this.run) throw CANCELLED
    return value
  }
  private push(line: LogLine) {
    this.lineN++
    this.log = [...this.log.slice(-29), line]
    this.logShift = 0
  }

  /** One frame. */
  tick(dt: number) {
    this.now += dt
    const v = this.voice
    let level = 0
    let high = 0
    if (v) {
      this.spoken = this.now - v.at
      level = sample(v.line.level, this.spoken)
      high = sample(v.line.high, this.spoken)
      // key figures, on the word: the first cue goes with the first figure, and so on
      const said = v.line.words.filter((w) => w.key && w.at <= this.spoken).length
      while (v.ran < v.cues.length && said > v.ran) v.cues[v.ran++]()
      if (this.spoken > v.line.seconds) {
        this.voice = null
        this.spoken = Infinity
      }
    }
    if (this.mic) level = high = this.mic()
    const c = this.core
    c.level += (level - c.level) * (level > c.level ? 0.5 : 0.18)
    c.high += (high - c.high) * (high > c.high ? 0.6 : 0.24)

    // traffic
    this.logShift = Math.min(1, this.logShift + dt * Math.max(9, this.logRate * 1.4))
    this.logDue += dt * (this.view.open ? this.logRate : 0)
    while (this.logDue >= 1) {
      this.logDue -= 1
      const line = traffic(this.lineN, this.now, this.view.deploy === 'failed')
      // an order: the log, the takings and the page's figure move together (not while the figure is being read out)
      if (this.view.phase === 'ready' && this.lineN % 11 === 4 && this.revenue < REVENUE * 1.004) {
        const amount = [499, 1_299, 799, 1_499][this.lineN % 4]
        this.revenue += amount
        Object.assign(line, { source: 'order', text: `#48${this.lineN % 1000} paid`, result: `+₹${rupees(amount)}`, tone: 'good' })
      }
      this.push(line)
    }
    // the count of people moves a little, and stands still while it is being read out
    if (this.view.focus !== 'visitors') this.visitors = VISITORS + Math.round(4 * Math.sin(this.now * 0.7) + 3 * Math.sin(this.now * 1.9 + 1)) * (this.view.phase === 'ready' ? 1 : 0)
    this.load += (0.3 + 0.42 * c.think + 0.25 * c.level + (this.view.phase === 'acting' ? 0.22 : 0) - this.load) * Math.min(1, dt * 3)
    this.frames.forEach((fn) => fn(dt))
  }
  /** Is everything well? */
  get services() {
    return SERVICES.map((s, i) => ({ ...s, state: i === DEPLOY ? this.view.deploy : ('ok' as Deploy) }))
  }
}
