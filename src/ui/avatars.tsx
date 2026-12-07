/**
 * Porträts von EUROLITY: 30 illustrierte, fiktive Erwachsene aus geschichteten SVG-Teilen.
 * Rein kosmetisch, ohne Einfluss auf das Spiel. Jede Nummer ergibt immer dasselbe Gesicht.
 * Licht fällt von links oben; alle Verläufe tragen pro Instanz eigene IDs (useId).
 */
import { memo, useId, type ReactNode } from 'react'

type Pt = [number, number]
type Build = 'f' | 'm'
type FaceId = 'oval' | 'rund' | 'eckig' | 'lang' | 'herz' | 'kantig'
type HairId =
  | 'kurz' | 'raspel' | 'scheitel' | 'zurueck' | 'glatze' | 'pixie' | 'kurzlocken'
  | 'dutt' | 'zopf' | 'lang' | 'wellen' | 'bob' | 'locken'
type HairColor = keyof typeof HAIR
type EyeColor = keyof typeof EYES
type Outfit = 'sakko' | 'uniform' | 'kittel' | 'rolli' | 'pullover' | 'strickjacke' | 'mantel' | 'weste' | 'arbeitsjacke' | 'bluse' | 'hemd'
type Inner = 'hemd' | 'rolli' | 'shirt' | 'bluse'
type Beard = 'voll' | 'kurz' | 'schnurr' | 'kinn'
type Glasses = 'rund' | 'eckig' | 'halb'
type Earring = 'stecker' | 'creole' | 'perle' | 'tropfen'
type Hat = 'barett' | 'kapitaen' | 'hut'
type Necklace = 'kette' | 'perlen' | 'kompass'
type Bg = 'blau' | 'schiefer' | 'petrol' | 'umbra' | 'oliv' | 'wein'

interface Spec {
  role: string
  desc: string
  b: Build
  face: FaceId
  skin: number
  hair: HairId
  hc: HairColor
  age: 0 | 1 | 2
  eye: EyeColor
  outfit: Outfit
  main: string
  inner?: Inner
  innerColor?: string
  tie?: string
  beard?: Beard
  glasses?: Glasses
  frame?: string
  ear?: Earring
  hat?: Hat
  neck?: Necklace
  scarf?: [string, string]
  pin?: boolean
  flecks?: boolean
  bg: Bg
  smile?: number
}

// ---------------------------------------------------------------- Farben

const SKIN = ['#F2D5C0', '#E9C1A1', '#DBAE88', '#C68F67', '#AF7B55', '#915E3D', '#6D452E', '#4C3022']
const HAIR = {
  schwarz: '#1E1A18',
  dunkelbraun: '#3A2A20',
  braun: '#5B3D28',
  kastanie: '#77462A',
  kupfer: '#8C4527',
  dunkelblond: '#987650',
  blond: '#C6A56B',
  meliert: '#6A6560',
  grau: '#97938D',
  silber: '#D3CFC8',
} as const
const EYES = {
  braun: '#5B3A22',
  dunkel: '#36231A',
  hasel: '#7A5D30',
  gruen: '#5B7546',
  blau: '#4D7899',
  grau: '#73838C',
} as const
const BG: Record<Bg, [string, string]> = {
  blau: ['#3C5A78', '#14243A'],
  schiefer: ['#4E5D68', '#1E2930'],
  petrol: ['#3D6466', '#16292C'],
  umbra: ['#6A5844', '#2A2119'],
  oliv: ['#5C6449', '#22261A'],
  wein: ['#6A4248', '#27161A'],
}
const C = {
  navy: '#1F3550',
  anthrazit: '#2B343B',
  kohle: '#3A4148',
  schwarz: '#1B1E21',
  camel: '#A8845A',
  sand: '#B89E74',
  oliv: '#5D6847',
  bordeaux: '#6C2D35',
  schieferblau: '#4E6A82',
  tanne: '#3C5546',
  elfenbein: '#EDE6D6',
  weiss: '#ECEAE4',
  tweed: '#6E5641',
  petrol: '#2D5C61',
  senf: '#B08736',
  grau: '#7C8187',
  hellblau: '#BCD0E0',
  messing: '#C6A15B',
  rost: '#9A4B32',
  jeans: '#5A7590',
} as const

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(a: string, b: string, t: number): string {
  const x = hex(a)
  const y = hex(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const dark = (c: string, t: number) => mix(c, '#000000', t)
const light = (c: string, t: number) => mix(c, '#ffffff', t)

// ---------------------------------------------------------------- Geometrie

const f2 = (n: number) => (Math.round(n * 100) / 100).toString()
const pt = (p: Pt) => `${f2(p[0])},${f2(p[1])}`
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [200 - x, y])

/** Glatte Kurve durch Punkte (Catmull-Rom als kubische Bézierkurven). */
function smooth(pts: Pt[], closed = true, k = 1): string {
  const n = pts.length
  const P = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  let d = 'M' + pt(P(0))
  const segs = closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2)
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) * k) / 6, p1[1] + ((p2[1] - p0[1]) * k) / 6]
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) * k) / 6, p2[1] - ((p3[1] - p1[1]) * k) / 6]
    d += 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(p2)
  }
  return d + (closed ? 'Z' : '')
}
/** Symmetrische Form aus der rechten Hälfte (von oben Mitte bis unten Mitte). */
function sym(top: Pt, right: Pt[], bottom: Pt): string {
  return smooth([top, ...right, bottom, ...mirror(right).reverse()])
}
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FACES: Record<FaceId, { wt: number; wc: number; wj: number; cw: number; cy: number }> = {
  oval: { wt: 31, wc: 30.5, wj: 24, cw: 10, cy: 141 },
  rund: { wt: 32.5, wc: 33, wj: 28, cw: 13, cy: 139 },
  eckig: { wt: 32, wc: 32, wj: 30, cw: 15, cy: 140 },
  lang: { wt: 29.5, wc: 29, wj: 23.5, cw: 10.5, cy: 145 },
  herz: { wt: 32.5, wc: 30.5, wj: 21.5, cw: 8, cy: 141 },
  kantig: { wt: 29.5, wc: 32.5, wj: 25.5, cw: 10, cy: 142 },
}
function facePath(id: FaceId): string {
  const f = FACES[id]
  return sym(
    [100, 47],
    [
      [100 + f.wt * 0.62, 50],
      [100 + f.wt, 64],
      [100 + f.wt + 0.6, 82],
      [100 + f.wc, 100],
      [100 + f.wj, 121],
      [100 + f.cw + 5, 134],
      [100 + f.cw, f.cy - 2.5],
    ],
    [100, f.cy],
  )
}

// ---------------------------------------------------------------- Frisuren

