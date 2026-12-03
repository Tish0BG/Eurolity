/** Europakompass als gezeichnete Scheibe. Feldgrößen entsprechen den Gewichten aus balance.ts. */
import { useEffect, useState } from 'react'
import { BALANCE, sectorName, type SectorId } from '../core/balance'

export const COMPASS_FILL: Record<SectorId, string> = {
  kapital: '#C6A15B',
  industrie: '#9B9E99',
  wissen: '#729EB8',
  diplomatie: '#61805B',
  wahl: '#A7BE7C',
  raub: '#b4675a',
  sabotage: '#8c4a42',
  aussetzen: '#26333C',
}
export const COMPASS_SYMBOL: Record<SectorId, string> = {
  kapital: '€',
  industrie: '⚙︎',
  wissen: '✎',
  diplomatie: '✉',
  wahl: '★',
  raub: '⇄',
  sabotage: '⚠︎',
  aussetzen: '⏸︎',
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
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
}

/** result: Feld und Lage im Feld (0–1) aus dem Spielprotokoll; spinKey startet die Animation. */
export function CompassDial({ result, spinKey, size = 260, reduce }: { result: { sector: SectorId; angle: number } | null; spinKey: number; size?: number; reduce?: boolean }) {
  const sp = spans()
  const [rot, setRot] = useState(0)
  useEffect(() => {
    if (!result) return
    const s = sp.find((x) => x.id === result.sector)!
    const target = s.from + (s.to - s.from) * (0.12 + 0.76 * result.angle)
    // Mehrere volle Umdrehungen, dann Ziel
    setRot((r) => Math.ceil(r / 360) * 360 + (reduce ? 0 : 4 * 360) + target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey])
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" className="compass-dial" role="img" aria-label="Europakompass">
      <circle cx="100" cy="100" r="98" fill="#182C42" />
      <circle cx="100" cy="100" r="94" fill="#C6A15B" />
      {sp.map((x) => {
        const [x1, y1] = polar(x.from, 90)
        const [x2, y2] = polar(x.to, 90)
        const large = x.to - x.from > 180 ? 1 : 0
        const [tx, ty] = polar((x.from + x.to) / 2, 66)
        const [px, py] = polar((x.from + x.to) / 2, 44)
        return (
          <g key={x.id}>
            <path d={`M100,100 L${x1},${y1} A90,90 0 ${large} 1 ${x2},${y2} Z`} fill={COMPASS_FILL[x.id]} stroke="#F4F0E5" strokeWidth="1.2" />
            <text x={tx} y={ty + 4} textAnchor="middle" fontSize="13" fill="#F4F0E5" fontFamily="'Apple Symbols','Segoe UI Symbol',sans-serif">
              {COMPASS_SYMBOL[x.id]}
            </text>
            <text x={px} y={py + 3} textAnchor="middle" fontSize="7" fill="#F4F0E5" fontWeight="600">
              {Math.round(x.share * 100)} %
            </text>
          </g>
        )
      })}
      <circle cx="100" cy="100" r="22" fill="#F4F0E5" stroke="#182C42" strokeWidth="2" />
      <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '100px 100px', transition: reduce ? 'none' : 'transform 2.4s cubic-bezier(.15,.7,.2,1)' }}>
        <path d="M100 18 L108 100 L100 112 L92 100 Z" fill="#182C42" />
        <path d="M100 18 L104 100 L100 106 Z" fill="#C6A15B" />
      </g>
      <circle cx="100" cy="100" r="6" fill="#C6A15B" stroke="#182C42" strokeWidth="1.5" />
    </svg>
  )
}
export function CompassLegend() {
  return (
    <ul className="compass-legend">
      {spans().map((x) => (
        <li key={x.id}>
          <span className="swatch" style={{ background: COMPASS_FILL[x.id] }}>
            {COMPASS_SYMBOL[x.id]}
          </span>
          {sectorName[x.id]} <small>{Math.round(x.share * 100)} %</small>
        </li>
      ))}
    </ul>
  )
}
