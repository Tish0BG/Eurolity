/**
 * Territorien: welche Hexfelder gehören sichtbar zu welcher Delegation.
 * Rein darstellend, ohne Einfluss auf die Regeln.
 *
 * - Siedlungsfeld: Stärke 3; die Landfelder rund um die Siedlung: Stärke 2
 * - Felder, über die eine eigene Straße führt (nur Land): Stärke 1
 * - Die höchste Stärke gewinnt. Gleich starke Ansprüche verschiedener Delegationen → umstritten (-1),
 *   solche Felder erhalten keine Füllung, nur eine neutrale Kontur.
 */
import { capitalById, HEX_DIRS, tileId, tileMap } from '../core/map'
import { colorHex, type GameState } from '../core/model'
import { routeById } from './geo'

export type TerritoryMode = 'normal' | 'eigene' | 'grenzen'
/** Feld → Besitzer (Spieler-Index) oder -1 für umstritten. */
export type Territory = Map<string, number>

const SQ3 = Math.sqrt(3)
function axialAt(x: number, y: number): [number, number] {
  const qf = (SQ3 / 3) * x - y / 3,
    rf = (2 / 3) * y
  let q = Math.round(qf),
    r = Math.round(rf)
  const s = Math.round(-qf - rf)
  const dq = Math.abs(q - qf),
    dr = Math.abs(r - rf),
    ds = Math.abs(s + qf + rf)
  if (dq > dr && dq > ds) q = -r - s
  else if (dr > ds) r = -q - s
  return [q, r]
}

/** Felder entlang einer Route (dicht abgetastet). Wasserfelder (Fähren) zählen nicht. */
const routeTiles = new Map<string, string[]>()
function tilesOfRoute(id: string): string[] {
  const hit = routeTiles.get(id)
  if (hit) return hit
  const r = routeById.get(id)
  const out = new Set<string>()
  if (r) {
    const pts = r.points
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i],
        [x1, y1] = pts[i + 1]
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25))
      for (let k = 0; k <= n; k++) {
        const [q, rr] = axialAt(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n)
        const t = tileMap.get(tileId(q, rr))
        if (t && t.terrain !== 'sea') out.add(t.id)
      }
    }
  }
  const list = [...out]
  routeTiles.set(id, list)
  return list
}

export function computeTerritory(s: Pick<GameState, 'settlements' | 'roads'>): Territory {
  const best = new Map<string, { p: number; w: number }>()
  const claim = (id: string, p: number, w: number) => {
    const cur = best.get(id)
    if (!cur || w > cur.w) best.set(id, { p, w })
    else if (w === cur.w && cur.p !== p) best.set(id, { p: -1, w })
  }
  for (const [city, x] of Object.entries(s.settlements)) {
    const c = capitalById.get(city)
    if (!c) continue
    claim(tileId(c.q, c.r), x.owner, 3)
    for (const [dq, dr] of HEX_DIRS) {
      const t = tileMap.get(tileId(c.q + dq, c.r + dr))
      if (t && t.terrain !== 'sea') claim(t.id, x.owner, 2)
    }
  }
  for (const [link, p] of Object.entries(s.roads)) for (const id of tilesOfRoute(link)) claim(id, p, 1)
  const out: Territory = new Map()
  for (const [id, v] of best) out.set(id, v.p)
  return out
}

/** Darstellungsstufe je Feld: 2 = deutlich, 1 = zurückhaltend, -1 = umstritten. */
export function territoryLevel(owner: number, me: number, mode: TerritoryMode): number {
  if (owner < 0) return -1
  if (mode === 'eigene') return owner === me ? 2 : 1
  return 2
}

/** Farbe je Feld für Shader und 2D-Karte. */
export function territoryCells(s: GameState, me: number, mode: TerritoryMode) {
  const t = computeTerritory(s)
  const cells: { id: string; q: number; r: number; color: string; level: number }[] = []
  for (const [id, owner] of t) {
    const tile = tileMap.get(id)!
    cells.push({ id, q: tile.q, r: tile.r, color: owner >= 0 ? colorHex[s.players[owner].color] : '#f4efe2', level: territoryLevel(owner, me, mode) })
  }
  return cells
}
