/**
 * Geodaten für die Darstellung: Höhen, Küsten, Stadtzonen, Straßenrouten.
 * Alles stammt aus `hexmap.json` (erzeugt von scripts/geo/build_hexmap.py, siehe MAP_SOURCES.md).
 * Die Spielregeln brauchen diese Daten nicht.
 *
 * Koordinaten: Karte (x nach Osten, y nach Süden) = Welt (x, z). Höhen in Metern werden für das
 * Diorama überhöht (`elev`).
 */
import raw from '../data/hexmap.json'
import { hexCenter, tiles, tileMap, tileId, type Terrain } from '../core/map'

type Ring = [number, number][]
interface Zone {
  center: [number, number, number]
  radius: number
  edge: number
  factory: [number, number, number]
  institute: [number, number, number]
  landmarks: { id: string; pos: [number, number, number] }[]
  connections: { link: string; angle: number; pos: [number, number, number] }[]
}
export interface Segment {
  type: 'road' | 'bridge' | 'tunnel' | 'ferry'
  from: number
  to: number
  river?: string
}
export interface Route {
  id: string
  points: [number, number, number][]
  segments: Segment[]
  style: 'land' | 'autobahn' | 'wald' | 'gebirge' | 'kueste'
}

const data = raw as unknown as {
  h: number[]
  hc: number[][]
  coast: Record<string, Ring[][]>
  cityZones: Record<string, Zone>
  links: { id: string; route: [number, number, number][]; segments: Segment[]; style: Route['style']; corridor: [number, number][] }[]
  corridorWidth: number
  ridges: { name: string; points: [number, number][] }[]
}

const SQ3 = Math.sqrt(3)
/** Überhöhung: 1.000 m ≙ 0,42 Feldgrößen; Land beginnt knapp über dem Wasser. */
export const LAND_BASE = 0.05
export const elev = (m: number) => LAND_BASE + m * 0.00042

const index = new Map(tiles.map((t, i) => [t.id, i]))
export const cityZones = data.cityZones
export const corridorWidth = data.corridorWidth
export const routes: Route[] = data.links.map((l) => ({ id: l.id, points: l.route, segments: l.segments, style: l.style }))
export const routeById = new Map(routes.map((r) => [r.id, r]))

/** Feld, in dem ein Kartenpunkt liegt (spitze Sechsecke, Mittelpunkt–Ecke = 1). */
export function tileAt(x: number, y: number) {
  const qf = (SQ3 / 3) * x - y / 3
  const rf = (2 / 3) * y
  let rx = Math.round(qf),
    rz = Math.round(rf)
  const ry = Math.round(-qf - rf)
  const dx = Math.abs(rx - qf),
    dy = Math.abs(ry + qf + rf),
    dz = Math.abs(rz - rf)
  if (dx > dy && dx > dz) rx = -ry - rz
  else if (!(dy > dz)) rz = -rx - ry
  return { q: rx, r: rz }
}

/** Geländehöhe in Metern (Interpolation zwischen Feldmitte und Ecken, stetig über Feldgrenzen). */
export function metersAt(x: number, y: number) {
  const { q, r } = tileAt(x, y)
  const i = index.get(tileId(q, r))
  if (i === undefined) return 0
  const [cx, cy] = hexCenter(q, r)
  const dx = x - cx,
    dy = y - cy
  let a = (Math.atan2(dy, dx) * 180) / Math.PI - 30
  a = ((a % 360) + 360) % 360
  const k = Math.min(5, Math.floor(a / 60))
  const a0 = ((30 + k * 60) * Math.PI) / 180,
    a1 = ((90 + k * 60) * Math.PI) / 180
  // baryzentrisch im Dreieck (Mitte, Ecke k, Ecke k+1)
  const x1 = Math.cos(a0),
    y1 = Math.sin(a0),
    x2 = Math.cos(a1),
    y2 = Math.sin(a1)
  const det = x1 * y2 - x2 * y1
  const u = (dx * y2 - x2 * dy) / det
  const v = (x1 * dy - dx * y1) / det
  const w = Math.max(0, 1 - u - v)
  const hc = data.hc[i]
  return data.h[i] * w + hc[k] * Math.max(0, u) + hc[(k + 1) % 6] * Math.max(0, v)
}

export function terrainAt(x: number, y: number): Terrain | null {
  const { q, r } = tileAt(x, y)
  return tileMap.get(tileId(q, r))?.terrain ?? null
}

function inRing(x: number, y: number, ring: Ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
/** Liegt der Punkt auf Land? Küstenfelder nutzen die feine Küstenlinie. */
export function landAt(x: number, y: number) {
  const { q, r } = tileAt(x, y)
  const t = tileMap.get(tileId(q, r))
  if (!t) return false
  const polys = data.coast[t.id]
  if (!polys) return t.terrain !== 'sea'
  for (const poly of polys) if (inRing(x, y, poly[0]) && !poly.slice(1).some((hole) => inRing(x, y, hole))) return true
  return false
}

/** Abstand eines Punktes zu einer Polylinie (für Korridore und Flüsse). */
export function distToPolyline(x: number, y: number, pts: ArrayLike<number>[] | [number, number][]) {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0],
      ay = pts[i - 1][1],
      bx = pts[i][0],
      by = pts[i][1]
    const vx = bx - ax,
      vy = by - ay
    const l = vx * vx + vy * vy
    const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l)) : 0
    const d = Math.hypot(x - ax - vx * t, y - ay - vy * t)
    if (d < best) best = d
  }
  return best
}

/** Räumliches Raster für schnelle Abstandsabfragen zu vielen Linien. */
export class LineGrid {
  private cells = new Map<string, [number, number, number, number][]>()
  constructor(
    lines: [number, number][][],
    private cell = 1
  ) {
    for (const pts of lines)
      for (let i = 1; i < pts.length; i++) {
        const seg: [number, number, number, number] = [pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]]
        const x0 = Math.floor(Math.min(seg[0], seg[2]) / cell),
          x1 = Math.floor(Math.max(seg[0], seg[2]) / cell)
        const y0 = Math.floor(Math.min(seg[1], seg[3]) / cell),
          y1 = Math.floor(Math.max(seg[1], seg[3]) / cell)
        for (let gx = x0; gx <= x1; gx++)
          for (let gy = y0; gy <= y1; gy++) {
            const k = gx + ',' + gy
            if (!this.cells.has(k)) this.cells.set(k, [])
            this.cells.get(k)!.push(seg)
          }
      }
  }
  /** Abstand zur nächsten Linie, höchstens bis `max` genau (sonst Infinity). */
  dist(x: number, y: number, max = this.cell) {
    let best = Infinity
    const r = Math.ceil(max / this.cell)
    const gx = Math.floor(x / this.cell),
      gy = Math.floor(y / this.cell)
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const list = this.cells.get(gx + i + ',' + (gy + j))
        if (!list) continue
        for (const [ax, ay, bx, by] of list) {
          const vx = bx - ax,
            vy = by - ay
          const l = vx * vx + vy * vy
          const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l)) : 0
          const d = Math.hypot(x - ax - vx * t, y - ay - vy * t)
          if (d < best) best = d
        }
      }
    return best
  }
}

export const ridges = data.ridges
