/**
 * Wappen von EUROLITY: zwölf heraldische Zeichen auf einem Schild in Spielerfarbe mit Messingrand.
 * Rein kosmetisch. emblemPath() liefert das nackte Zeichen (Feld 0–100, fillRule „evenodd“)
 * zur Wiederverwendung auf Flaggen oder Texturen.
 */
import { memo, useId } from 'react'

export type EmblemId =
  | 'kompassrose' | 'adler' | 'turm' | 'bruecke' | 'stern' | 'krone'
  | 'lorbeerkranz' | 'buch' | 'berg' | 'schiff' | 'sonne' | 'zahnrad'

/** Alle Wappen mit deutschem Namen, in fester Reihenfolge. */
export const EMBLEMS: readonly { id: EmblemId; name: string }[] = [
  { id: 'kompassrose', name: 'Kompassrose' },
  { id: 'adler', name: 'Adler' },
  { id: 'turm', name: 'Turm' },
  { id: 'bruecke', name: 'Brücke' },
  { id: 'stern', name: 'Stern' },
  { id: 'krone', name: 'Krone' },
  { id: 'lorbeerkranz', name: 'Lorbeerkranz' },
  { id: 'buch', name: 'Buch' },
  { id: 'berg', name: 'Berg' },
  { id: 'schiff', name: 'Schiff' },
  { id: 'sonne', name: 'Sonne' },
  { id: 'zahnrad', name: 'Zahnrad' },
]

type Pt = [number, number]
const f = (n: number) => (Math.round(n * 100) / 100).toString()
const poly = (pts: Pt[]) => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L') + 'Z'
const polar = (cx: number, cy: number, r: number, deg: number): Pt => {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}
const circle = (cx: number, cy: number, r: number) => `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1 0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1 0 ${f(-2 * r)},0Z`
const mirrorX = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [100 - x, y])

function star(cx: number, cy: number, n: number, ro: number, ri: number, rot = -90): string {
  const pts: Pt[] = []
  for (let k = 0; k < n * 2; k++) pts.push(polar(cx, cy, k % 2 ? ri : ro, rot + (k * 180) / n))
  return poly(pts)
}

function leaf(cx: number, cy: number, deg: number, len = 13, w = 3.4): string {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a), s = Math.sin(a)
  const T = (x: number, y: number) => `${f(cx + x * c - y * s)},${f(cy + x * s + y * c)}`
  const h = len / 2
  return `M${T(-h, 0)}C${T(-h * 0.4, -w)} ${T(h * 0.4, -w)} ${T(h, 0)}C${T(h * 0.4, w)} ${T(-h * 0.4, w)} ${T(-h, 0)}Z`
}