interface HairShape {
  back?: string[]
  front: string[]
  lines?: Pt[][]
  braid?: boolean
  bun?: boolean
  curly?: boolean
  /** Locken als Kreise [x, y, r] über der Grundform. */
  curlsBack?: [number, number, number][]
  curlsFront?: [number, number, number][]
}
function hairShape(id: HairId): HairShape {
  switch (id) {
    case 'kurz':
    case 'raspel':
      return {
        front: [
          smooth([
            [67.5, 92], [64, 72], [70, 52], [84, 42], [100, 39.5], [116, 42], [130, 52], [136, 72], [132.5, 92],
            [130.5, 78], [126, 67], [114, 61.5], [100, 60.5], [86, 61.5], [74, 67], [69.5, 78],
          ]),
        ],
        lines: id === 'kurz' ? [[[80, 62], [84, 50], [96, 43]], [[96, 60], [104, 48], [116, 44]], [[114, 62], [120, 52], [128, 54]]] : [],
      }
    case 'scheitel':
      return {
        front: [
          smooth([
            [66.5, 92], [62, 70], [66, 50], [80, 38], [98, 34.5], [118, 36.5], [132, 46], [138.5, 64], [134, 92],
            [131, 74], [127, 63], [118, 56.5], [104, 55], [90, 59], [79, 64.5], [72, 72], [69, 82],
          ]),
        ],
        lines: [[[84, 40], [98, 37], [118, 40], [132, 52]], [[86, 46], [104, 44], [122, 48], [130, 60]], [[76, 50], [90, 46], [108, 49], [124, 56]], [[84, 40], [74, 50], [70, 64]]],
      }
    case 'zurueck':
      return {
        front: [
          smooth([
            [67, 90], [63, 68], [70, 48], [86, 38], [100, 36], [114, 38], [130, 48], [137, 68], [133, 90],
            [130.5, 73], [124, 60], [112, 54], [100, 53], [88, 54], [76, 60], [69.5, 73],
          ]),
        ],
        lines: [[[90, 55], [88, 46], [84, 40]], [[100, 54], [100, 44], [98, 38]], [[110, 55], [112, 46], [116, 40]], [[80, 59], [74, 52], [70, 50]], [[120, 59], [126, 52], [130, 50]]],
      }
    case 'glatze':
      return {
        front: [
          smooth([[66.5, 100], [63.5, 86], [64.5, 72], [69, 64], [71, 74], [70.5, 88], [69.2, 100]]),
          smooth([[133.5, 100], [136.5, 86], [135.5, 72], [131, 64], [129, 74], [129.5, 88], [130.8, 100]]),
        ],
      }
    case 'pixie':
      return {
        front: [
          smooth([
            [67, 92], [63, 70], [68, 50], [84, 38.5], [102, 36.5], [120, 40], [133, 52], [137.5, 72], [133, 92],
            [131, 77], [128.5, 64], [122, 58], [110, 64], [94, 71], [80, 75], [72, 79], [69, 85],
          ]),
        ],
        lines: [[[124, 46], [112, 56], [96, 66], [80, 72]], [[116, 42], [104, 52], [88, 62], [74, 70]], [[128, 54], [118, 60], [104, 66]]],
      }
    case 'kurzlocken': {
      const c: [number, number, number][] = []
      for (const [f, n, r] of [[1, 15, 5.2], [0.8, 12, 5], [0.58, 9, 5], [0.34, 5, 5], [0.08, 1, 5]] as const)
        for (let k = 0; k <= n; k++) {
          const a = ((186 + (168 * k) / Math.max(1, n)) * Math.PI) / 180
          c.push([100 + 34 * f * Math.cos(a), 66 + 26 * f * Math.sin(a), r - (k % 2) * 0.6])
        }
      return {
        front: [
          smooth([
            [67.5, 90], [64, 72], [69, 50], [84, 40], [100, 38], [116, 40], [131, 50], [136, 72], [132.5, 90],
            [130.5, 78], [126, 68], [114, 62.5], [100, 61.5], [86, 62.5], [74, 68], [69.5, 78],
          ]),
        ],
        curlsFront: c,
        curly: true,
      }
    }
    case 'dutt':
      return {
        back: [smooth([[100, 21], [112, 24], [116, 34], [112, 46], [100, 49], [88, 46], [84, 34], [88, 24]])],
        front: [
          smooth([
            [68, 94], [64, 72], [70, 52], [84, 43], [100, 41], [116, 43], [130, 52], [136, 72], [132, 94],
            [130.5, 78], [126, 66], [114, 58], [100, 57], [86, 58], [74, 66], [69.5, 78],
          ]),
        ],
        lines: [[[76, 64], [86, 52], [98, 44]], [[88, 58], [96, 50], [100, 42]], [[124, 64], [114, 52], [102, 44]], [[112, 58], [104, 50], [100, 42]]],
        bun: true,
      }
    case 'zopf':
      return {
        front: [
          smooth([
            [68, 96], [64, 72], [70, 52], [84, 43], [100, 41], [116, 43], [130, 52], [136, 72], [132, 96],
            [130.5, 78], [126, 66], [116, 59], [106, 58.5], [94, 58], [82, 60], [73, 68], [69.5, 80],
          ]),
          smooth([[66, 84], [64, 96], [66, 108], [72, 116], [76, 110], [72, 100], [70, 90]]),
        ],
        lines: [[[80, 62], [90, 50], [100, 43]], [[96, 58], [104, 48], [114, 44]], [[110, 60], [120, 52], [128, 54]]],
        braid: true,
      }
    case 'lang': {
      const left: Pt[] = [[100, 41], [86, 43.5], [72, 51], [65, 70], [64, 96], [63, 124], [60, 150], [62, 168], [71, 176], [73, 158], [72.5, 130], [73.5, 104], [76, 80], [84, 62], [96, 49]]
      return {
        back: [sym([100, 35], [[124, 39], [138, 55], [142, 84], [142, 120], [146, 150], [140, 168], [118, 166], [110, 152]], [100, 152])],
        front: [smooth(left), smooth(mirror(left))],
        lines: [[[92, 46], [78, 58], [70, 84], [68, 120], [66, 160]], [[108, 46], [122, 58], [130, 84], [132, 120], [134, 160]], [[86, 52], [76, 72], [74, 110], [70, 150]], [[114, 52], [124, 72], [126, 110], [130, 150]]],
      }
    }
    case 'wellen':
      return {
        back: [smooth([[100, 36], [124, 40], [140, 58], [143, 86], [146, 116], [150, 142], [138, 152], [120, 146], [100, 148], [80, 146], [62, 152], [50, 142], [54, 116], [57, 86], [60, 58], [76, 40]])],
        front: [
          smooth([
            [104, 38.5], [86, 41], [71, 51], [64, 72], [62, 96], [59, 120], [56, 142], [65, 152], [70, 138], [71.5, 116], [73.5, 94], [80, 76], [92, 66], [108, 62], [121, 66], [129, 78],
            [131, 100], [133, 122], [140, 146], [147, 138], [143, 116], [141, 92], [139, 66], [129, 48], [116, 40.5],
          ]),
        ],
        lines: [[[108, 42], [90, 46], [76, 58], [70, 80], [68, 108], [64, 136]], [[112, 44], [126, 54], [134, 74], [136, 104], [140, 132]], [[96, 50], [82, 60], [74, 80], [72, 104]]],
      }
    case 'bob':
      return {
        back: [sym([100, 37], [[122, 40], [136, 52], [140, 76], [140, 104], [142, 130], [130, 138], [116, 134]], [100, 134])],
        front: [
          smooth([
            [96, 39.5], [80, 44], [68, 56], [63, 78], [62, 104], [62, 126], [66, 136], [70.5, 124], [70.5, 102], [72, 82], [78, 69], [92, 63], [110, 61], [124, 65],
            [130, 80], [131, 104], [132, 126], [136, 136], [140, 126], [139.5, 100], [138.5, 72], [130, 52], [116, 41.5],
          ]),
        ],
        lines: [[[100, 42], [84, 48], [72, 62], [67, 90], [66, 124]], [[104, 44], [120, 50], [132, 66], [134, 96], [136, 128]], [[110, 46], [96, 52], [82, 62]]],
      }
    case 'locken': {
      const back: [number, number, number][] = []
      for (const [f, n, r] of [[1, 28, 7.5], [0.84, 22, 7.5], [0.68, 16, 7.5]] as const)
        for (let k = 0; k < n; k++) {
          const a = ((-90 + (360 * k) / n + f * 9) * Math.PI) / 180
          if (Math.sin(a) > 0.72) continue
          back.push([100 + 44 * f * Math.cos(a), 86 + 46 * f * Math.sin(a), r - (k % 3) * 0.8])
        }
      const front: [number, number, number][] = []
      for (let k = 0; k <= 13; k++) {
        const a = ((190 + (160 * k) / 13) * Math.PI) / 180
        front.push([100 + 33 * Math.cos(a), 64 + 14 * Math.sin(a), 5.6 - (k % 2) * 1])
      }
      for (let k = 0; k <= 7; k++) {
        const a = ((196 + (148 * k) / 7) * Math.PI) / 180
        front.push([100 + 24 * Math.cos(a), 54 + 9 * Math.sin(a), 5.6])
      }
      return {
        back: [smooth([[100, 36], [126, 40], [144, 58], [150, 86], [148, 112], [140, 126], [124, 122], [100, 120], [76, 122], [60, 126], [52, 112], [50, 86], [56, 58], [74, 40]])],
        front: [
          smooth([
            [65, 104], [62, 80], [66, 56], [82, 42], [100, 39], [118, 42], [134, 56], [138, 80], [135, 104],
            [131, 92], [130, 78], [124, 68], [112, 64], [100, 63], [88, 64], [76, 68], [70, 78], [69, 92],
          ]),
        ],
        curlsBack: back,
        curlsFront: front,
        curly: true,
      }
    }
  }
}

// ---------------------------------------------------------------- Figuren

