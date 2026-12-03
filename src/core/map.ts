import raw from '../data/hexmap.json'

/** Geländetypen der Hexkarte (Kürzel aus hexmap.json). */
export type Terrain = 'sea' | 'plain' | 'forest' | 'hill' | 'mountain' | 'coast'
const terrainCode: Record<string, Terrain> = {
  s: 'sea',
  p: 'plain',
  f: 'forest',
  h: 'hill',
  m: 'mountain',
  c: 'coast',
}
export const terrainName: Record<Terrain, string> = {
  sea: 'Meer',
  plain: 'Ebene',
  forest: 'Wald',
  hill: 'Hügelland',
  mountain: 'Gebirge',
  coast: 'Küste',
}

export interface Tile {
  id: string
  q: number
  r: number
  terrain: Terrain
  rivers: string[]
}
export interface Capital {
  id: string
  name: string
  country: string
  lon: number
  lat: number
  q: number
  r: number
  terrain: Terrain
  mountainBonus: boolean
}
export interface Link {
  id: string
  a: string
  b: string
  kind: 'normal' | 'hard'
  ferry: boolean
  /** Felder vom Start- bis zum Zielfeld (axial). */
  path: [number, number][]
}
export interface River {
  name: string
  points: [number, number][]
}

export const tileId = (q: number, r: number) => q + ',' + r
export const mapRadius: number = raw.radius
export const tiles: Tile[] = raw.tiles.map((t) => {
  const [q, r, code, ...rivers] = t as [number, number, string, ...string[]]
  return { id: tileId(q, r), q, r, terrain: terrainCode[code], rivers }
})
export const tileMap = new Map(tiles.map((t) => [t.id, t]))
export const capitals: Capital[] = raw.capitals.map((c) => ({
  ...c,
  terrain: c.terrain as Terrain,
}))
export const capitalById = new Map(capitals.map((c) => [c.id, c]))
export const links: Link[] = raw.links.map((x) => ({
  ...x,
  kind: x.kind as Link['kind'],
  path: x.path as [number, number][],
}))
export const linkById = new Map(links.map((x) => [x.id, x]))
export const rivers: River[] = raw.rivers as River[]

/** Alle Verbindungen einer Hauptstadt. */
export const linksOf = (city: string) => links.filter((x) => x.a === city || x.b === city)
export const otherEnd = (link: Link, city: string) => (link.a === city ? link.b : link.a)

/** Mittelpunkt eines Feldes in Feldgrößen (x nach Osten, y nach Süden). */
export function hexCenter(q: number, r: number): [number, number] {
  return [Math.sqrt(3) * (q + r / 2), 1.5 * r]
}

export const HEX_DIRS: [number, number][] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
]
export const hexDistance = (aq: number, ar: number, bq: number, br: number) =>
  (Math.abs(aq - bq) + Math.abs(aq + ar - bq - br) + Math.abs(ar - br)) / 2