const PATHS: Record<EmblemId, string> = {
  kompassrose: (() => {
    const pts: Pt[] = []
    for (let k = 0; k < 16; k++) pts.push(polar(50, 50, k % 4 === 0 ? 47 : k % 2 === 0 ? 31 : 13, -90 + k * 22.5))
    return poly(pts) + circle(50, 50, 4)
  })(),
  adler: (() => {
    const body: Pt[] = [
      [56, 33], [61, 36], [70, 28], [80, 19], [93, 10], [93, 19], [88, 23], [95, 26], [90, 32], [96, 36], [88, 40], [93, 46], [84, 48], [87, 55], [76, 54],
      [66, 52], [61, 57], [61, 66], [65, 72], [72, 79], [66, 81], [61, 77], [58, 83], [63, 93], [55, 90], [50, 96],
    ]
    const rightHead: Pt[] = [[50, 11], [55, 12], [58.5, 15.5], [59.5, 20], [66, 22], [60, 25.5], [57, 28]]
    const leftHead: Pt[] = [[45, 12], [41.5, 15.5], [40.5, 20.5], [41.5, 25], [43, 28]]
    const left = mirrorX(body).reverse()
    return poly([...rightHead, ...body, ...left, ...leftHead.reverse()]) + circle(53.5, 18.5, 1.5)
  })(),
  turm:
    'M22,40L22,16L31,16L31,24L36.5,24L36.5,16L45.5,16L45.5,24L54.5,24L54.5,16L63.5,16L63.5,24L69,24L69,16L78,16L78,40L71,45L71,86L77,86L77,94L23,94L23,86L29,86L29,45Z' +
    'M43,86L43,72A7,7 0 0 1 57,72L57,86Z' +
    'M45.5,62L45.5,54A4.5,4.5 0 0 1 54.5,54L54.5,62Z' +
    'M24,34L76,34L76,36.5L24,36.5Z',
  bruecke:
    'M3,36L97,36L97,46L92,46L92,80L86,80L86,62A10,10 0 0 0 66,62L66,80L60,80L60,62A10,10 0 0 0 40,62L40,80L34,80L34,62A10,10 0 0 0 14,62L14,80L8,80L8,46L3,46Z' +
    'M8,40L92,40L92,42L8,42Z' +
    'M6,88Q12,84 18,88T30,88T42,88T54,88T66,88T78,88T90,88L94,88L94,91L90,91Q84,87 78,91T66,91T54,91T42,91T30,91T18,91T6,91Z',
  stern: star(50, 53, 5, 46, 18.5),
  krone:
    'M18,72L12,34L32,52L50,24L68,52L88,34L82,72Z' +
    circle(12, 28, 4.6) + circle(50, 18, 4.8) + circle(88, 28, 4.6) +
    'M18,77L82,77L82,90L18,90Z' + circle(34, 83.5, 3) + circle(50, 83.5, 3) + circle(66, 83.5, 3) +
    circle(50, 58, 4),
  lorbeerkranz: (() => {
    let d = ''
    for (const side of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const a = side < 0 ? 112 + j * 18 : 68 - j * 18
        const t = a + (side < 0 ? 90 : -90) // Tangente Richtung Spitze
        for (const off of [-7, 7]) {
          const [x, y] = polar(50, 52, 34 + off, a)
          d += leaf(x, y, t + (off > 0 ? -1 : 1) * side * -32)
        }
      }
      const [tx, ty] = polar(50, 52, 34, side < 0 ? 112 + 8 * 18 - 4 : 68 - 8 * 18 + 4)
      d += leaf(tx, ty, (side < 0 ? 112 + 8 * 18 : 68 - 8 * 18) + (side < 0 ? 90 : -90), 10, 2.4)
      // Zweig
      const r0 = 33.2, r1 = 34.8
      const a0 = side < 0 ? 104 : 76
      const a1 = side < 0 ? 252 : -72
      const p0 = polar(50, 52, r1, a0), p1 = polar(50, 52, r1, a1), p2 = polar(50, 52, r0, a1), p3 = polar(50, 52, r0, a0)
      const sw = side < 0 ? 1 : 0
      d += `M${f(p0[0])},${f(p0[1])}A${r1},${r1} 0 0 ${sw} ${f(p1[0])},${f(p1[1])}L${f(p2[0])},${f(p2[1])}A${r0},${r0} 0 0 ${1 - sw} ${f(p3[0])},${f(p3[1])}Z`
    }
    // Schleife
    d += 'M50,86L40,94L38,88L44,84ZM50,86L60,94L62,88L56,84Z' + circle(50, 86, 3.2)
    return d
  })(),
  buch:
    'M48,28C38,22 24,21 10,26L10,80C24,75 38,76 48,82Z' +
    'M52,28C62,22 76,21 90,26L90,80C76,75 62,76 52,82Z' +
    'M17,37C26,34.5 34,34.5 42,37.5L42,40C34,37 26,37 17,39.5Z' +
    'M17,46C26,43.5 34,43.5 42,46.5L42,49C34,46 26,46 17,48.5Z' +
    'M17,55C26,52.5 34,52.5 42,55.5L42,58C34,55 26,55 17,57.5Z' +
    'M17,64C26,61.5 34,61.5 42,64.5L42,67C34,64 26,64 17,66.5Z' +
    'M83,37C74,34.5 66,34.5 58,37.5L58,40C66,37 74,37 83,39.5Z' +
    'M83,46C74,43.5 66,43.5 58,46.5L58,49C66,46 74,46 83,48.5Z' +
    'M83,55C74,52.5 66,52.5 58,55.5L58,58C66,55 74,55 83,57.5Z' +
    'M83,64C74,61.5 66,61.5 58,64.5L58,67C66,64 74,64 83,66.5Z' +
    'M10,84C24,79 38,80 48,86L52,86C62,80 76,79 90,84L90,88C76,83 62,84 52,90L48,90C38,84 24,83 10,88Z',
  berg:
    'M2,86L36,26L52,54L64,38L98,86Z' +
    'M28.5,44L33,48L37,43L41,48L45.4,44.6L46.8,47L41,51L37,46L33,51L27.2,46.4Z' +
    'M59.4,45L63,48.5L66,45L69.8,48.4L71,50.4L66,48L63,51.6L58.2,47Z',
  schiff:
    'M10,64L90,64C86,74 80,80 72,82L28,82C20,80 14,74 10,64Z' +
    'M48.5,12L51.5,12L51.5,62L48.5,62Z' +
    'M52,16L64,19L52,22Z' +
    'M54,24C70,30 74,46 70,60L54,60Z' +
    'M46,28C34,34 31,48 34,58L46,58Z' +
    'M20,68L80,68L79,70.5L21,70.5Z' +
    'M8,90Q14,86 20,90T32,90T44,90T56,90T68,90T80,90T92,90L92,93Q86,89 80,93T68,93T56,93T44,93T32,93T20,93T8,93Z',
  sonne: (() => {
    let d = circle(50, 50, 19)
    for (let k = 0; k < 16; k++) {
      const a = -90 + k * 22.5
      const long = k % 2 === 0
      const tip = polar(50, 50, long ? 46 : 36, a)
      const b1 = polar(50, 50, 23.5, a - (long ? 6.5 : 5.5))
      const b2 = polar(50, 50, 23.5, a + (long ? 6.5 : 5.5))
      d += poly([b1, tip, b2])
    }
    return d + circle(50, 50, 13.5) + circle(50, 50, 9)
  })(),
  zahnrad: (() => {
    const pts: Pt[] = []
    const n = 10
    for (let k = 0; k < n; k++) {
      const a = (k * 360) / n
      pts.push(polar(50, 50, 33, a - 18 + 2), polar(50, 50, 45, a - 9), polar(50, 50, 45, a + 9), polar(50, 50, 33, a + 18 - 2))
    }
    let d = poly(pts) + circle(50, 50, 13)
    for (let k = 0; k < 5; k++) {
      const [x, y] = polar(50, 50, 23.5, -90 + k * 72)
      d += circle(x, y, 3.6)
    }
    return d
  })(),
}