const S: Spec[] = [
  { role: 'Architektin', desc: 'Entwirft lichte Hallen und mutige Fassaden für wachsende Städte.', b: 'f', face: 'herz', skin: 1, hair: 'bob', hc: 'schwarz', age: 1, eye: 'braun', outfit: 'sakko', main: C.anthrazit, inner: 'rolli', innerColor: C.schwarz, glasses: 'rund', frame: '#2a2420', ear: 'stecker', bg: 'blau', smile: 0.4 },
  { role: 'Architekt', desc: 'Denkt in Achsen, Plätzen und Sichtlinien.', b: 'm', face: 'eckig', skin: 5, hair: 'kurzlocken', hc: 'schwarz', age: 0, eye: 'dunkel', outfit: 'rolli', main: C.schwarz, glasses: 'eckig', frame: '#151515', beard: 'kurz', bg: 'schiefer', smile: 0.3 },
  { role: 'Ingenieurin', desc: 'Baut Brücken, Bahnen und Netze, die halten.', b: 'f', face: 'rund', skin: 3, hair: 'zopf', hc: 'dunkelbraun', age: 0, eye: 'hasel', outfit: 'arbeitsjacke', main: C.schieferblau, innerColor: C.elfenbein, ear: 'stecker', bg: 'petrol', smile: 0.6 },
  { role: 'Ingenieur', desc: 'Rechnet zweimal nach und packt dann selbst mit an.', b: 'm', face: 'lang', skin: 0, hair: 'scheitel', hc: 'dunkelblond', age: 1, eye: 'blau', outfit: 'arbeitsjacke', main: C.oliv, innerColor: C.kohle, glasses: 'halb', frame: '#3a2c22', bg: 'umbra', smile: 0.2 },
  { role: 'Historikerin', desc: 'Liest Archive wie andere Romane und kennt jede Chronik.', b: 'f', face: 'oval', skin: 2, hair: 'dutt', hc: 'silber', age: 2, eye: 'grau', outfit: 'strickjacke', main: C.bordeaux, innerColor: C.elfenbein, glasses: 'rund', frame: '#6b4a2c', ear: 'perle', neck: 'perlen', bg: 'wein', smile: 0.5 },
  { role: 'Historiker', desc: 'Erzählt Geschichte so, dass man sie nie vergisst.', b: 'm', face: 'oval', skin: 4, hair: 'glatze', hc: 'grau', age: 2, eye: 'braun', outfit: 'sakko', main: C.tweed, inner: 'hemd', innerColor: C.elfenbein, tie: C.tanne, beard: 'voll', bg: 'umbra', smile: 0.4 },
  { role: 'Wissenschaftlerin', desc: 'Forscht an Werkstoffen für eine bessere Zukunft.', b: 'f', face: 'lang', skin: 6, hair: 'locken', hc: 'schwarz', age: 1, eye: 'dunkel', outfit: 'kittel', main: C.weiss, inner: 'shirt', innerColor: C.petrol, ear: 'creole', bg: 'petrol', smile: 0.5 },
  { role: 'Wissenschaftler', desc: 'Prüft jede These und zweifelt am liebsten an sich selbst.', b: 'm', face: 'rund', skin: 2, hair: 'zurueck', hc: 'grau', age: 2, eye: 'blau', outfit: 'kittel', main: C.weiss, inner: 'rolli', innerColor: C.navy, glasses: 'eckig', frame: '#8a8f94', beard: 'schnurr', bg: 'blau', smile: 0.3 },
  { role: 'Diplomatin', desc: 'Findet Worte, wo andere nur Gegensätze sehen.', b: 'f', face: 'oval', skin: 5, hair: 'wellen', hc: 'schwarz', age: 1, eye: 'braun', outfit: 'sakko', main: C.navy, inner: 'bluse', innerColor: C.elfenbein, scarf: [C.bordeaux, C.messing], ear: 'perle', bg: 'blau', smile: 0.5 },
  { role: 'Diplomat', desc: 'Verhandelt geduldig, bis alle am Tisch bleiben.', b: 'm', face: 'eckig', skin: 1, hair: 'scheitel', hc: 'silber', age: 2, eye: 'grau', outfit: 'sakko', main: C.navy, inner: 'hemd', innerColor: C.weiss, tie: C.bordeaux, pin: true, bg: 'schiefer', smile: 0.3 },
  { role: 'Unternehmerin', desc: 'Gründet Manufakturen und schafft Arbeit in der Region.', b: 'f', face: 'kantig', skin: 0, hair: 'lang', hc: 'blond', age: 0, eye: 'gruen', outfit: 'sakko', main: C.camel, inner: 'shirt', innerColor: C.elfenbein, neck: 'kette', ear: 'tropfen', bg: 'oliv', smile: 0.6 },
  { role: 'Unternehmer', desc: 'Sieht in jeder Krise eine neue Gelegenheit.', b: 'm', face: 'kantig', skin: 3, hair: 'kurz', hc: 'dunkelbraun', age: 1, eye: 'braun', outfit: 'sakko', main: C.kohle, inner: 'hemd', innerColor: C.hellblau, beard: 'kurz', bg: 'schiefer', smile: 0.5 },
  { role: 'Reisende', desc: 'Kennt die Nachtzüge des Kontinents und jede Grenzstation.', b: 'f', face: 'rund', skin: 4, hair: 'wellen', hc: 'kupfer', age: 0, eye: 'hasel', outfit: 'mantel', main: C.oliv, innerColor: C.elfenbein, scarf: [C.senf, C.bordeaux], hat: 'hut', bg: 'oliv', smile: 0.7 },
  { role: 'Reisender', desc: 'Sammelt Geschichten von Hafen zu Hafen.', b: 'm', face: 'lang', skin: 6, hair: 'raspel', hc: 'schwarz', age: 0, eye: 'dunkel', outfit: 'mantel', main: C.camel, innerColor: C.kohle, scarf: [C.petrol, C.elfenbein], beard: 'kurz', bg: 'umbra', smile: 0.5 },
  { role: 'Stadtplanerin', desc: 'Plant Parks, Plätze und kurze Wege für alle.', b: 'f', face: 'herz', skin: 2, hair: 'pixie', hc: 'kupfer', age: 0, eye: 'gruen', outfit: 'pullover', main: C.tanne, innerColor: C.elfenbein, glasses: 'eckig', frame: '#1c1c1c', ear: 'stecker', bg: 'petrol', smile: 0.6 },
  { role: 'Stadtplaner', desc: 'Zeichnet Viertel, in denen man gern alt wird.', b: 'm', face: 'oval', skin: 5, hair: 'raspel', hc: 'meliert', age: 1, eye: 'braun', outfit: 'pullover', main: C.grau, innerColor: C.hellblau, glasses: 'rund', frame: C.messing, beard: 'kinn', bg: 'blau', smile: 0.5 },
  { role: 'Händlerin', desc: 'Handelt mit Stoffen, Gewürzen und guten Kontakten.', b: 'f', face: 'rund', skin: 6, hair: 'kurzlocken', hc: 'grau', age: 2, eye: 'dunkel', outfit: 'bluse', main: C.bordeaux, neck: 'kette', ear: 'creole', bg: 'wein', smile: 0.7 },
  { role: 'Händler', desc: 'Kennt die Preise jedes Marktes zwischen Nord und Süd.', b: 'm', face: 'rund', skin: 1, hair: 'scheitel', hc: 'kastanie', age: 1, eye: 'hasel', outfit: 'weste', main: C.tweed, innerColor: C.elfenbein, tie: C.senf, beard: 'schnurr', bg: 'umbra', smile: 0.6 },
  { role: 'Künstlerin', desc: 'Malt das Licht der Küsten in kräftigen Farben.', b: 'f', face: 'oval', skin: 1, hair: 'lang', hc: 'kupfer', age: 0, eye: 'gruen', outfit: 'hemd', main: C.petrol, hat: 'barett', ear: 'tropfen', flecks: true, bg: 'wein', smile: 0.5 },
  { role: 'Künstler', desc: 'Formt Bronze und Stein zu stillen Denkmälern.', b: 'm', face: 'kantig', skin: 4, hair: 'wellen', hc: 'dunkelbraun', age: 1, eye: 'braun', outfit: 'hemd', main: C.schwarz, scarf: [C.rost, C.senf], beard: 'voll', flecks: true, bg: 'petrol', smile: 0.3 },
  { role: 'Kartografin', desc: 'Vermisst Küsten, Täler und alte Handelswege.', b: 'f', face: 'lang', skin: 3, hair: 'lang', hc: 'dunkelbraun', age: 1, eye: 'braun', outfit: 'rolli', main: C.oliv, neck: 'kompass', glasses: 'halb', frame: '#5a3a24', bg: 'oliv', smile: 0.4 },
  { role: 'Kartograf', desc: 'Zeichnet Karten mit ruhiger Hand und spitzer Feder.', b: 'm', face: 'oval', skin: 0, hair: 'kurz', hc: 'silber', age: 2, eye: 'blau', outfit: 'pullover', main: C.navy, innerColor: C.weiss, glasses: 'rund', frame: C.messing, beard: 'voll', bg: 'blau', smile: 0.5 },
  { role: 'Bibliothekarin', desc: 'Hütet Handschriften und findet jedes Buch.', b: 'f', face: 'eckig', skin: 7, hair: 'dutt', hc: 'schwarz', age: 1, eye: 'dunkel', outfit: 'strickjacke', main: C.schieferblau, innerColor: C.elfenbein, glasses: 'eckig', frame: '#6b4a2c', ear: 'perle', bg: 'schiefer', smile: 0.5 },
  { role: 'Bibliothekar', desc: 'Ordnet das Wissen von Jahrhunderten.', b: 'm', face: 'lang', skin: 2, hair: 'zurueck', hc: 'dunkelbraun', age: 0, eye: 'grau', outfit: 'weste', main: C.kohle, innerColor: C.weiss, tie: C.bordeaux, glasses: 'rund', frame: '#2a2420', bg: 'umbra', smile: 0.3 },
  { role: 'Kapitänin', desc: 'Führt Frachtschiffe sicher durch Sturm und Nebel.', b: 'f', face: 'kantig', skin: 2, hair: 'zopf', hc: 'blond', age: 1, eye: 'blau', outfit: 'uniform', main: C.navy, inner: 'hemd', innerColor: C.weiss, tie: C.schwarz, hat: 'kapitaen', ear: 'stecker', bg: 'blau', smile: 0.4 },
  { role: 'Kapitän', desc: 'Kennt jede Strömung zwischen Ostsee und Mittelmeer.', b: 'm', face: 'eckig', skin: 3, hair: 'kurz', hc: 'grau', age: 2, eye: 'grau', outfit: 'uniform', main: C.navy, inner: 'hemd', innerColor: C.weiss, tie: C.schwarz, hat: 'kapitaen', beard: 'voll', bg: 'petrol', smile: 0.4 },
  { role: 'Journalistin', desc: 'Fragt nach, bis die Wahrheit auf dem Tisch liegt.', b: 'f', face: 'herz', skin: 4, hair: 'bob', hc: 'kastanie', age: 1, eye: 'braun', outfit: 'mantel', main: C.sand, innerColor: C.kohle, ear: 'creole', bg: 'schiefer', smile: 0.4 },
  { role: 'Journalist', desc: 'Schreibt Reportagen aus allen Ecken Europas.', b: 'm', face: 'oval', skin: 7, hair: 'kurz', hc: 'schwarz', age: 1, eye: 'dunkel', outfit: 'sakko', main: C.oliv, inner: 'hemd', innerColor: C.jeans, glasses: 'eckig', frame: '#151515', beard: 'kurz', bg: 'oliv', smile: 0.5 },
  { role: 'Musikerin', desc: 'Spielt in Konzertsälen und auf Marktplätzen.', b: 'f', face: 'oval', skin: 7, hair: 'locken', hc: 'dunkelbraun', age: 0, eye: 'braun', outfit: 'sakko', main: C.bordeaux, inner: 'shirt', innerColor: C.schwarz, ear: 'creole', bg: 'wein', smile: 0.7 },
  { role: 'Musiker', desc: 'Komponiert Melodien, die Grenzen überwinden.', b: 'm', face: 'herz', skin: 1, hair: 'wellen', hc: 'dunkelblond', age: 1, eye: 'gruen', outfit: 'rolli', main: C.anthrazit, beard: 'kurz', bg: 'blau', smile: 0.4 },
]

