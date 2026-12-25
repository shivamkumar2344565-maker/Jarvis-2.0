import { useMemo, useRef, useState } from 'react'
import { AGENDA, CITIES, DEPLOY, HOURS, REVENUE_YESTERDAY, SERVICES, STEPS, YESTERDAY, rupees, thousands } from './data'
import { landDots } from './core/land'
import { Panel, Roll } from './Panel'
import { useAssistant, useDraw, useView } from './use-assistant'

const hash = (n: number) => {
  const s = Math.sin(n * 91.7) * 43758.5453
  return s - Math.floor(s)
}

// ── the log ─────────────────────────────────────────────────────────────────────────────────────────────────────
const ROWS = 21
const ROW_H = 12.4
export function LogPanel() {
  const a = useAssistant()
  const view = useView()
  const list = useRef<HTMLDivElement>(null)
  const rows = useRef<(HTMLDivElement | null)[]>([])
  const shown = useRef<string[]>([])
  useDraw(() => {
    if (list.current) list.current.style.transform = `translateY(${((1 - a.logShift) * ROW_H).toFixed(2)}px)`
    const from = a.log.length - ROWS
    for (let i = 0; i < ROWS; i++) {
      const row = rows.current[i]
      const line = a.log[from + i]
      if (!row || !line) continue
      const key = `${line.n}${line.result}${line.tone}`
      if (shown.current[i] === key) continue
      shown.current[i] = key
      const [time, source, text, result] = row.children
      time.textContent = line.time
      source.textContent = line.source
      text.textContent = line.text
      result.textContent = line.result
      row.dataset.tone = line.tone
      row.dataset.mark = String(!!line.mark)
    }
  })
  const running = view.step >= 0
  return (
    <Panel id="log" title="System log" code="tail -f" aside={running ? `step ${Math.min(view.step + 1, STEPS.length)} / ${STEPS.length}` : 'live'}>
      <div className="jv-log" data-running={view.deploy === 'rolling'}>
        <div ref={list}>
          {Array.from({ length: ROWS }, (_, i) => (
            <div key={i} className="jv-log__row" ref={(el) => void (rows.current[i] = el)}>
              <time />
              <b />
              <span />
              <em />
            </div>
          ))}
        </div>
      </div>
      <div className="jv-steps" data-on={running} data-stuck={view.deploy === 'stuck'}>
        {STEPS.map((s, i) => (
          <i key={s.text} data-done={i < view.step} data-now={i === view.step && view.deploy === 'rolling'} data-bad={i === view.step && view.deploy === 'stuck'} />
        ))}
      </div>
    </Panel>
  )
}