const ids = EMBLEMS.map((e) => e.id)
const resolve = (id: EmblemId | number): EmblemId =>
  typeof id === 'number' ? ids[((Math.floor(id) % ids.length) + ids.length) % ids.length] : id

/** Pfad des Zeichens im Feld 0–100 (mit fillRule="evenodd" füllen). */
export function emblemPath(id: EmblemId | number): string {
  return PATHS[resolve(id)]
}
/** Deutscher Name eines Wappens. */
export function emblemName(id: EmblemId | number): string {
  const r = resolve(id)
  return EMBLEMS.find((e) => e.id === r)?.name ?? r
}

/** Umriss des Schildes im Feld 100 × 120. */
export const SHIELD_PATH = 'M8,8L92,8L92,54C92,84 73,103 50,114C27,103 8,84 8,54Z'

function hex(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  const n = m ? parseInt(m[1], 16) : 0x2f6fb5
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

/** Wappenschild in Spielerfarbe mit Messingrand. size = Breite in Pixeln (Höhe 1,2-fach). */
export const Emblem = memo(function Emblem({ id, color = '#2349b5', size = 48, title }: { id: EmblemId | number; color?: string; size?: number; title?: string }) {
  const raw = useId()
  const p = 'em' + raw.replace(/[^a-zA-Z0-9_-]/g, '')
  const g = (k: string) => `${p}-${k}`
  const eid = resolve(id)
  const label = title ?? emblemName(eid)
  const d = PATHS[eid]
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" role="img" aria-label={label} className="emblem">
      <title>{label}</title>
      <defs>
        <linearGradient id={g('field')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={mix(color, '#ffffff', 0.22)} />
          <stop offset="0.5" stopColor={color} />
          <stop offset="1" stopColor={mix(color, '#000000', 0.42)} />
        </linearGradient>
        <radialGradient id={g('sheen')} cx="0.3" cy="0.18" r="0.7">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.28} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={g('rim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2DDA2" />
          <stop offset="0.45" stopColor="#C6A15B" />
          <stop offset="0.75" stopColor="#8C6B33" />
          <stop offset="1" stopColor="#D6B677" />
        </linearGradient>
        <linearGradient id={g('ivory')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBF8F0" />
          <stop offset="1" stopColor="#DCD2BC" />
        </linearGradient>
        <clipPath id={g('clip')}>
          <path d={SHIELD_PATH} />
        </clipPath>
        <filter id={g('blur')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={1.4} />
        </filter>
      </defs>
      <path d={SHIELD_PATH} fill="#000" opacity={0.35} transform="translate(1.5,3)" filter={`url(#${g('blur')})`} />
      <path d={SHIELD_PATH} fill={`url(#${g('field')})`} />
      <g clipPath={`url(#${g('clip')})`}>
        <path d="M8,8L92,8L92,30C70,40 30,40 8,30Z" fill={`url(#${g('sheen')})`} />
        <path d={SHIELD_PATH} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={9} />
        <path d={SHIELD_PATH} fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={1} transform="translate(50 59) scale(0.86) translate(-50 -59)" />
      </g>
      <g transform="translate(21 27) scale(0.58)">
        <path d={d} fillRule="evenodd" fill="#000" opacity={0.4} transform="translate(1.4 2.4)" filter={`url(#${g('blur')})`} />
        <path d={d} fillRule="evenodd" fill={`url(#${g('ivory')})`} />
      </g>
      <path d={SHIELD_PATH} fill="none" stroke={`url(#${g('rim')})`} strokeWidth={4.6} strokeLinejoin="round" />
      <path d={SHIELD_PATH} fill="none" stroke="#182C42" strokeOpacity={0.55} strokeWidth={0.7} strokeLinejoin="round" transform="translate(50 59) scale(1.052) translate(-50 -59)" />
    </svg>
  )
})
