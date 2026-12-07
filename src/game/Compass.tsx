/**
 * Europakompass als gezeichnete Scheibe (Ersatz ohne WebGL und kleines Bild bei fremden Zügen).
 * Feldgrößen entsprechen den Gewichten aus balance.ts. Die Scheibe dreht sich, der Zeiger oben steht fest.
 * onStop meldet, wenn die Scheibe wirklich stillsteht – erst dann darf das Ergebnis erscheinen.
 */
import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, BookOpen, Cog, Euro, Pause, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react'
import { BALANCE, sectorName, type SectorId } from '../core/balance'

export const COMPASS_FILL: Record<SectorId, string> = {
  kapital: '#c9962c',
  industrie: '#5f6b77',
  wissen: '#2c74b5',
  wahl: '#3f8a4c',
  raub: '#c4532f',
  sabotage: '#7d2230',
  aussetzen: '#1c252d',
}
export const COMPASS_SYMBOL: Record<SectorId, string> = {
  kapital: '€',
  industrie: '⚙︎',
  wissen: '✎',
  wahl: '★',
  raub: '⇄',
  sabotage: '⚠︎',
  aussetzen: '⏸︎',
}
const SECTOR_ICON: Record<SectorId, LucideIcon> = {
  kapital: Euro,
  industrie: Cog,
  wissen: BookOpen,
  wahl: Sparkles,
  raub: ArrowLeftRight,
  sabotage: TriangleAlert,
  aussetzen: Pause,
}
/** Feldsymbol als Vektor-Icon für die Oberfläche (die Scheibe selbst zeichnet COMPASS_SYMBOL) */
export function SectorIcon({ id, size = 18 }: { id: SectorId; size?: number }) {
  const I = SECTOR_ICON[id]
  return <I size={size} strokeWidth={2.2} aria-hidden="true" />
}
/** Kurze Beschriftung auf der Scheibe */
export const COMPASS_LABEL: Record<SectorId, string> = {
  kapital: 'KAPITAL',
  industrie: 'INDUSTRIE',
  wissen: 'WISSEN',
  wahl: 'FREIE WAHL',
  raub: 'RAUB',
  sabotage: 'SABOTAGE',
  aussetzen: 'AUSSETZEN',
}
export function spans() {
  const list = BALANCE.compass.sectors
  const sum = list.reduce((a, b) => a + b.weight, 0) || 1
  let at = 0
  return list.map((x) => {
    const from = at
    at += (x.weight / sum) * 360
    return { id: x.id, from, to: at, share: x.weight / sum }
  })
}
/** Lage des Ergebnisses auf der Scheibe in Grad (im Uhrzeigersinn ab Norden) */
export function targetAngle(result: { sector: SectorId; angle: number }) {
  const s = spans().find((x) => x.id === result.sector)!
  return s.from + (s.to - s.from) * (0.12 + 0.76 * result.angle)
}
/** Neue Drehung der Scheibe: mehrere volle Umdrehungen vorwärts, dann liegt das Ziel unter dem Zeiger. */
export function nextRotation(current: number, result: { sector: SectorId; angle: number }, reduce?: boolean) {
  const want = (((360 - targetAngle(result)) % 360) + 360) % 360
  let r = Math.floor(current / 360) * 360 + want
  if (r <= current) r += 360
  return r + (reduce ? 0 : 4 * 360)
}
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
}
export const SPIN_MS = 3200

/** result: Feld und Lage im Feld (0–1) aus dem Spielprotokoll; spinKey startet die Animation. */
export function CompassDial({
  result,
  spinKey,
  size = 260,
  reduce,
  onStop,
}: {
  result: { sector: SectorId; angle: number } | null
  spinKey: number
  size?: number
  reduce?: boolean
  onStop?: (spinKey: number) => void
}) {
  const sp = spans()
  const [rot, setRot] = useState(0)
  const [stopped, setStopped] = useState(true)
  const stopRef = useRef(onStop)
  stopRef.current = onStop
  useEffect(() => {
    if (!result) return
    setStopped(false)
    setRot((r) => nextRotation(r, result, reduce))
    // Ende der Drehung: Übergangsdauer abwarten (transitionend kann bei verdecktem Tab ausbleiben)
    const t = setTimeout(
      () => {
        setStopped(true)
        stopRef.current?.(spinKey)
      },
      reduce ? 30 : SPIN_MS + 60
    )
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey])
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className="compass-dial"
      role="img"
      aria-label={result && stopped ? `Europakompass: ${sectorName[result.sector]}` : 'Europakompass'}
    >
      <circle cx="100" cy="100" r="99" fill="#3b2a1b" />
      <circle cx="100" cy="100" r="95" fill="#d9b56a" />
      <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '100px 100px', transition: reduce ? 'none' : `transform ${SPIN_MS}ms cubic-bezier(.12,.72,.18,1)` }}>
        {sp.map((x) => {
          const [x1, y1] = polar(x.from, 90)
          const [x2, y2] = polar(x.to, 90)
          const large = x.to - x.from > 180 ? 1 : 0
          const mid = (x.from + x.to) / 2
          const [tx, ty] = polar(mid, 30)
          return (
            <g key={x.id}>
              <path d={`M100,100 L${x1},${y1} A90,90 0 ${large} 1 ${x2},${y2} Z`} fill={COMPASS_FILL[x.id]} />
              <text
                x={100}
                y={100 - 62}
                transform={`rotate(${mid} 100 100) rotate(90 100 38)`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={x.to - x.from > 30 ? 8 : 6.2}
                fontWeight="800"
                fill="#fff"
                fontFamily="Inter, system-ui, sans-serif"
                letterSpacing="0.3"
              >
                {COMPASS_LABEL[x.id]}
              </text>
              <text x={tx} y={ty + 4} textAnchor="middle" fontSize="11" fill="#fff" fontFamily="'Apple Symbols','Segoe UI Symbol',sans-serif">
                {COMPASS_SYMBOL[x.id]}
              </text>
            </g>
          )
        })}
        {sp.map((x) => {
          const [x1, y1] = polar(x.from, 18)
          const [x2, y2] = polar(x.from, 92)
          return <line key={x.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e8c983" strokeWidth="2.4" />
        })}
      </g>
      <circle cx="100" cy="100" r="17" fill="#e8c983" stroke="#3b2a1b" strokeWidth="2" />
      <circle cx="100" cy="100" r="6" fill="#182c42" />
      {/* fester Zeiger oben */}
      <path d="M100 26 L90 2 L110 2 Z" fill="#182c42" stroke="#e8c983" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
export function CompassLegend() {
  return (
    <ul className="compass-legend">
      {spans().map((x) => (
        <li key={x.id}>
          <span className="swatch" style={{ background: COMPASS_FILL[x.id] }}>
            <SectorIcon id={x.id} size={13} />
          </span>
          {sectorName[x.id]} <small>{Math.round(x.share * 100)} %</small>
        </li>
      ))}
    </ul>
  )
}