/** Anzahl der Porträts. */
export const AVATAR_COUNT = S.length
const norm = (i: number) => ((Math.floor(i) % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT

export interface AvatarInfo {
  /** Rolle (rein kosmetisch), z. B. „Architektin“. */
  role: string
  /** Kurzer Beschreibungstext. */
  description: string
}
/** Rolle und Beschreibung eines Porträts. */
export function avatarInfo(i: number): AvatarInfo {
  const s = S[norm(i)]
  return { role: s.role, description: s.desc }
}

// ---------------------------------------------------------------- Zeichnen

const TORSO: Record<Build, string> = {
  m: 'M12,200 C14,178 30,163 62,155 C74,152 84,150 87.5,145 L112.5,145 C116,150 126,152 138,155 C170,163 186,178 188,200 Z',
  f: 'M22,200 C24,180 37,166 64,158 C76,155 85,152 89,147 L111,147 C115,152 124,155 136,158 C163,166 176,180 178,200 Z',
}

function Garment({ s, g, skin }: { s: Spec; g: (k: string) => string; skin: string }) {
  const main = s.main
  const edge = dark(main, 0.45)
  const lap = light(main, 0.06)
  const innerC = s.innerColor ?? C.elfenbein
  const out: ReactNode[] = []
  const add = (n: ReactNode) => out.push(n)
  const k = () => out.length

  add(<path key={k()} d={TORSO[s.b]} fill={`url(#${g('cloth')})`} />)
  // Falten und Schulterlicht
  add(
    <g key={k()} filter={`url(#${g('soft')})`} opacity={0.5}>
      <path d="M44,190 C50,178 56,170 64,165" stroke={dark(main, 0.5)} strokeWidth={2.4} fill="none" />
      <path d="M156,190 C150,178 144,170 136,165" stroke={dark(main, 0.5)} strokeWidth={2.4} fill="none" />
      <path d="M40,168 C52,160 66,157 80,155" stroke={light(main, 0.25)} strokeWidth={3} fill="none" />
    </g>,
  )

  const shirtCollar = (c: string) => (
    <g key={k()}>
      <path d="M100,161 L87,139 L82.5,153 L95,170 Z" fill={light(c, 0.12)} stroke={dark(c, 0.3)} strokeWidth={0.6} />
      <path d="M100,161 L113,139 L117.5,153 L105,170 Z" fill={c} stroke={dark(c, 0.3)} strokeWidth={0.6} />
    </g>
  )
  const tie = (c: string) => (
    <g key={k()}>
      <path d="M96.2,159 L103.8,159 L102.6,166.5 L97.4,166.5 Z" fill={dark(c, 0.1)} />
      <path d="M97.4,166.5 L102.6,166.5 L106,196 L100,203 L94,196 Z" fill={c} />
      <path d="M100,167 L101.5,196" stroke={light(c, 0.2)} strokeWidth={0.8} opacity={0.5} />
    </g>
  )
  const roll = (c: string) => (
    <g key={k()}>
      <path d="M85,127 C90,131 110,131 115,127 L117.5,150 C110,157 90,157 82.5,150 Z" fill={`url(#${g('roll')})`} />
      {[134, 140, 146].map((y) => (
        <path key={y} d={`M84,${y} C92,${y + 4} 108,${y + 4} 116,${y}`} stroke={dark(c, 0.35)} strokeWidth={0.8} fill="none" opacity={0.6} />
      ))}
    </g>
  )
  const lapels = (fill: string, deep: number) => (
    <g key={k()}>
      <g filter={`url(#${g('soft')})`} opacity={0.55}>
        <path d={`M100,${deep} L80,166 L74,160`} stroke="#000" strokeWidth={2.2} fill="none" />
        <path d={`M100,${deep} L120,166 L126,160`} stroke="#000" strokeWidth={2.2} fill="none" />
      </g>
      <path d={`M88,145 L97,${deep - 12} L100,${deep} L90,${deep - 9} L77.5,164 L84,159.5 L81,150 Z`} fill={light(fill, 0.1)} stroke={dark(fill, 0.4)} strokeWidth={0.7} />
      <path d={`M112,145 L103,${deep - 12} L100,${deep} L110,${deep - 9} L122.5,164 L116,159.5 L119,150 Z`} fill={fill} stroke={dark(fill, 0.4)} strokeWidth={0.7} />
    </g>
  )
  const innerV = (deep: number) => {
    const inner = s.inner ?? 'hemd'
    add(<path key={k()} d={`M86,145 L100,${deep} L114,145 Z`} fill={inner === 'bluse' ? light(innerC, 0) : innerC} />)
    if (inner === 'hemd') {
      add(s.tie ? tie(s.tie) : <path key={k()} d="M92,145 L100,158 L108,145 Z" fill={dark(skin, 0.05)} />)
      add(shirtCollar(innerC))
    } else if (inner === 'rolli') {
      add(roll(innerC))
    } else if (inner === 'shirt') {
      add(<path key={k()} d="M90.5,145 C93,155 107,155 109.5,145 Z" fill={skin} />)
      add(<path key={k()} d="M90.5,145 C93,155 107,155 109.5,145" stroke={dark(innerC, 0.25)} strokeWidth={1.4} fill="none" />)
    } else {
      add(<path key={k()} d="M89,145 L100,170 L111,145 Z" fill={skin} />)
      add(<path key={k()} d="M89,145 L100,170 L111,145" stroke={dark(innerC, 0.15)} strokeWidth={1.6} fill="none" strokeLinejoin="round" />)
    }
  }

  switch (s.outfit) {
    case 'sakko':
    case 'kittel':
    case 'uniform': {
      const deep = s.outfit === 'kittel' ? 200 : 190
      innerV(deep)
      add(lapels(s.outfit === 'kittel' ? light(main, 0.3) : lap, deep))
      if (s.outfit === 'kittel') {
        add(
          <g key={k()}>
            <path d="M120,176 L140,174 L141,196 L121,198 Z" fill="none" stroke={dark(main, 0.18)} strokeWidth={0.9} />
            <path d="M126,168 L126.6,178" stroke="#2F4E78" strokeWidth={2.2} strokeLinecap="round" />
            <path d="M131,166 L131.4,178" stroke={C.messing} strokeWidth={2.2} strokeLinecap="round" />
          </g>,
        )
      } else {
        add(<path key={k()} d="M60,182 L77,180" stroke={dark(main, 0.5)} strokeWidth={1} opacity={0.7} />)
      }
      if (s.outfit === 'uniform') {
        add(
          <g key={k()}>
            <path d="M36,170 L66,157 L69,163 L40,177 Z" fill={dark(main, 0.15)} />
            <path d="M47,169 L64,161.5 M50,172 L66,164.5" stroke={C.messing} strokeWidth={1.3} />
            <path d="M164,170 L134,157 L131,163 L160,177 Z" fill={dark(main, 0.15)} />
            <path d="M153,169 L136,161.5 M150,172 L134,164.5" stroke={C.messing} strokeWidth={1.3} />
            {[[86, 190], [114, 190]].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r={2.4} fill={`url(#${g('brass')})`} stroke={dark(C.messing, 0.4)} strokeWidth={0.4} />
            ))}
          </g>,
        )
      }
      if (s.pin) add(<circle key={k()} cx={84} cy={168} r={2.1} fill={`url(#${g('brass')})`} stroke={dark(C.messing, 0.45)} strokeWidth={0.4} />)
      break
    }
    case 'rolli':
      add(roll(main))
      break
    case 'pullover':
      add(
        <g key={k()}>
          <path d="M88,137 L86,150 L99,155 L100,147 Z" fill={light(innerC, 0.1)} stroke={dark(innerC, 0.3)} strokeWidth={0.6} />
          <path d="M112,137 L114,150 L101,155 L100,147 Z" fill={innerC} stroke={dark(innerC, 0.3)} strokeWidth={0.6} />
          <path d="M85,146 C90,158 110,158 115,146" stroke={dark(main, 0.18)} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M85,146 C90,158 110,158 115,146" stroke={light(main, 0.12)} strokeWidth={1} fill="none" strokeDasharray="0.8 1.6" />
        </g>,
      )
      break
    case 'strickjacke':
      add(<path key={k()} d="M86,145 L100,200 L114,145 Z" fill={innerC} />)
      add(<path key={k()} d="M90.5,145 C93,154 107,154 109.5,145 Z" fill={skin} />)
      add(<path key={k()} d="M90.5,145 C93,154 107,154 109.5,145" stroke={dark(innerC, 0.2)} strokeWidth={1.2} fill="none" />)
      add(
        <g key={k()}>
          <path d="M86,145 L100,200" stroke={dark(main, 0.15)} strokeWidth={4.5} />
          <path d="M114,145 L100,200" stroke={dark(main, 0.15)} strokeWidth={4.5} />
          <path d="M86,145 L100,200 M114,145 L100,200" stroke={light(main, 0.15)} strokeWidth={1} strokeDasharray="0.8 1.5" />
          {[176, 190].map((y) => (
            <circle key={y} cx={100 + (200 - y) * 0.25 + 1} cy={y} r={1.6} fill={light(main, 0.35)} />
          ))}
        </g>,
      )
      break
    case 'mantel':
      add(<path key={k()} d="M88,145 L100,186 L112,145 Z" fill={innerC} />)
      add(
        <g key={k()}>
          <g filter={`url(#${g('soft')})`} opacity={0.5}>
            <path d="M100,188 L72,168" stroke="#000" strokeWidth={2.4} fill="none" />
            <path d="M100,188 L128,168" stroke="#000" strokeWidth={2.4} fill="none" />
          </g>
          <path d="M84,132 L89,146 L100,188 L86,177 L70,166 L77,158 L73,149 L79,139 Z" fill={light(main, 0.08)} stroke={edge} strokeWidth={0.7} />
          <path d="M116,132 L111,146 L100,188 L114,177 L130,166 L123,158 L127,149 L121,139 Z" fill={main} stroke={edge} strokeWidth={0.7} />
          {[[88, 194], [112, 194]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={2.3} fill={dark(main, 0.35)} />
          ))}
        </g>,
      )
      break
    case 'weste':
      add(<path key={k()} d={TORSO[s.b]} fill={`url(#${g('inner')})`} />)
      add(s.tie ? tie(s.tie) : <path key={k()} d="M92,145 L100,158 L108,145 Z" fill={dark(skin, 0.05)} />)
      add(
        <g key={k()}>
          <path d="M56,200 C60,182 70,166 86,149 L100,184 L114,149 C130,166 140,182 144,200 Z" fill={`url(#${g('cloth')})`} stroke={edge} strokeWidth={0.7} />
          {[190, 199].map((y) => (
            <circle key={y} cx={100} cy={y} r={1.7} fill={`url(#${g('brass')})`} />
          ))}
          <path d="M66,186 L80,184 M120,184 L134,186" stroke={edge} strokeWidth={0.9} />
        </g>,
      )
      add(shirtCollar(innerC))
      break
    case 'arbeitsjacke':
      add(<path key={k()} d="M89,145 L100,172 L111,145 Z" fill={innerC} />)
      add(<path key={k()} d="M92,145 C95,152 105,152 108,145 Z" fill={skin} />)
      add(
        <g key={k()}>
          <path d="M87,139 L76,153 L84,165 L98,163 L100,172 Z" fill={light(main, 0.1)} stroke={edge} strokeWidth={0.7} />
          <path d="M113,139 L124,153 L116,165 L102,163 L100,172 Z" fill={main} stroke={edge} strokeWidth={0.7} />
          <path d="M100,172 L100,200" stroke={edge} strokeWidth={1.2} />
          <path d="M100.8,174 L100.8,200" stroke={light(main, 0.3)} strokeWidth={0.5} strokeDasharray="1 1" />
          <rect x={116} y={174} width={20} height={19} rx={1.5} fill="none" stroke={edge} strokeWidth={0.8} />
          <path d="M115.5,174 L136.5,174 L136,180 L116,180 Z" fill={light(main, 0.05)} stroke={edge} strokeWidth={0.7} />
          <path d="M122,166 L122.6,177" stroke={C.messing} strokeWidth={2} strokeLinecap="round" />
          <path d="M122,166 L122.2,168" stroke="#3a2c22" strokeWidth={2} strokeLinecap="round" />
        </g>,
      )
      break
    case 'bluse':
      add(<path key={k()} d="M88,145 L100,178 L112,145 Z" fill={skin} />)
      add(
        <g key={k()}>
          <path d="M88,145 C92,160 97,172 100,178 C104,186 112,193 122,200" stroke={dark(main, 0.35)} strokeWidth={1.4} fill="none" />
          <path d="M112,145 C109,156 104,168 100,178" stroke={dark(main, 0.3)} strokeWidth={1.2} fill="none" />
          <g filter={`url(#${g('soft')})`} opacity={0.4}>
            <path d="M74,200 C80,186 88,180 98,178" stroke={dark(main, 0.5)} strokeWidth={2} fill="none" />
          </g>
        </g>,
      )
      break
    case 'hemd':
      add(<path key={k()} d="M90,145 L100,168 L110,145 Z" fill={skin} />)
      add(
        <g key={k()}>
          <path d="M88,138 L81,153 L96,165 L99.5,156 Z" fill={light(main, 0.1)} stroke={edge} strokeWidth={0.6} />
          <path d="M112,138 L119,153 L104,165 L100.5,156 Z" fill={main} stroke={edge} strokeWidth={0.6} />
          <path d="M100,168 L100,200" stroke={edge} strokeWidth={0.9} />
          {[178, 192].map((y) => (
            <circle key={y} cx={101.6} cy={y} r={1.1} fill={light(main, 0.4)} />
          ))}
        </g>,
      )
      break
  }
  if (s.flecks) {
    const r = rng(s.skin * 7 + s.face.length)
    const cols = [C.senf, C.rost, '#4E7FA6', C.elfenbein, '#5F8A5A']
    for (let n = 0; n < 9; n++) {
      const x = 40 + r() * 120
      const y = 172 + r() * 26
      if (Math.abs(x - 100) < 12) continue
      add(<ellipse key={k()} cx={x} cy={y} rx={0.9 + r() * 1.6} ry={0.7 + r() * 1.1} fill={cols[n % cols.length]} opacity={0.85} />)
    }
  }
  return <>{out}</>
}

