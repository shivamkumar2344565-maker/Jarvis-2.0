import geist from './assets/geist.woff2'
import geistExt from './assets/geist-ext.woff2'
import mono from './assets/martian-mono.woff2'
import monoExt from './assets/martian-mono-ext.woff2'

/** Geist and Martian Mono (both SIL Open Font License 1.1), loaded from the files next to this component. */
const EXT = 'U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0'
const FACES: [string, string, FontFaceDescriptors][] = [
  ['Core Sans', geist, { weight: '100 900' }],
  ['Core Sans', geistExt, { weight: '100 900', unicodeRange: EXT }],
  ['Core Mono', mono, { weight: '100 800', stretch: '75% 112.5%' }],
  ['Core Mono', monoExt, { weight: '100 800', stretch: '75% 112.5%', unicodeRange: EXT }],
]
let loading: Promise<unknown> | null = null
export function loadFonts() {
  loading ??= Promise.all(
    FACES.map(async ([family, url, more]) => {
      const face = new FontFace(family, `url(${url})`, more)
      document.fonts.add(face)
      await face.load()
    }),
  ).catch(() => {})
  return loading
}
