import alertUrl from './assets/alert.mp3'
import bedUrl from './assets/bed.mp3'
import clickUrl from './assets/click.mp3'
import lockUrl from './assets/lock.mp3'
import openUrl from './assets/open.mp3'
import shiftUrl from './assets/shift.mp3'

const EFFECTS = { alert: [alertUrl, 0.34], click: [clickUrl, 0.5], lock: [lockUrl, 0.62], open: [openUrl, 0.5], shift: [shiftUrl, 0.22] } as const
export type Effect = keyof typeof EFFECTS

/** Voices, effects and the quiet music under them. Plain audio elements, nothing to set up. */
export class Sounds {
  muted = false
  private voice: HTMLAudioElement | null = null
  private bed: HTMLAudioElement | null = null
  private ready = new Map<string, HTMLAudioElement>()

  /** Fetch a file before it is needed, so that it starts on time. */
  warm(urls: string[]) {
    for (const url of [...urls, ...Object.values(EFFECTS).map((e) => e[0]), bedUrl]) {
      if (this.ready.has(url)) continue
      const audio = new Audio(url)
      audio.preload = 'auto'
      this.ready.set(url, audio)
    }
  }
  private start(url: string, volume: number, loop = false) {
    if (this.muted) return null
    const audio = new Audio(url)
    audio.volume = volume
    audio.loop = loop
    void audio.play().catch(() => {})
    return audio
  }
  effect(name: Effect, volume = 1) {
    this.start(EFFECTS[name][0], EFFECTS[name][1] * volume)
  }
  speak(url: string) {
    this.hush()
    this.voice = this.start(url, 1)
  }
  hush() {
    this.voice?.pause()
    this.voice = null
  }
  music(on: boolean) {
    if (on && !this.bed) this.bed = this.start(bedUrl, 0.3, true)
    if (!on && this.bed) {
      this.bed.pause()
      this.bed = null
    }
  }
  silence() {
    this.hush()
    this.music(false)
  }
}

/** Get a spoken sentence ready to play, and find out how long it is (0: unknown). */
export function loadSound(source: Blob | string) {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  return new Promise<{ url: string; seconds: number }>((done, fail) => {
    const audio = new Audio()
    audio.onloadedmetadata = () => done({ url, seconds: Number.isFinite(audio.duration) ? audio.duration : 0 })
    audio.onerror = () => fail(new Error('This sound cannot be played.'))
    audio.src = url
  })
}