function Necklace({ type, g }: { type: Necklace; g: (k: string) => string }) {
  const arc = 'M90,146 C93,163 107,163 110,146'
  if (type === 'perlen') {
    const pts: ReactNode[] = []
    for (let n = 0; n <= 12; n++) {
      const t = n / 12
      const x = (1 - t) ** 3 * 90 + 3 * (1 - t) ** 2 * t * 93 + 3 * (1 - t) * t * t * 107 + t ** 3 * 110
      const y = (1 - t) ** 3 * 146 + 3 * (1 - t) ** 2 * t * 163 + 3 * (1 - t) * t * t * 163 + t ** 3 * 146
      pts.push(<circle key={n} cx={x} cy={y} r={1.25} fill={`url(#${g('pearl')})`} />)
    }
    return <g>{pts}</g>
  }
  return (
    <g>
      <path d={arc} stroke={C.messing} strokeWidth={0.6} fill="none" />
      {type === 'kette' ? (
        <path d="M100,158 L102.5,161.5 L100,166 L97.5,161.5 Z" fill={`url(#${g('brass')})`} stroke={dark(C.messing, 0.4)} strokeWidth={0.3} />
      ) : (
        <g>
          <circle cx={100} cy={162.5} r={4} fill={`url(#${g('brass')})`} stroke={dark(C.messing, 0.45)} strokeWidth={0.4} />
          <path d="M100,159.4 L100.9,162.5 L100,165.6 L99.1,162.5 Z M96.9,162.5 L100,161.6 L103.1,162.5 L100,163.4 Z" fill="#2a2420" />
        </g>
      )}
    </g>
  )
}

function Scarf({ c, g }: { c: [string, string]; g: (k: string) => string }) {
  const [a, b] = c
  return (
    <g>
      <path d="M83,132 C88,145 112,145 117,132 L121,149 C112,160 88,160 79,149 Z" fill={`url(#${g('scarf')})`} />
      <path d="M81,141 C90,151 110,151 119,141" stroke={dark(a, 0.3)} strokeWidth={0.8} fill="none" opacity={0.6} />
      <path d="M105,151 L118,148 L120,198 L106,200 Z" fill={dark(a, 0.08)} />
      <path d="M105.5,166 L118.6,164 M105.8,172 L118.9,170 M106.2,188 L119.6,186" stroke={b} strokeWidth={1.6} />
      <path d="M96,150 L108,149 L103,159 L95,158 Z" fill={dark(a, 0.2)} />
    </g>
  )
}

