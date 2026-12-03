import { Landmark } from '../ui/Landmarks'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Minus,
  Plus,
  LocateFixed,
  Layers3,
  Navigation2,
  MapPin,
} from 'lucide-react'
import { citiesFor, tableRoutes } from '../data/tableAtlas'
import { countries, routes, boardViewBox } from '../data/board'
import { events } from '../data/history'
import { cityById } from '../engine/missions'
import {
  colors,
  symbols,
  labels,
  eventIndex,
  roundEvents,
  type GameState,
} from '../engine/model'
import { incomeRows } from '../engine/economy'
import { validateAction } from '../engine/rules'
import { Compass, Piece, Res } from '../ui/Art'
export type Target = { kind: 'city' | 'route'; id: string }
type Camera = { x: number; y: number; k: number }
const epochTint = [
  '#ebddbc',
  '#eadfc0',
  '#e7e1bf',
  '#e3dfb9',
  '#dde2bd',
  '#dce6c4',
]
const base: Camera = { x: 0, y: 0, k: 1 }
const allGeometry = tableRoutes.map((r) => {
  const a = cityById.get(r.a)!,
    b = cityById.get(r.b)!,
    dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy),
    off = r.sea ? Math.min(28, len * 0.18) : 0
  return {
    r,
    a,
    b,
    ox: -dy / len,
    oy: dx / len,
    d:
      'M ' +
      a.x +
      ' ' +
      a.y +
      ' Q ' +
      ((a.x + b.x) / 2 - (dy / len) * off) +
      ' ' +
      ((a.y + b.y) / 2 + (dx / len) * off) +
      ' ' +
      b.x +
      ' ' +
      b.y,
  }
})
export function Board({
  s,
  choose,
  target,
  focus,
  building,
  networkId,
  mode = null,
  flat = false,
}: {
  s: GameState
  choose: (t: Target) => void
  target: Target | null
  focus: { city: string; n: number } | null
  building: boolean
  mode?: 'build' | 'route' | null
  flat?: boolean
  networkId: number | null
}) {
  const cities = citiesFor(s),
    geometry = s.table ? allGeometry : allGeometry.slice(0, routes.length)
  const ref = useRef<SVGSVGElement>(null),
    pointers = useRef(new Map<number, { x: number; y: number }>()),
    drag = useRef(false),
    start = useRef({ x: 0, y: 0 })
  const [unit, setUnit] = useState(1)
  const [cam, setCam] = useState(base),
    [legend, setLegend] = useState(false),
    [members, setMembers] = useState(false),
    [hover, setHover] = useState<string | null>(null),
    [travel, setTravel] = useState(false)
  useEffect(() => {
    const el = ref.current!
    const measure = () => setUnit(el.getScreenCTM()?.a || 1)
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    return () => observer.disconnect()
  }, [])
  const localProduction = useMemo(
    () =>
      s.phase === 'income'
        ? incomeRows(s, s.players[0]).filter((row) => row.city)
        : [],
    [s]
  )
  const effective = cam.k * unit
  const phaseEvent = events[eventIndex(s)],
    year = phaseEvent.year,
    prevEpoch = useRef('')
  const moveTo = (id: string) => {
    const c = cityById.get(id)
    if (!c) return
    setTravel(true)
    setCam({ k: 1.18, x: 450 - 1.18 * c.x, y: 340 - 1.18 * c.y })
  }
  useEffect(() => {
    if (focus) moveTo(focus.city)
  }, [focus])
  useEffect(() => {
    const key = s.round + '/' + s.phase
    if (s.phase === 'event' && prevEpoch.current !== key) {
      prevEpoch.current = key
      moveTo(phaseEvent.focus)
    }
    if (s.phase === 'income') setCam(base)
  }, [s.phase, s.round, phaseEvent.focus])
  useEffect(() => {
    if (!travel) return
    const t = setTimeout(() => setTravel(false), 500)
    return () => clearTimeout(t)
  }, [travel])
  function point(clientX: number, clientY: number) {
    const svg = ref.current!,
      pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    return pt.matrixTransform(svg.getScreenCTM()!.inverse())
  }
  function zoom(f: number, x = 450, y = 340) {
    setCam((c) => {
      const k = Math.max(0.75, Math.min(4.5, c.k * f)),
        ratio = k / c.k
      return { k, x: x - (x - c.x) * ratio, y: y - (y - c.y) * ratio }
    })
  }
  useEffect(() => {
    const svg = ref.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const p = point(e.clientX, e.clientY)
      zoom(Math.exp(-e.deltaY * 0.0018), p.x, p.y)
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [])
  function pick(t: Target) {
    if (!drag.current) choose(t)
  }
  const marks = useMemo(() => {
    const boxes: { l: number; t: number; r: number; b: number }[] = []
    return cities.map((c) => {
      const left = [
        'Brüssel',
        'Zürich',
        'Lissabon',
        'London',
        'Madrid',
        'Oslo',
        'Paris',
        'Frankfurt',
      ].includes(c.id)
      const offsets = [
        { x: left ? -9 : 9, y: c.id === 'Helsinki' ? -9 : 4, left },
        { x: left ? -9 : 9, y: 16, left },
        { x: left ? -9 : 9, y: -11, left },
        { x: left ? 9 : -9, y: 4, left: !left },
      ]
      const width = c.name.length * 6.6
      for (const o of offsets) {
        const x = c.x * effective + o.x,
          y = c.y * effective + o.y,
          l = x - (o.left ? width : 0),
          b = { l: l - 2, t: y - 12, r: l + width + 2, b: y + 3 }
        if (
          !boxes.some((a) => b.l < a.r && a.l < b.r && b.t < a.b && a.t < b.b)
        ) {
          boxes.push(b)
          return o
        }
      }
      return null
    })
  }, [effective, cities])
  return (
    <div className="board">
      <svg
        aria-label="Interaktive Europakarte"
        className="board-svg"
        viewBox={s.table ? '50 -160 920 920' : boardViewBox}
        ref={ref}
        onPointerDown={(e) => {
          drag.current = false
          start.current = { x: e.clientX, y: e.clientY }
          pointers.current.set(e.pointerId, point(e.clientX, e.clientY))
          if (e.target instanceof Element)
            e.target.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const old = pointers.current.get(e.pointerId)
          if (!old) return
          const now = point(e.clientX, e.clientY)
          if (
            Math.hypot(
              e.clientX - start.current.x,
              e.clientY - start.current.y
            ) > 3
          )
            drag.current = true
          const other = [...pointers.current.entries()].find(
            ([id]) => id !== e.pointerId
          )?.[1]
          if (other) {
            drag.current = true
            const factor =
              Math.hypot(now.x - other.x, now.y - other.y) /
              Math.max(1, Math.hypot(old.x - other.x, old.y - other.y))
            zoom(factor, other.x, other.y)
          } else if (drag.current)
            setCam((c) => ({
              ...c,
              x: c.x + now.x - old.x,
              y: c.y + now.y - old.y,
            }))
          pointers.current.set(e.pointerId, now)
        }}
        onPointerUp={(e) => pointers.current.delete(e.pointerId)}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      >
        <defs>
          <pattern
            id="grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M48 0H0V48"
              fill="none"
              stroke="#90b4b1"
              strokeWidth=".45"
            />
          </pattern>
          <pattern
            id="paper"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <image href="/art/papier.png" width="100" height="100" />
          </pattern>
          <filter id="shelfShadow" x="-4%" y="-4%" width="108%" height="110%">
            <feDropShadow
              dx="1.5"
              dy="4"
              stdDeviation="1.7"
              floodColor="#294647"
              floodOpacity=".65"
            />
          </filter>

          <linearGradient id="land" x2=".8" y2="1">
            <stop stopColor={epochTint[Math.floor(eventIndex(s) / 2)]} />
            <stop offset="1" stopColor="#ccbe9b" />
          </linearGradient>
        </defs>
        <g
          transform={
            'translate(' + cam.x + ' ' + cam.y + ') scale(' + cam.k + ')'
          }
          style={{ transition: travel ? 'transform .48s ease' : undefined }}
        >
          <rect x="-3000" y="-3000" width="6000" height="6000" fill="#709394" />
          <rect
            x="-3000"
            y="-3000"
            width="6000"
            height="6000"
            fill="url(#grid)"
          />
          <g
            filter={flat ? undefined : 'url(#shelfShadow)'}
            stroke="#a39777"
            strokeWidth=".85"
          >
            {countries.map((c) => (
              <path
                key={c.id}
                d={c.path}
                fill={
                  members &&
                  c.joined !== null &&
                  year >= c.joined &&
                  (!c.left || year < c.left)
                    ? '#acc39a'
                    : 'url(#land)'
                }
              />
            ))}
          </g>
          {s.table && !members && (
            <image
              href="/art/atlas3.webp"
              x="65"
              y="-152"
              width="900"
              height="900"
              pointerEvents="none"
            />
          )}
          {!s.table && !flat && (
            <image
              href="/art/relief.webp"
              x="-500"
              y="-400"
              width="1900"
              height="1500"
              opacity=".53"
              style={{ mixBlendMode: 'multiply' }}
              pointerEvents="none"
            />
          )}
          <g className="sea-names">
            <text x="100" y="365" transform="rotate(-16 100 365)">
              ATLANTIK
            </text>
            <text x="350" y="187">
              NORDSEE
            </text>
            <text x="415" y="610">
              MITTELMEER
            </text>
          </g>
          <rect
            x="-650"
            y="-720"
            width="2300"
            height="2150"
            fill="url(#paper)"
            opacity=".085"
            pointerEvents="none"
          />
          {geometry.map(({ r, a, b, d, ox, oy }) => {
            const owners = s.players.filter((p) => p.routes.includes(r.id)),
              available =
                mode === 'route' &&
                !validateAction(s, { type: 'route', route: r.id }),
              selected = target?.id === r.id
            return (
              <g
                className="map-pick"
                key={r.id}
                opacity={mode === 'route' && !available && !selected ? 0.26 : 1}
                role="button"
                aria-label={'Route ' + a.name + '–' + b.name}
                tabIndex={0}
                onClick={() => pick({ kind: 'route', id: r.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    choose({ kind: 'route', id: r.id })
                  }
                }}
              >
                <title>
                  {r.a} – {r.b} · {r.sea ? 'Seeweg' : 'Landroute'}
                </title>
                <path
                  d={d}
                  fill="none"
                  stroke={
                    selected ? '#ffe59b' : available ? '#f5cb58' : '#756e5e'
                  }
                  strokeWidth={selected || available ? 4 : 1.6}
                  strokeDasharray={r.sea ? '4 5' : undefined}
                />
                {r.border && eventIndex(s) < 6 && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#934c48"
                    strokeDasharray="4 5"
                    strokeWidth="2.4"
                  />
                )}
                {r.border &&
                  roundEvents(s).includes(6) &&
                  s.phase === 'event' && (
                    <path
                      className="barrier-fade"
                      d={d}
                      fill="none"
                      stroke="#984b43"
                      strokeDasharray="4 5"
                      strokeWidth="3.5"
                    />
                  )}
                {owners.map((p, i) => (
                  <g
                    key={p.id}
                    opacity={
                      networkId !== null && networkId !== p.id ? 0.35 : 1
                    }
                    transform={
                      'translate(' +
                      ox * (i ? 3 : -1.5) +
                      ' ' +
                      oy * (i ? 3 : -1.5) +
                      ')'
                    }
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke={r.sea ? '#e4f2e8' : '#695843'}
                      strokeWidth={r.sea ? 3 : 7}
                      strokeDasharray={r.sea ? '2 8' : '2 4'}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#414944"
                      strokeWidth={r.sea ? 1 : 4}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={colors[p.color]}
                      strokeWidth={r.sea ? 3 : 2.6}
                      strokeDasharray={r.sea ? '5 6' : undefined}
                    />
                  </g>
                ))}
                <path d={d} stroke="transparent" strokeWidth="13" fill="none" />
              </g>
            )
          })}
          {cities.map((c, i) => {
            const owners = s.players.filter((p) =>
              p.buildings.some((b) => b.city === c.id)
            )
            const produced = localProduction
              .filter((row) => row.city === c.id)
              .reduce(
                (n, row) =>
                  n + Object.values(row.values).reduce((a, b) => a + b, 0),
                0
              )
            const active = target?.id === c.id,
              open =
                s.phase === 'draft'
                  ? !owners.length
                  : building &&
                    mode === 'build' &&
                    (['office', 'center', 'research', 'culture'] as const).some(
                      (kind) =>
                        !validateAction(s, { type: 'build', kind, city: c.id })
                    ),
              mark = marks[i]
            return (
              <g
                key={c.id}
                opacity={mode === 'build' && !open && !active ? 0.5 : 1}
                transform={'translate(' + c.x + ' ' + c.y + ')'}
                className="map-pick"
                role="button"
                data-city={c.id}
                aria-label={'Stadt ' + c.name}
                tabIndex={0}
                onMouseEnter={() => setHover(c.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => pick({ kind: 'city', id: c.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    choose({ kind: 'city', id: c.id })
                  }
                }}
              >
                <g
                  transform={
                    'scale(' +
                    1 / (Math.sqrt(cam.k) * Math.max(0.7, unit)) +
                    ')'
                  }
                >
                  {((c.id === 'Berlin' && roundEvents(s).includes(6)) ||
                    (['Sofia', 'Bukarest'].includes(c.id) &&
                      roundEvents(s).includes(9))) &&
                    ['event', 'income'].includes(s.phase) && (
                      <circle
                        className="milestone-glow"
                        r="17"
                        fill="#e1c88855"
                        stroke="#fcdd89"
                      />
                    )}
                  {!flat && !owners.length && (effective > 0.64 || active) && (
                    <g
                      transform="translate(-13 -17) scale(.43)"
                      opacity={mode && !open && !active ? 0.52 : 0.94}
                    >
                      <Landmark city={c.id} />
                    </g>
                  )}
                  {(open || active) && (
                    <circle
                      r="11"
                      fill="none"
                      stroke={active ? '#fff8b6' : '#f3d37e'}
                      strokeWidth="3"
                    />
                  )}
                  <circle
                    r={owners.length ? 6 : 3.8}
                    fill={owners.length ? colors[owners[0].color] : '#3a514e'}
                    stroke="#f8ebc9"
                    strokeWidth="2"
                  />
                  {owners.map((p, j) => {
                    const b = p.buildings.find((b) => b.city === c.id)!
                    return (
                      <g
                        key={p.id}
                        className="build-piece"
                        opacity={
                          networkId !== null && networkId !== p.id ? 0.45 : 1
                        }
                        transform={
                          'translate(' +
                          (-13 + j * 10) +
                          ' ' +
                          (-25 - j * 3) +
                          ') scale(.72)'
                        }
                      >
                        <Piece
                          color={colors[p.color]}
                          kind={b.level === 2 ? 'center' : 'office'}
                        />
                        <text
                          x="19"
                          y="24"
                          fontSize="7"
                          textAnchor="middle"
                          fill="#201e19"
                          paintOrder="stroke"
                          stroke="#fff1d2"
                          strokeWidth="1.4"
                        >
                          {symbols[p.color]}
                        </text>
                        {b.extension && (
                          <g transform="translate(18 -3) scale(.8)">
                            <Piece color={colors[p.color]} kind={b.extension} />
                          </g>
                        )}
                      </g>
                    )
                  })}
                  {produced > 0 && (
                    <text className="income-float" y="-23" textAnchor="middle">
                      +{produced}
                    </text>
                  )}
                </g>
                {mark && (
                  <text
                    className="city-name"
                    x={mark.x / effective}
                    y={mark.y / effective}
                    textAnchor={mark.left ? 'end' : 'start'}
                    fontSize={12 / effective}
                  >
                    {c.name}
                  </text>
                )}
                <circle r="9" fill="transparent" />
              </g>
            )
          })}
        </g>
      </svg>
      <div className="map-stamp" hidden>
        <Navigation2 size={14} /> Europakarte <span>·</span> {phaseEvent.date}
      </div>
      <div className="map-zoom">
        <button
          title="Vergrößern"
          aria-label="Vergrößern"
          onClick={() => zoom(1.25)}
        >
          <Plus />
        </button>
        <button
          title="Verkleinern"
          aria-label="Verkleinern"
          onClick={() => zoom(0.8)}
        >
          <Minus />
        </button>
        <button
          aria-label="Kartenansicht zurücksetzen"
          title="Kartenansicht zurücksetzen"
          onClick={() => setCam(base)}
        >
          <LocateFixed />
        </button>
        <button
          aria-label="Kartenlegende"
          title="Kartenlegende"
          onClick={() => setLegend(!legend)}
        >
          <Layers3 />
        </button>
      </div>
      {legend && (
        <div className="map-key">
          <b>Kartenlegende</b>
          <span>━ Landroute　┄ Seeweg</span>
          <span>Rot gestrichelt · Ost-West-Aufpreis vor 1989</span>
          <label className="check">
            <input
              type="checkbox"
              checked={members}
              onChange={(e) => setMembers(e.target.checked)}
            />{' '}
            Mitgliedschaft EGKS / EG / EU
          </label>
          <small>
            Jahresende · heutige Küsten und Orientierungsgrenzen. Spielrouten
            sind abstrahiert.
          </small>
        </div>
      )}
      <Compass className="map-compass" />
      {hover && (
        <div className="map-tooltip">
          <MapPin size={16} />
          <strong>{hover}</strong>
          <Res r={cityById.get(hover)!.resource} />
          <span>{labels[cityById.get(hover)!.resource]}</span>
        </div>
      )}
    </div>
  )
}
