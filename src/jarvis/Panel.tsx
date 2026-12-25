import type { ReactNode } from 'react'
import type { PanelId } from './data'
import { PANELS } from './layout'
import { useView } from './use-assistant'

/** A pane of the page. It comes forward while the assistant talks about it; the others step back. */
export function Panel({ id, title, code, aside, onOpen, children }: { id: PanelId; title: string; code: string; aside?: ReactNode; onOpen?: () => void; children: ReactNode }) {
  const view = useView()
  const box = PANELS[id]
  const state = view.focus === id ? 'front' : view.focus ? 'back' : 'rest'
  const ask = onOpen && view.open && (view.phase === 'ready' || view.phase === 'speaking')
  return (
    <div className="jv-slot jv-zone" data-panel={id} data-side={box.x < 700 ? 'left' : 'right'} style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
      <section className="jv-panel" data-state={state} data-landed={state === 'front' && view.landed} data-bad={id === 'services' && state === 'front' && view.landed && view.deploy === 'failed' && view.readout?.tone === 'bad'} aria-label={title}>
        <header className="jv-head">
          <i className="jv-head__dot" />
          <h2>{title}</h2>
          <span className="jv-head__aside">{aside}</span>
          {ask ? (
            <button className="jv-ask" type="button" onClick={onOpen} aria-label={`Ask about ${title}`}>
              ask
            </button>
          ) : (
            <span className="jv-code">{code}</span>
          )}
        </header>
        <div className="jv-body">{children}</div>
        <i className="jv-corner" data-at="tl" />
        <i className="jv-corner" data-at="tr" />
        <i className="jv-corner" data-at="bl" />
        <i className="jv-corner" data-at="br" />
      </section>
    </div>
  )
}

/** Figures on wheels: each digit turns to its new place. */
export function Roll({ text }: { text: string }) {
  return (
    <span className="jv-roll" role="text" aria-label={text}>
      {[...text].map((c, i) => {
        const at = text.length - i
        return /\d/.test(c) ? (
          <span key={`d${at}`} className="jv-wheel" aria-hidden>
            <span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <b key={d}>{d}</b>
              ))}
            </span>
          </span>
        ) : (
          <span key={`c${at}${c}`} aria-hidden>
            {c}
          </span>
        )
      })}
    </span>
  )
}