// ── services: a small copy of each ring ─────────────────────────────────────────────────────────────────────────
const WORD = { failed: 'failed', rolling: 'rolling', stuck: 'stopped', ok: 'healthy' } as const
export function ServicesPanel() {
  const a = useAssistant()
  const view = useView()
  const arcs = useRef<(SVGCircleElement | null)[]>([])
  const bars = useRef<(SVGPathElement | null)[]>([])
  useDraw(() => {
    SERVICES.forEach((_, i) => {
      const whole = a.core.rings[i].whole
      arcs.current[i]?.setAttribute('stroke-dasharray', `${(whole * 100).toFixed(1)} 100`)
      // the last eighteen checks, two a second
      const t = a.now * 2
      const first = Math.floor(t)
      let d = ''
      for (let k = 0; k < 18; k++) {
        const n = first - 17 + k
        const down = i === DEPLOY && view.deploy !== 'ok' && k > 3
        const h = down ? 1.2 : 2 + 8 * hash(n * 3.1 + i * 17) * (0.55 + 0.45 * hash(i + 2))
        d += `M${(k * 4 - (t - first) * 4 + 3).toFixed(2)} 11v${(-h).toFixed(1)}`
      }
      bars.current[i]?.setAttribute('d', d)
    })
  })
  const well = view.deploy === 'ok'
  return (
    <Panel id="services" title="Services" code="6 rings" aside={well ? '6 / 6 well' : '5 / 6 well'} onOpen={() => a.tell('servers')}>
      <ul className="jv-services">
        {SERVICES.map((s, i) => {
          const state = i === DEPLOY ? view.deploy : 'ok'
          return (
            <li key={s.id} data-state={state} data-api={s.id === 'api'}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                <circle cx="8" cy="8" r="6" className="jv-arc-bg" />
                <circle cx="8" cy="8" r="6" className="jv-arc" pathLength={100} ref={(el) => void (arcs.current[i] = el)} transform="rotate(-90 8 8)" />
                <circle cx="8" cy="8" r="1.8" className="jv-arc-dot" />
              </svg>
              <b>{s.name}</b>
              <span>{i === DEPLOY && well ? 'v2.13.4' : s.note}</span>
              <svg className="jv-checks" width="72" height="12" aria-hidden>
                <path ref={(el) => void (bars.current[i] = el)} />
              </svg>
              <em>{i === DEPLOY ? WORD[view.deploy] : `${s.ms} ms`}</em>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

// ── the machine ─────────────────────────────────────────────────────────────────────────────────────────────────
const WAVE = 90
export function ComputePanel() {
  const a = useAssistant()
  const paths = useRef<(SVGPathElement | null)[]>([])
  const fills = useRef<(SVGPathElement | null)[]>([])
  const labels = useRef<(HTMLElement | null)[]>([])
  const past = useRef([0, 1, 2].map((k) => Array.from({ length: WAVE }, (_, i) => 0.3 + 0.2 * hash(i + k * 31))))
  const due = useRef(0)
  useDraw((dt) => {
    due.current += dt * 24
    while (due.current >= 1) {
      due.current -= 1
      const t = a.now
      const jitter = (k: number) => 0.5 + 0.5 * Math.sin(t * (3 + k * 2.1) + k) * Math.sin(t * (7.3 + k)) + (hash(Math.floor(t * 24) + k * 7) - 0.5) * 0.5
      const next = [a.load * 0.85 + 0.12 * jitter(0), 0.58 + 0.05 * jitter(1) + a.load * 0.1, 0.12 + a.load * 0.5 * jitter(2) + 0.1 * jitter(1)]
      past.current.forEach((p, k) => {
        p.push(Math.min(0.98, Math.max(0.03, next[k])))
        p.shift()
      })
      const now = past.current.map((p) => p[WAVE - 1])
      const text = [`${Math.round(now[0] * 100)}%`, `${(now[1] * 32).toFixed(1)} GB`, `${Math.round(now[2] * 940)} Mb/s`]
      labels.current.forEach((el, k) => el && Math.floor(t * 24) % 4 === 0 && (el.textContent = text[k]))
    }
    past.current.forEach((p, k) => {
      const d = p.map((v, i) => `${i ? 'L' : 'M'}${((i - due.current) * 2.02).toFixed(2)} ${(29 - v * 27).toFixed(2)}`).join('')
      paths.current[k]?.setAttribute('d', d)
      fills.current[k]?.setAttribute('d', `${d}V31H0Z`)
    })
  })
  return (
    <Panel id="compute" title="Compute" code="node 04" aside="bom-1a">
      <div className="jv-waves">
        {['CPU', 'MEM', 'NET'].map((name, k) => (
          <div key={name} data-k={k}>
            <span>{name}</span>
            <svg width="176" height="32" aria-hidden>
              <path className="jv-wave-fill" ref={(el) => void (fills.current[k] = el)} />
              <path className="jv-wave" ref={(el) => void (paths.current[k] = el)} />
            </svg>
            <em ref={(el) => void (labels.current[k] = el)}>{['38%', '18.9 GB', '212 Mb/s'][k]}</em>
          </div>
        ))}
      </div>
    </Panel>
  )
}

// ── takings ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function RevenuePanel() {
  const a = useAssistant()
  const [total, setTotal] = useState(a.revenue)
  useDraw(() => {
    if (a.revenue !== total) setTotal(a.revenue)
  })
  const today = HOURS[HOURS.length - 1]
  const top = Math.max(...YESTERDAY) * 1.06
  const x = (h: number) => 6 + h * 12.35
  const y = (v: number) => 74 - (v / top) * 68
  const line = YESTERDAY.map((v, h) => `${h ? 'L' : 'M'}${x(h).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const up = Math.round((total / REVENUE_YESTERDAY - 1) * 100)
  return (
    <Panel id="revenue" title="Revenue today" code="INR" aside="since 00:00" onOpen={() => a.tell('revenue')}>
      <div className="jv-money">
        <strong>
          ₹<Roll text={rupees(total)} />
        </strong>
        <span className="jv-up">
          ▲ {up}%<i className="jv-stroke" />
        </span>
      </div>
      <svg className="jv-hours" width="298" height="90" aria-hidden>
        {[0, 6, 12, 18].map((h) => (
          <g key={h}>
            <path d={`M${x(h)} 4V76`} className="jv-grid" />
            <text x={x(h)} y="88">
              {String(h).padStart(2, '0')}
            </text>
          </g>
        ))}
        {today.map((v, h) => (
          <rect key={h} x={x(h) - 4} width="8" y={y(v)} height={74 - y(v)} rx="1.5" data-now={h === today.length - 1} />
        ))}
        <path d={line} className="jv-yesterday" />
        <path d={`M${x(9.68)} 2V76`} className="jv-now" />
      </svg>
      <dl className="jv-facts">
        <div>
          <dt>orders</dt>
          <dd>318</dd>
        </div>
        <div>
          <dt>average</dt>
          <dd>₹1,517</dd>
        </div>
        <div>
          <dt>yesterday</dt>
          <dd>₹{rupees(REVENUE_YESTERDAY)}</dd>
        </div>
      </dl>
    </Panel>
  )
}

// ── who is here ─────────────────────────────────────────────────────────────────────────────────────────────────
const MAP_W = 298
const MAP_H = 118
const onMap = (lon: number, lat: number) => [((lon + 168) / 350) * MAP_W, ((74 - lat) / 126) * MAP_H] as const
export function VisitorsPanel() {
  const a = useAssistant()
  const land = useMemo(() => landDots(3.7, false).map(([lon, lat]) => onMap(lon, lat)).map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join(''), [])
  const [count, setCount] = useState(a.visitors)
  const flows = useRef<(SVGPathElement | null)[]>([])
  const pulses = useRef<(SVGCircleElement | null)[]>([])
  const home = onMap(...CITIES[0].at)
  useDraw(() => {
    if (a.visitors !== count) setCount(a.visitors)
    CITIES.forEach((c, i) => {
      // someone arrives: the city rings, and a spark runs to the first one
      const every = 2.2 + (486 - c.people) / 130
      const t = ((a.now + i * 1.37) % every) / 1.1
      const el = pulses.current[i]
      if (el) {
        el.setAttribute('r', (2 + t * 9).toFixed(2))
        el.style.opacity = String(t < 1 ? (1 - t) * 0.8 : 0)
      }
      flows.current[i]?.setAttribute('stroke-dashoffset', (12 - Math.min(1, t) * 124).toFixed(1))
    })
  })
  return (
    <Panel id="visitors" title="Visitors now" code="live" aside="9 cities" onOpen={() => a.tell('visitors')}>
      <div className="jv-people">
        <strong>
          <Roll text={thousands(count)} />
          <i className="jv-stroke" />
        </strong>
        <span>people online</span>
      </div>
      <svg className="jv-map" width={MAP_W} height={MAP_H} aria-hidden>
        <path d={land} className="jv-land" />
        {CITIES.map((c, i) => {
          const [x, y] = onMap(...c.at)
          const bow = Math.min(34, Math.abs(home[0] - x) * 0.28)
          const d = `M${x} ${y}Q${(x + home[0]) / 2} ${Math.min(y, home[1]) - bow} ${home[0]} ${home[1]}`
          return (
            <g key={c.name}>
              {i > 0 && <path d={d} className="jv-route" />}
              {i > 0 && <path d={d} className="jv-flow" pathLength={100} strokeDasharray="12 200" ref={(el) => void (flows.current[i] = el)} />}
              <circle cx={x} cy={y} className="jv-ping" ref={(el) => void (pulses.current[i] = el)} />
              <circle cx={x} cy={y} r={1.2 + Math.sqrt(c.people) / 9} className="jv-city" />
            </g>
          )
        })}
      </svg>
      <ol className="jv-cities">
        {CITIES.slice(0, 4).map((c) => (
          <li key={c.name} data-first={c === CITIES[0]}>
            <span>{c.name}</span>
            <i style={{ width: `${(c.people / CITIES[0].people) * 100}%` }} />
            <em>{c.people}</em>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

// ── the day ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function TodayPanel() {
  const share = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return ((h + m / 60 - 8) / 12) * 100
  }
  return (
    <Panel id="today" title="Today" code="fri 25 dec" aside="24° clear">
      <div className="jv-day" aria-hidden>
        <i className="jv-day__now" style={{ left: `${share('09:41')}%` }} />
        {AGENDA.map((e) => (
          <i key={e.at} style={{ left: `${share(e.at)}%` }} />
        ))}
      </div>
      <ul className="jv-agenda">
        {AGENDA.map((e, i) => (
          <li key={e.at} data-next={i === 0}>
            <time>{e.at}</time>
            <b>{e.what}</b>
            <span>{e.who}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