/** Porträt Nummer i (0–29, wird zyklisch fortgesetzt). */
export const Portrait = memo(function Portrait({ i, size = 64, framed = true, title }: { i: number; size?: number; framed?: boolean; title?: string }) {
  const raw = useId()
  const p = 'pt' + raw.replace(/[^a-zA-Z0-9_-]/g, '')
  const g = (key: string) => `${p}-${key}`
  const idx = norm(i)
  const s = S[idx]
  const F = FACES[s.face]
  const face = facePath(s.face)
  const skin = SKIN[s.skin]
  const skinSh = mix(skin, '#3a1a10', 0.32)
  const skinHl = mix(skin, '#fff3e6', 0.22)
  const ink = mix(skin, '#1a0c08', 0.72)
  const lip = mix(skin, '#9a3e3a', s.b === 'f' ? 0.42 : 0.22)
  const greyish = s.hc === 'grau' || s.hc === 'silber' || s.hc === 'meliert'
  const hair = HAIR[s.hc]
  const brow = greyish ? mix(hair, '#3a3430', 0.45) : s.hc === 'blond' ? dark(hair, 0.3) : dark(hair, 0.05)
  const H = hairShape(s.hair)
  const r = rng(idx + 11)
  const ex = 13.5
  const ey = 92
  const isM = s.b === 'm'
  const smile = s.smile ?? 0.4
  const hairOpacity = s.hair === 'raspel' ? 0.82 : 1
  const earX = F.wt + 0.6
  const [bgA, bgB] = BG[s.bg]
  const label = title ?? s.role

  // Haarstruktur: kurze Striche vom Wirbel aus, auf die Frisur zugeschnitten
  const strands: ReactNode[] = []
  if (!H.curly && s.hair !== 'glatze') {
    for (let n = 0; n < 46; n++) {
      const x = 56 + r() * 88
      const y = 30 + r() * (s.hair === 'lang' || s.hair === 'wellen' || s.hair === 'bob' ? 130 : 60)
      const dx = x - 100, dy = y - 26
      const len = Math.hypot(dx, dy) || 1
      const l = 6 + r() * 10
      const ux = dx / len, uy = dy / len
      const bend = (r() - 0.5) * 4
      const d = `M${f2(x)},${f2(y)} q${f2(ux * l * 0.5 - uy * bend)},${f2(uy * l * 0.5 + ux * bend)} ${f2(ux * l)},${f2(uy * l)}`
      strands.push(<path key={n} d={d} stroke={n % 3 === 0 ? dark(hair, 0.45) : light(hair, 0.35)} strokeWidth={0.55} opacity={n % 3 === 0 ? 0.35 : 0.3} fill="none" />)
    }
  }
  const curls: ReactNode[] = []
  if (H.curly) {
    for (let n = 0; n < 60; n++) {
      const x = 48 + r() * 104
      const y = 30 + r() * 100
      const rr = 1.6 + r() * 2.2
      const a = r() * Math.PI * 2
      curls.push(
        <path
          key={n}
          d={`M${f2(x + rr * Math.cos(a))},${f2(y + rr * Math.sin(a))} A${f2(rr)},${f2(rr)} 0 1 1 ${f2(x + rr * Math.cos(a + 2.6))},${f2(y + rr * Math.sin(a + 2.6))}`}
          stroke={n % 2 ? light(hair, 0.3) : dark(hair, 0.4)}
          strokeWidth={0.7}
          opacity={0.45}
          fill="none"
        />,
      )
    }
  }
  const beardTex: ReactNode[] = []
  if (s.beard) {
    for (let n = 0; n < 70; n++) {
      const x = 66 + r() * 68
      const y = 96 + r() * 54
      const a = Math.PI / 2 + (x - 100) / 60 + (r() - 0.5) * 0.6
      const l = 1.6 + r() * 2.2
      beardTex.push(<path key={n} d={`M${f2(x)},${f2(y)} l${f2(Math.cos(a) * l)},${f2(Math.sin(a) * l)}`} stroke={n % 2 ? light(hair, 0.3) : dark(hair, 0.4)} strokeWidth={0.5} opacity={0.5} />)
    }
  }

  const beardPath =
    s.beard === 'voll' || s.beard === 'kurz'
      ? `M${100 - earX + 1},88 C${100 - earX + 2},104 ${100 - F.wc + 6},116 86,119 C92,118.5 96,118 100,118.6 C104,118 108,118.5 114,119 C${100 + F.wc - 6},116 ${100 + earX - 2},104 ${100 + earX - 1},88 L${100 + earX + 1.5},100 C${100 + F.wj + 6},128 ${120},${F.cy + 9} 100,${F.cy + (s.beard === 'voll' ? 10 : 3)} C80,${F.cy + 9} ${100 - F.wj - 6},128 ${100 - earX - 1.5},100 Z M92,125 C95,129.5 105,129.5 108,125 C105,123.8 95,123.8 92,125 Z`
      : s.beard === 'kinn'
        ? `M90,130 C94,127.5 106,127.5 110,130 C110,138 106,${F.cy + 4} 100,${F.cy + 5} C94,${F.cy + 4} 90,138 90,130 Z`
        : ''
  const moustache = s.beard ? 'M88.5,124.5 C91,118.5 97,118.2 100,120 C103,118.2 109,118.5 111.5,124.5 C107,121.8 93,121.8 88.5,124.5 Z' : ''

  const eye = (cx: number, side: 1 | -1) => {
    const o = side // 1 = rechts im Bild
    const almond = `M${cx - 6.2 * o},${ey + 0.4} C${cx - 3 * o},${ey - 4.4} ${cx + 3 * o},${ey - 4.6} ${cx + 6.4 * o},${ey - 0.2} C${cx + 3 * o},${ey + 2.9} ${cx - 3 * o},${ey + 3} ${cx - 6.2 * o},${ey + 0.4} Z`
    const cid = g('eye' + (o > 0 ? 'r' : 'l'))
    return (
      <g>
        <clipPath id={cid}>
          <path d={almond} />
        </clipPath>
        <path d={almond} fill="#F2EDE4" />
        <g clipPath={`url(#${cid})`}>
          <circle cx={cx + 0.3 * o * 0} cy={ey - 0.6} r={3.15} fill={`url(#${g('iris')})`} />
          <circle cx={cx} cy={ey - 0.6} r={1.35} fill="#120C0A" />
          <circle cx={cx - 1.1} cy={ey - 1.8} r={0.75} fill="#fff" opacity={0.9} />
          <path d={`M${cx - 8},${ey - 5} L${cx + 8},${ey - 5} L${cx + 8},${ey - 1.6} C${cx + 3},${ey - 3.4} ${cx - 3},${ey - 3.4} ${cx - 8},${ey - 1.6} Z`} fill={skinSh} opacity={0.35} />
        </g>
        <path d={`M${cx - 6.4 * o},${ey + 0.5} C${cx - 3 * o},${ey - 4.5} ${cx + 3 * o},${ey - 4.8} ${cx + 6.6 * o},${ey - 0.3}${isM ? '' : ` L${cx + 7.8 * o},${ey - 1.6}`}`} stroke={ink} strokeWidth={isM ? 1.15 : 1.45} fill="none" strokeLinecap="round" />
        <path d={`M${cx - 5.5 * o},${ey + 1.4} C${cx - 2 * o},${ey + 3.4} ${cx + 3 * o},${ey + 3.2} ${cx + 6 * o},${ey + 0.4}`} stroke={ink} strokeWidth={0.5} fill="none" opacity={0.35} />
        <path d={`M${cx - 6 * o},${ey - 2.8} C${cx - 2 * o},${ey - 7} ${cx + 4 * o},${ey - 7} ${cx + 7 * o},${ey - 3}`} stroke={skinSh} strokeWidth={0.8} fill="none" opacity={0.6} />
      </g>
    )
  }
  const browPath = (o: 1 | -1) => {
    const t = isM ? 3.1 : 2.2
    const x0 = 100 + 6.5 * o
    return `M${x0},${85.6} C${x0 + 4 * o},${82.2 - t * 0.3} ${x0 + 9 * o},${80.6 - t * 0.2} ${x0 + 15.5 * o},${83.6} C${x0 + 9 * o},${81.6 + t * 0.5} ${x0 + 4 * o},${83 + t * 0.6} ${x0},${85.6 + t * 0.7} Z`
  }
  const mouthY = 124
  const sm = smile * 1.6

  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={label} className="portrait">
      <title>{label}</title>
      <defs>
        <radialGradient id={g('bg')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={bgA} />
          <stop offset="1" stopColor={bgB} />
        </radialGradient>
        <clipPath id={g('disc')}>
          <circle cx={100} cy={100} r={framed ? 96 : 100} />
        </clipPath>
        <clipPath id={g('face')}>
          <path d={face} />
        </clipPath>
        <filter id={g('soft')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={1.6} />
        </filter>
        <filter id={g('blur')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={4} />
        </filter>
        <filter id={g('drop')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={2.2} />
        </filter>
        <radialGradient id={g('skin')} cx="0.4" cy="0.4" r="0.72">
          <stop offset="0" stopColor={skinHl} />
          <stop offset="0.55" stopColor={skin} />
          <stop offset="1" stopColor={mix(skin, skinSh, 0.75)} />
        </radialGradient>
        <linearGradient id={g('neck')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={mix(skin, skinSh, 0.35)} />
          <stop offset="0.5" stopColor={mix(skin, skinSh, 0.2)} />
          <stop offset="1" stopColor={skinSh} />
        </linearGradient>
        <radialGradient id={g('hair')} cx="0.36" cy="0.22" r="0.85">
          <stop offset="0" stopColor={light(hair, greyish ? 0.2 : 0.28)} />
          <stop offset="0.45" stopColor={hair} />
          <stop offset="1" stopColor={dark(hair, 0.42)} />
        </radialGradient>
        <radialGradient id={g('curl')} cx="0.4" cy="0.35" r="0.65">
          <stop offset="0" stopColor={light(hair, greyish ? 0.12 : 0.16)} />
          <stop offset="0.6" stopColor={hair} />
          <stop offset="1" stopColor={dark(hair, 0.3)} stopOpacity={0.6} />
        </radialGradient>
        <radialGradient id={g('iris')} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor={light(EYES[s.eye], 0.25)} />
          <stop offset="0.7" stopColor={EYES[s.eye]} />
          <stop offset="1" stopColor={dark(EYES[s.eye], 0.55)} />
        </radialGradient>
        <linearGradient id={g('cloth')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={light(s.main, 0.14)} />
          <stop offset="0.45" stopColor={s.main} />
          <stop offset="1" stopColor={dark(s.main, 0.38)} />
        </linearGradient>
        <linearGradient id={g('inner')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={light(s.innerColor ?? C.elfenbein, 0.1)} />
          <stop offset="1" stopColor={dark(s.innerColor ?? C.elfenbein, 0.22)} />
        </linearGradient>
        <linearGradient id={g('roll')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={light(s.outfit === 'rolli' ? s.main : s.innerColor ?? s.main, 0.12)} />
          <stop offset="1" stopColor={dark(s.outfit === 'rolli' ? s.main : s.innerColor ?? s.main, 0.35)} />
        </linearGradient>
        <linearGradient id={g('lip')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dark(lip, 0.08)} />
          <stop offset="1" stopColor={light(lip, 0.1)} />
        </linearGradient>
        <linearGradient id={g('brass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F0D99A" />
          <stop offset="0.5" stopColor={C.messing} />
          <stop offset="1" stopColor="#7E6230" />
        </linearGradient>
        <radialGradient id={g('pearl')} cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#C9C2B6" />
        </radialGradient>
        <linearGradient id={g('scarf')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={light(s.scarf?.[0] ?? '#888888', 0.15)} />
          <stop offset="1" stopColor={dark(s.scarf?.[0] ?? '#888888', 0.3)} />
        </linearGradient>
        <linearGradient id={g('lens')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.22} />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity={0.04} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0.12} />
        </linearGradient>
        <linearGradient id={g('rim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EED79B" />
          <stop offset="0.5" stopColor={C.messing} />
          <stop offset="1" stopColor="#806232" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${g('disc')})`}>
        {/* Hintergrund mit Lichthof */}
        <rect width={200} height={200} fill={`url(#${g('bg')})`} />
        <ellipse cx={92} cy={86} rx={58} ry={52} fill="#F4F0E5" opacity={0.1} filter={`url(#${g('blur')})`} />
        <g transform="translate(100 103) scale(1.17) translate(-100 -100)">

        {/* Haar hinten */}
        {H.back && (
          <g opacity={hairOpacity}>
            {H.back.map((d, n) => (
              <path key={n} d={d} fill={dark(hair, 0.18)} />
            ))}
            {(H.curlsBack ?? []).map(([x, y, r], n) => (
              <circle key={'c' + n} cx={x} cy={y} r={r} fill={`url(#${g('curl')})`} />
            ))}
            {H.bun && <path d="M90,30 C96,26 106,27 110,33 M92,38 C98,34 106,35 109,40" stroke={light(hair, 0.3)} strokeWidth={0.8} fill="none" opacity={0.5} />}
          </g>
        )}
        {H.back && H.curly && (
          <g clipPath={`url(#${g('hb')})`}>
            <clipPath id={g('hb')}>
              {H.back.map((d, n) => (
                <path key={n} d={d} />
              ))}
              {(H.curlsBack ?? []).map(([x, y, r], n) => (
                <circle key={'c' + n} cx={x} cy={y} r={r} />
              ))}
            </clipPath>
            {curls}
          </g>
        )}

        {/* Hals */}
        <path d={`M${100 - (isM ? 14 : 11.5)},112 L${100 - (isM ? 15 : 12.5)},150 C92,158 108,158 ${100 + (isM ? 15 : 12.5)},150 L${100 + (isM ? 14 : 11.5)},112 Z`} fill={`url(#${g('neck')})`} />
        <ellipse cx={100} cy={F.cy + 1} rx={isM ? 17 : 14} ry={7} fill={skinSh} opacity={0.65} filter={`url(#${g('soft')})`} />
        {s.age === 2 && <path d={`M${isM ? 92 : 93},140 C96,146 98,150 98,154 M${isM ? 108 : 107},140 C104,146 102,150 102,154`} stroke={skinSh} strokeWidth={0.7} fill="none" opacity={0.5} />}

        {/* Kleidung */}
        <g filter={`url(#${g('drop')})`} opacity={0.4}>
          <path d={TORSO[s.b]} fill="#000" transform="translate(0,-3)" />
        </g>
        <Garment s={s} g={g} skin={mix(skin, skinSh, 0.25)} />
        {s.neck && <Necklace type={s.neck} g={g} />}
        {s.scarf && <Scarf c={s.scarf} g={g} />}

        {/* Zopf über der Schulter */}
        {H.braid && (
          <g>
            {Array.from({ length: 7 }, (_, n) => {
              const cx = 71.5 - n * 1.6
              const cy = 116 + n * 9.5
              return (
                <g key={n} transform={`rotate(${n % 2 ? 28 : -28} ${cx} ${cy})`}>
                  <ellipse cx={cx} cy={cy} rx={5.6 - n * 0.25} ry={6.8} fill={`url(#${g('hair')})`} stroke={dark(hair, 0.45)} strokeWidth={0.6} />
                  <path d={`M${cx - 2},${cy - 4} C${cx},${cy - 1} ${cx},${cy + 1} ${cx - 1},${cy + 4}`} stroke={light(hair, 0.35)} strokeWidth={0.6} fill="none" opacity={0.6} />
                </g>
              )
            })}
            <rect x={58.5} y={178} width={8} height={3.4} rx={1.2} fill={dark(hair, 0.55)} transform="rotate(-8 62 180)" />
            <path d="M58,181 C57,188 60,193 61,197 C63,192 66,188 66,181 Z" fill={`url(#${g('hair')})`} />
          </g>
        )}

        {/* Ohren */}
        {[-1, 1].map((o) => (
          <g key={o}>
            <path
              d={`M${100 + o * (earX - 2)},86 C${100 + o * (earX + 6)},82 ${100 + o * (earX + 8.5)},92 ${100 + o * (earX + 6.5)},101 C${100 + o * (earX + 5)},108 ${100 + o * (earX + 2)},112 ${100 + o * (earX - 1.5)},110 Z`}
              fill={o < 0 ? mix(skin, skinSh, 0.2) : mix(skin, skinSh, 0.5)}
            />
            <path d={`M${100 + o * (earX + 1)},90 C${100 + o * (earX + 5)},89 ${100 + o * (earX + 5.5)},96 ${100 + o * (earX + 3.5)},101`} stroke={skinSh} strokeWidth={1.2} fill="none" opacity={0.7} />
          </g>
        ))}

        {/* Gesicht */}
        <path d={face} fill={`url(#${g('skin')})`} />
        <g clipPath={`url(#${g('face')})`}>
          <g filter={`url(#${g('blur')})`}>
            <ellipse cx={100 + F.wc + 2} cy={100} rx={11} ry={40} fill={skinSh} opacity={0.55} />
            <ellipse cx={100 - F.wc - 6} cy={104} rx={6} ry={30} fill={skinSh} opacity={0.3} />
            <ellipse cx={100} cy={F.cy + 2} rx={22} ry={6} fill={skinSh} opacity={0.4} />
            <ellipse cx={86.5} cy={89} rx={9} ry={5} fill={skinSh} opacity={0.32} />
            <ellipse cx={113.5} cy={89} rx={9} ry={5} fill={skinSh} opacity={0.4} />
            <ellipse cx={84} cy={109} rx={7} ry={4.5} fill="#D0645A" opacity={s.b === 'f' ? 0.2 : 0.1} />
            <ellipse cx={116} cy={109} rx={7} ry={4.5} fill="#D0645A" opacity={s.b === 'f' ? 0.16 : 0.08} />
            <ellipse cx={83} cy={99} rx={6} ry={3} fill={skinHl} opacity={0.5} />
            <ellipse cx={92} cy={66} rx={12} ry={6} fill={skinHl} opacity={0.45} />
            <ellipse cx={100} cy={136} rx={6} ry={2.5} fill={skinHl} opacity={0.35} />
          </g>
          {/* Schatten der Frisur auf der Stirn */}
          {s.hair !== 'glatze' && (
            <g transform="translate(1.5,3)" filter={`url(#${g('soft')})`} opacity={0.35}>
              {H.front.map((d, n) => (
                <path key={n} d={d} fill={skinSh} />
              ))}
            </g>
          )}
          {s.hat && <ellipse cx={100} cy={s.hat === 'barett' ? 56 : 62} rx={40} ry={9} fill={skinSh} opacity={0.5} filter={`url(#${g('soft')})`} />}
        </g>

        {/* Altersspuren */}
        <g stroke={skinSh} fill="none" strokeLinecap="round">
          <path d="M92.5,111 C88.5,115 87,120 88,127" strokeWidth={1} opacity={0.18 + s.age * 0.16} />
          <path d="M107.5,111 C111.5,115 113,120 112,127" strokeWidth={1} opacity={0.18 + s.age * 0.16} />
          {s.age >= 1 && (
            <>
              <path d="M86,71 C94,69.2 106,69.2 114,71" strokeWidth={0.8} opacity={0.25 + (s.age - 1) * 0.2} />
              <path d={`M${100 + ex + 7.5},92 L${100 + ex + 11},90.5 M${100 - ex - 7.5},92 L${100 - ex - 11},90.5`} strokeWidth={0.6} opacity={0.35} />
            </>
          )}
          {s.age === 2 && (
            <>
              <path d="M84,66 C94,64 106,64 116,66" strokeWidth={0.8} opacity={0.4} />
              <path d={`M${100 + ex + 7.5},94.5 L${100 + ex + 11.5},95 M${100 - ex - 7.5},94.5 L${100 - ex - 11.5},95 M${100 + ex + 7},96.8 L${100 + ex + 10},99 M${100 - ex - 7},96.8 L${100 - ex - 10},99`} strokeWidth={0.6} opacity={0.4} />
              <path d={`M${100 - ex - 5},97.5 C${100 - ex - 1},100 ${100 - ex + 3},100 ${100 - ex + 6},98 M${100 + ex + 5},97.5 C${100 + ex + 1},100 ${100 + ex - 3},100 ${100 + ex - 6},98`} strokeWidth={0.7} opacity={0.45} />
              <path d="M89.5,130 C88.5,134 88.5,137 89.5,140 M110.5,130 C111.5,134 111.5,137 110.5,140" strokeWidth={0.8} opacity={0.35} />
              <path d="M97,84 L97.5,88 M103,84 L102.5,88" strokeWidth={0.6} opacity={0.35} />
            </>
          )}
        </g>

        {/* Augen und Brauen */}
        {eye(100 - ex, -1)}
        {eye(100 + ex, 1)}
        <path d={browPath(-1)} fill={brow} />
        <path d={browPath(1)} fill={dark(brow, 0.08)} />

        {/* Nase */}
        <g filter={`url(#${g('soft')})`}>
          <path d="M103.6,90 C104.8,98 105.4,104 106.4,109" stroke={skinSh} strokeWidth={2.6} fill="none" opacity={0.45} />
          <path d="M98.6,90 L98.4,106" stroke={skinHl} strokeWidth={1.8} fill="none" opacity={0.5} />
          <ellipse cx={100} cy={114.2} rx={isM ? 7.5 : 6.5} ry={2.4} fill={skinSh} opacity={0.5} />
        </g>
        <path d={`M${isM ? 93 : 94},109.5 C${isM ? 91.4 : 92.6},112.5 ${isM ? 93.4 : 94.4},115 97,114.4`} stroke={skinSh} strokeWidth={1.1} fill="none" opacity={0.85} strokeLinecap="round" />
        <path d={`M${isM ? 107 : 106},109.5 C${isM ? 108.6 : 107.4},112.5 ${isM ? 106.6 : 105.6},115 103,114.4`} stroke={skinSh} strokeWidth={1.1} fill="none" opacity={0.95} strokeLinecap="round" />
        <ellipse cx={96.4} cy={113.4} rx={1.7} ry={0.85} fill={dark(skinSh, 0.35)} opacity={0.7} />
        <ellipse cx={103.6} cy={113.4} rx={1.7} ry={0.85} fill={dark(skinSh, 0.35)} opacity={0.75} />
        <circle cx={99} cy={110} r={1.5} fill="#fff" opacity={0.28} filter={`url(#${g('soft')})`} />

        {/* Mund */}
        <g filter={`url(#${g('soft')})`}>
          <ellipse cx={100} cy={mouthY + 7.5} rx={5.5} ry={1.6} fill={skinSh} opacity={0.45} />
          <path d={`M95.5,${mouthY - 5} L100,${mouthY - 3} L104.5,${mouthY - 5}`} stroke={skinSh} strokeWidth={1.2} fill="none" opacity={0.3} />
        </g>
        <path
          d={`M${90.5},${mouthY - sm * 0.5} C${94},${mouthY - 2.6} ${97},${mouthY - 3.6} 100,${mouthY - 2.4} C103,${mouthY - 3.6} 106,${mouthY - 2.6} ${109.5},${mouthY - sm * 0.5} C104,${mouthY + 0.4} 96,${mouthY + 0.4} ${90.5},${mouthY - sm * 0.5} Z`}
          fill={dark(lip, 0.12)}
        />
        <path
          d={`M${91},${mouthY - sm * 0.5 + 0.2} C95,${mouthY + 0.9} 105,${mouthY + 0.9} ${109},${mouthY - sm * 0.5 + 0.2} C106.5,${mouthY + (isM ? 3.6 : 4.6)} 93.5,${mouthY + (isM ? 3.6 : 4.6)} ${91},${mouthY - sm * 0.5 + 0.2} Z`}
          fill={`url(#${g('lip')})`}
        />
        <path d={`M${90.5},${mouthY - sm * 0.5} C95,${mouthY + 0.8 + sm * 0.3} 105,${mouthY + 0.8 + sm * 0.3} ${109.5},${mouthY - sm * 0.5}`} stroke={dark(lip, 0.55)} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <ellipse cx={99} cy={mouthY + 2.2} rx={3} ry={0.7} fill="#fff" opacity={0.22} />
        <path d={`M${89.5},${mouthY - sm * 0.5 - 0.6} C${89},${mouthY - sm * 0.5 + 0.6} ${89.4},${mouthY - sm * 0.5 + 1.2} ${90.2},${mouthY - sm * 0.5 + 1.4} M${110.5},${mouthY - sm * 0.5 - 0.6} C${111},${mouthY - sm * 0.5 + 0.6} ${110.6},${mouthY - sm * 0.5 + 1.2} ${109.8},${mouthY - sm * 0.5 + 1.4}`} stroke={skinSh} strokeWidth={0.7} fill="none" opacity={0.5 * smile} />

        {/* Bart */}
        {s.beard && (
          <g opacity={s.beard === 'kurz' ? 0.6 : 1}>
            {beardPath && <path d={beardPath} fill={`url(#${g('hair')})`} fillRule="evenodd" opacity={s.beard === 'kurz' ? 0.85 : 0.97} />}
            {beardPath && (
              <g clipPath={`url(#${g('beard')})`}>
                <clipPath id={g('beard')}>
                  <path d={beardPath} clipRule="evenodd" />
                </clipPath>
                {beardTex}
              </g>
            )}
            <path d={moustache} fill={dark(hair, 0.08)} />
            <path d="M91,123 C95,120.5 98,120.4 100,121.4 C102,120.4 105,120.5 109,123" stroke={light(hair, 0.35)} strokeWidth={0.5} fill="none" opacity={0.6} />
          </g>
        )}

        {/* Ohrschmuck */}
        {s.ear &&
          [-1, 1].map((o) => {
            const x = 100 + o * (earX + 2.6)
            const y = 108.5
            if (s.ear === 'perle') return <circle key={o} cx={x} cy={y} r={2.1} fill={`url(#${g('pearl')})`} />
            if (s.ear === 'creole') return <circle key={o} cx={x} cy={y + 4} r={4} fill="none" stroke={`url(#${g('brass')})`} strokeWidth={1.1} />
            if (s.ear === 'tropfen')
              return <path key={o} d={`M${x},${y - 1} L${x + 1.4},${y + 4} C${x + 1.8},${y + 7} ${x - 1.8},${y + 7} ${x - 1.4},${y + 4} Z`} fill={`url(#${g('brass')})`} stroke={dark(C.messing, 0.4)} strokeWidth={0.3} />
            return <circle key={o} cx={x} cy={y} r={1.5} fill={`url(#${g('brass')})`} />
          })}

        {/* Haar vorne */}
        <g opacity={hairOpacity}>
          {H.front.map((d, n) => (
            <path key={n} d={d} fill={`url(#${g('hair')})`} />
          ))}
          {(H.curlsFront ?? []).map(([x, y, r], n) => (
            <circle key={'c' + n} cx={x} cy={y} r={r} fill={`url(#${g('curl')})`} />
          ))}
        </g>
        <clipPath id={g('hf')}>
          {H.front.map((d, n) => (
            <path key={n} d={d} />
          ))}
          {(H.curlsFront ?? []).map(([x, y, r], n) => (
            <circle key={'c' + n} cx={x} cy={y} r={r} />
          ))}
        </clipPath>
        <g clipPath={`url(#${g('hf')})`} opacity={hairOpacity}>
          {strands}
          {H.curly && curls}
          {(H.lines ?? []).map((l, n) => (
            <path key={n} d={smooth(l, false)} stroke={light(hair, 0.4)} strokeWidth={0.9} fill="none" opacity={0.45} />
          ))}
          {!H.curly && <path d="M66,74 C68,56 82,45 100,43.5 C114,43 126,48 133,58" stroke="#fff" strokeWidth={4.5} fill="none" opacity={0.16} filter={`url(#${g('soft')})`} />}
          {!H.curly && <path d="M70,66 C76,54 88,48 100,47.5" stroke="#fff" strokeWidth={2} fill="none" opacity={0.18} filter={`url(#${g('soft')})`} />}
        </g>
        {s.hair === 'glatze' && <ellipse cx={90} cy={56} rx={10} ry={4.5} fill="#fff" opacity={0.18} filter={`url(#${g('soft')})`} transform="rotate(-15 90 56)" />}

        {/* Brille */}
        {s.glasses && (
          <g>
            <g filter={`url(#${g('soft')})`} opacity={0.3}>
              <path d={`M${100 - ex - 8},${ey + 7} L${100 - ex + 8},${ey + 7} M${100 + ex - 8},${ey + 7} L${100 + ex + 8},${ey + 7}`} stroke={skinSh} strokeWidth={1.6} />
            </g>
            {[-1, 1].map((o) => {
              const cx = 100 + o * ex
              const lens =
                s.glasses === 'rund'
                  ? `M${cx - 8.2},${ey} a8.2,8.2 0 1 0 16.4,0 a8.2,8.2 0 1 0 -16.4,0 Z`
                  : `M${cx - 9.2},${ey - 5.2} Q${cx - 9.2},${ey - 6} ${cx - 8},${ey - 6} L${cx + 8},${ey - 6} Q${cx + 9.2},${ey - 6} ${cx + 9.2},${ey - 5} L${cx + 8.6},${ey + 3.4} Q${cx + 8},${ey + 6} ${cx + 5},${ey + 6} L${cx - 5},${ey + 6} Q${cx - 8},${ey + 6} ${cx - 8.6},${ey + 3.4} Z`
              return (
                <g key={o}>
                  <path d={lens} fill={`url(#${g('lens')})`} stroke={s.frame ?? '#222'} strokeWidth={s.glasses === 'halb' ? 0.8 : 1.3} />
                  {s.glasses === 'halb' && <path d={`M${cx - 9.2},${ey - 1} L${cx - 9.2},${ey - 5.2} Q${cx - 9.2},${ey - 6} ${cx - 8},${ey - 6} L${cx + 8},${ey - 6} Q${cx + 9.2},${ey - 6} ${cx + 9.2},${ey - 5} L${cx + 9},${ey - 1}`} stroke={s.frame ?? '#222'} strokeWidth={2.4} fill="none" />}
                  <path d={`M${cx - 5},${ey - 3} L${cx - 1},${ey - 5.5}`} stroke="#fff" strokeWidth={1} opacity={0.35} strokeLinecap="round" />
                  <path d={`M${cx + o * (s.glasses === 'rund' ? 8.2 : 9.2)},${ey - 2} L${100 + o * (earX + 1)},${ey - 3}`} stroke={s.frame ?? '#222'} strokeWidth={1.1} />
                </g>
              )
            })}
            <path d={`M${100 - ex + (s.glasses === 'rund' ? 8.2 : 9.2)},${ey - 1.5} C${97},${ey - 4} ${103},${ey - 4} ${100 + ex - (s.glasses === 'rund' ? 8.2 : 9.2)},${ey - 1.5}`} stroke={s.frame ?? '#222'} strokeWidth={1.2} fill="none" />
          </g>
        )}

        {/* Kopfbedeckung */}
        {s.hat === 'barett' && (
          <g>
            <path d="M60,64 C52,48 70,30 100,29 C130,28 150,40 146,56 C140,64 120,62 100,62 C84,62 70,66 60,64 Z" fill={`url(#${g('hatg')})`} />
            <linearGradient id={g('hatg')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={light(C.bordeaux, 0.15)} />
              <stop offset="1" stopColor={dark(C.bordeaux, 0.45)} />
            </linearGradient>
            <path d="M64,62 C80,58 120,57 142,57" stroke={dark(C.bordeaux, 0.5)} strokeWidth={2.2} fill="none" />
            <path d="M100,29 L101,25" stroke={dark(C.bordeaux, 0.4)} strokeWidth={2} strokeLinecap="round" />
            <ellipse cx={86} cy={40} rx={16} ry={5} fill="#fff" opacity={0.12} filter={`url(#${g('soft')})`} />
          </g>
        )}
        {s.hat === 'kapitaen' && (
          <g>
            <linearGradient id={g('capg')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={light(C.navy, 0.18)} />
              <stop offset="1" stopColor={dark(C.navy, 0.4)} />
            </linearGradient>
            <path d="M58,52 C56,36 76,26 100,26 C124,26 144,36 142,52 L134,62 L66,62 Z" fill={`url(#${g('capg')})`} />
            <path d="M64,52 C80,48 120,48 136,52 L134,64 C120,61 80,61 66,64 Z" fill={dark(C.navy, 0.35)} />
            <path d="M66,58 C80,55.5 120,55.5 134,58" stroke={C.messing} strokeWidth={1.4} fill="none" />
            <path d="M64,63 C78,74 122,74 136,63 C122,68 78,68 64,63 Z" fill="#111417" />
            <path d="M74,67 C88,71 112,71 126,67" stroke="#fff" strokeWidth={0.8} opacity={0.25} fill="none" />
            <ellipse cx={100} cy={51} rx={6.5} ry={4.6} fill={`url(#${g('brass')})`} />
            <path d="M100,47.8 L101.2,50.4 L104,50.6 L101.8,52.4 L102.6,55 L100,53.6 L97.4,55 L98.2,52.4 L96,50.6 L98.8,50.4 Z" fill="#4a3a1e" opacity={0.8} />
          </g>
        )}
        {s.hat === 'hut' && (
          <g>
            <linearGradient id={g('hutg')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={light(C.tweed, 0.2)} />
              <stop offset="1" stopColor={dark(C.tweed, 0.45)} />
            </linearGradient>
            <path d="M48,62 C54,52 146,52 152,62 C148,72 52,72 48,62 Z" fill={dark(C.tweed, 0.25)} />
            <path d="M68,60 C66,42 74,30 100,31 C126,30 134,42 132,60 C120,63 80,63 68,60 Z" fill={`url(#${g('hutg')})`} />
            <path d="M88,33 C96,38 104,38 112,33" stroke={dark(C.tweed, 0.45)} strokeWidth={1.2} fill="none" />
            <path d="M68.5,54 C80,57 120,57 131.5,54 L132,60 C120,63 80,63 68,60 Z" fill={dark(C.bordeaux, 0.2)} />
            <path d="M52,62 C70,66 130,66 148,62" stroke="#fff" strokeWidth={0.7} opacity={0.18} fill="none" />
          </g>
        )}
        </g>
      </g>

      {/* Rahmen */}
      {framed && (
        <>
          <circle cx={100} cy={100} r={96.5} fill="none" stroke={`url(#${g('rim')})`} strokeWidth={5} />
          <circle cx={100} cy={100} r={93.6} fill="none" stroke="#182C42" strokeWidth={0.8} opacity={0.7} />
          <circle cx={100} cy={100} r={99} fill="none" stroke="#182C42" strokeWidth={1} opacity={0.6} />
        </>
      )}
    </svg>
  )
})
