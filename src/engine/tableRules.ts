import {
  resources,
  epoch,
  type GameAction,
  type GameState,
  type Resource,
  type Cost,
  type PlayerState,
  type BuildingKind,
} from './model'
import { balanceFor } from './balance'
import { tradeLimit } from './v4'

export const sectors = [
  {
    name: 'Kapitalschub',
    text: 'Du erhältst 1 Kapital aus der Bank.',
    resource: 'kapital',
  },
  {
    name: 'Industrieimpuls',
    text: 'Deine erste Verbindung kostet 1 Industrie weniger.',
  },
  {
    name: 'Wissensförderung',
    text: 'Du erhältst 1 Wissen aus der Bank.',
    resource: 'wissen',
  },
  {
    name: 'Diplomatische Öffnung',
    text: 'Du erhältst 1 Diplomatie aus der Bank.',
    resource: 'diplomatie',
  },
  {
    name: 'Handelsfenster',
    text: 'Dein Marktkurs verbessert sich in diesem Zug um eine Einheit.',
  },
  {
    name: 'Europa-Initiative',
    text: 'Dein erster Projektbeitrag kostet eine Ressource weniger.',
  },
  {
    name: 'Versorgungsengpass',
    text: 'Dein erster Gebäudebau kostet 1 Industrie zusätzlich.',
  },
  {
    name: 'Bürokratische Verzögerung',
    text: 'Der Markttausch kostet in diesem Zug eine Einheit mehr. Direkter Handel bleibt frei.',
  },
] as const
export const projectCities = [
  'Luxemburg',
  'Amsterdam',
  'Paris',
  'Berlin',
  'Sofia',
  'Kopenhagen',
]
export const projectModels = [
  'Industrieanlage',
  'Handelshafen',
  'Hochschulcampus',
  'Europabahnhof',
  'Regionalbrücke',
  'Windpark',
]
/** Figurenvorrat der dritten Ausgabe. Neue Partien lesen die Werte aus balance.ts. */
export const figureLimits = {
  office: 7,
  center: 4,
  research: 3,
  culture: 3,
  route: 10,
}
/** Text eines Kompassfeldes unter der Regelversion der Partie. */
export function sectorText(s: GameState, id: number) {
  if (id === 7 && balanceFor(s).compass.bureaucracy === 'onebuild')
    return 'Du darfst in diesem Zug höchstens ein Gebäude errichten oder ausbauen. Handel, Verbindungen und Projekte bleiben möglich.'
  return sectors[id].text
}
/** Gewichte der acht Felder für die nächste Drehung der aktiven Delegation. */
export function sectorWeights(s: GameState) {
  const c = balanceFor(s).compass
  const weights = [...c.weights]
  weights[c.epochFavourite[epoch(s)]] += c.epochBonus
  if (s.table!.last[s.active] >= 6) {
    weights[6] = 0
    weights[7] = 0
  }
  return weights
}
export function supply(
  s: GameState,
  p: PlayerState,
  kind: BuildingKind | 'route'
) {
  const n =
    kind === 'route'
      ? p.routes.length
      : p.buildings.filter((b) =>
          kind === 'office'
            ? b.level === 1
            : kind === 'center'
              ? b.level === 2
              : b.extension === kind
        ).length
  return balanceFor(s).figures[kind] - n
}
/** Ist noch eine Handelsmöglichkeit offen? Der Markttausch ersetzt immer die gesamte Handelsmöglichkeit. */
export function tradeOpen(s: GameState, kind: 'offer' | 'market' = 'offer') {
  if (!s.table) return false
  const used = s.edition!.used[s.active]
  const trades = used.filter((k) => k === 'offer' || k === 'market').length
  if (used.includes('market')) return false
  return kind === 'market'
    ? trades === 0
    : trades < (s.v4 ? tradeLimit(s, s.active) : 1)
}
export function rollSector(s: GameState, r: number) {
  // Die laufende Epoche begünstigt ein konstruktives Feld etwas stärker.
  const weights = sectorWeights(s)
  let x = r * weights.reduce((a, b) => a + b, 0)
  return weights.findIndex((w) => (x -= w) < 0)
}
export function compassPrice(s: GameState, a: GameAction, base: Cost) {
  const list: { name: string; r: Resource; n: number }[] = []
  const id = s.table?.sector
  if (
    id == null ||
    s.phase !== 'turn' ||
    s.edition!.used[s.active].includes(a.type)
  )
    return list
  const r =
    id === 1 && a.type === 'route'
      ? 'industrie'
      : id === 5 && a.type === 'project'
        ? resources.find((k) => base[k])
        : id === 6 && a.type === 'build'
          ? 'industrie'
          : undefined
  if (r) list.push({ name: sectors[id].name, r, n: id === 6 ? 1 : -1 })
  return list
}
