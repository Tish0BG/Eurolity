import {
  tableCities as cities,
  tableRoutes as routes,
} from '../data/tableAtlas'
import { balanceFor } from './balance'
import {
  editionBalance,
  balance,
  totalStock,
  type GameState,
  type PlayerState,
} from './model'
export const cityById = new Map(cities.map((c) => [c.id, c]))
export const routeById = new Map(routes.map((r) => [r.id, r]))
export function network(p: PlayerState) {
  const set = new Set(p.buildings.map((b) => b.city))
  for (const id of p.routes) {
    const r = routeById.get(id)!
    set.add(r.a)
    set.add(r.b)
  }
  return set
}
export function components(p: PlayerState) {
  const groups: { cities: Set<string>; edges: number }[] = []
  for (const id of p.routes) {
    const r = routeById.get(id)!
    const matches = groups.filter((g) => g.cities.has(r.a) || g.cities.has(r.b))
    const group = matches[0] ?? { cities: new Set<string>(), edges: 0 }
    if (!matches.length) groups.push(group)
    group.cities.add(r.a)
    group.cities.add(r.b)
    group.edges++
    if (matches.length === 2) {
      matches[1].cities.forEach((s) => group.cities.add(s))
      group.edges += matches[1].edges
      groups.splice(groups.indexOf(matches[1]), 1)
    }
  }
  return groups
}
const longest = (p: PlayerState) =>
  Math.max(0, ...components(p).map((g) => g.edges))
const centers = (p: PlayerState) =>
  p.buildings.filter((b) => b.level === 2).length
const research = (p: PlayerState) =>
  p.buildings.filter((b) => b.extension === 'research').length
const geography = (p: PlayerState, a: string, b: string) =>
  components(p).some((g) => {
    const regions = [...g.cities].map((c) => cityById.get(c)!.region)
    return regions.some((x) => x === a) && regions.some((x) => x === b)
  })
const finished = (s: GameState, p: PlayerState) =>
  s.contributions.filter(
    (c) => c.length === s.players.length && c.includes(p.id)
  )
export const markers = (s: GameState, p: PlayerState) =>
  finished(s, p).reduce((n, c) => n + c.filter((i) => i === p.id).length, 0)
type Mission = {
  title: string
  text: string
  points: number
  /** Fortschritt [erreicht, benötigt]. Erfüllt, sobald erreicht >= benötigt. */
  progress: (s: GameState, p: PlayerState) => [number, number]
  long?: boolean
  test: (s: GameState, p: PlayerState) => boolean
}
const mission = (m: Omit<Mission, 'test'>): Mission => ({
  ...m,
  test: (s, p) => {
    const [n, max] = m.progress(s, p)
    return n >= max
  },
})
const cultureN = (p: PlayerState) =>
  p.buildings.filter((b) => b.extension === 'culture').length
const regionsOf = (p: PlayerState, filter = (_: PlayerState['buildings'][number]) => true) =>
  new Set(
    p.buildings.filter(filter).map((b) => cityById.get(b.city)!.region)
  ).size
export const missions: Mission[] = [
  mission({
    title: 'Brückenbauer',
    text: 'Besitze vier zusammenhängende Routen.',
    points: 4,
    progress: (_, p) => [longest(p), 4],
  }),
  mission({
    title: 'Wissenschaftliches Europa',
    text: 'Errichte drei Forschungszentren.',
    points: 5,
    progress: (_, p) => [research(p), 3],
    long: true,
  }),
  mission({
    title: 'Kulturelle Vielfalt',
    text: 'Errichte Kulturzentren in zwei Regionen.',
    points: 4,
    progress: (_, p) => [regionsOf(p, (b) => b.extension === 'culture'), 2],
  }),
  mission({
    title: 'Europäischer Vermittler',
    text: 'Beteilige dich an drei vollendeten Projekten.',
    points: 4,
    progress: (s, p) => [finished(s, p).length, 3],
    long: true,
  }),
  mission({
    title: 'Von West nach Ost',
    text: 'Verbinde West- und Osteuropa über eigene Routen.',
    points: 5,
    progress: (_, p) => [+geography(p, 'West', 'Ost'), 1],
    long: true,
  }),
  mission({
    title: 'Ein starkes Handelsnetz',
    text: 'Besitze drei Handelszentren.',
    points: 4,
    progress: (_, p) => [centers(p), 3],
  }),
  mission({
    title: 'Der Norden und der Süden',
    text: 'Verbinde Nord- und Südeuropa über eigene Routen.',
    points: 5,
    progress: (_, p) => [+geography(p, 'Nord', 'Süd'), 1],
    long: true,
  }),
  mission({
    title: 'Hafenstädte',
    text: 'Baue zwei Seewege.',
    points: 3,
    progress: (_, p) => [
      p.routes.filter((id) => routeById.get(id)!.sea).length,
      2,
    ],
  }),
  mission({
    title: 'Regionale Partnerschaft',
    text: 'Unterhalte Niederlassungen in drei Regionen.',
    points: 3,
    progress: (_, p) => [regionsOf(p), 3],
  }),
  mission({
    title: 'Wissensspeicher',
    text: 'Sammle acht Wissen und besitze ein Forschungszentrum.',
    points: 3,
    progress: (_, p) => [+(p.stock.wissen >= 8) + +(research(p) > 0), 2],
  }),
  mission({
    title: 'Städtebund',
    text: 'Sei in vier Städten vertreten.',
    points: 3,
    progress: (_, p) => [p.buildings.length, 4],
  }),
  mission({
    title: 'Zwei Säulen',
    text: 'Besitze ein Forschungs- und ein Kulturzentrum.',
    points: 3,
    progress: (_, p) => [+(research(p) > 0) + +(cultureN(p) > 0), 2],
  }),
  mission({
    title: 'Grenzgänger',
    text: 'Baue eine markierte Ost-West-Route.',
    points: 3,
    progress: (_, p) => [+p.routes.some((id) => routeById.get(id)!.border), 1],
  }),
  mission({
    title: 'Grundkapital',
    text: 'Sammle zwölf Kapital und baue ein Handelszentrum.',
    points: 3,
    progress: (_, p) => [+(p.stock.kapital >= 12) + +(centers(p) > 0), 2],
  }),
  mission({
    title: 'Gemeinsam stärker',
    text: 'Beteilige dich an zwei vollendeten Projekten.',
    points: 3,
    progress: (s, p) => [finished(s, p).length, 2],
  }),
  mission({
    title: 'Industrieachse',
    text: 'Besitze zwei Routen und sechs Industrie.',
    points: 3,
    progress: (_, p) => [
      +(p.routes.length >= 2) + +(p.stock.industrie >= 6),
      2,
    ],
  }),
  mission({
    title: 'Wissensbrücke',
    text: 'Besitze ein Forschungszentrum und zwei Routen.',
    points: 3,
    progress: (_, p) => [+(research(p) > 0) + +(p.routes.length >= 2), 2],
  }),
  mission({
    title: 'Kulturelles Forum',
    text: 'Sammle sechs Diplomatie und besitze ein Kulturzentrum.',
    points: 3,
    progress: (_, p) => [+(p.stock.diplomatie >= 6) + +(cultureN(p) > 0), 2],
  }),
]
/**
 * Regelversion 4 ersetzt Ziele, die zum Horten im Lager verleiten oder mit der
 * Lagergrenze von acht kaum erreichbar sind.
 */
const missionsV4: Record<number, Mission> = {
  9: mission({
    title: 'Wissensnetz',
    text: 'Besitze zwei Forschungszentren.',
    points: 3,
    progress: (_, p) => [research(p), 2],
  }),
  13: mission({
    title: 'Finanzplatz',
    text: 'Besitze Handelszentren in zwei Regionen.',
    points: 3,
    progress: (_, p) => [regionsOf(p, (b) => b.level === 2), 2],
  }),
  15: mission({
    title: 'Industrieachse',
    text: 'Besitze drei Routen und eine Vertretung in einer Industriestadt.',
    points: 3,
    progress: (_, p) => [
      Math.min(3, p.routes.length) / 3 +
        +p.buildings.some((b) => cityById.get(b.city)!.resource === 'industrie'),
      2,
    ],
  }),
  17: mission({
    title: 'Kulturelles Forum',
    text: 'Besitze ein Kulturzentrum und beteilige dich an einem vollendeten Projekt.',
    points: 3,
    progress: (s, p) => [
      +(cultureN(p) > 0) + +(finished(s, p).length > 0),
      2,
    ],
  }),
}
export const missionFor = (s: { version: number }, i: number) =>
  (s.version >= 4 && missionsV4[i]) || missions[i]
export function breakdown(s: GameState, p: PlayerState) {
  return {
    Gebäude: p.buildings.reduce(
      (n, b) =>
        n +
        (!b.starting ? balance.points.office : 0) +
        (b.level - 1) *
          (s.version >= 3
            ? balanceFor(s).points.center
            : s.edition
              ? editionBalance.centerPoints
              : balance.points.center) +
        (b.extension ? balance.points[b.extension] : 0),
      0
    ),
    ...(s.config.mode === 'strategy' && s.edition
      ? {
          Technologien: s.edition.tech[p.id].length * editionBalance.techPoints,
        }
      : {}),
    Routen: p.routes.length * balance.points.route,
    Projekte: markers(s, p) * balance.points.marker,
    Missionen: p.done.reduce((n, i) => n + missionFor(s, i).points, 0),
    ...(s.v4
      ? {
          ...(s.v4.modules.orders ? { Aufträge: s.v4.points.orders[p.id] } : {}),
          ...(s.v4.modules.specials
            ? { Bauwerke: s.v4.points.specials[p.id] }
            : {}),
          ...(s.v4.modules.decisions
            ? { Entscheidungen: s.v4.points.decisions[p.id] }
            : {}),
          ...(s.v4.modules.regions ? { Regionen: s.v4.points.regions[p.id] } : {}),
        }
      : {}),
  }
}
export function score(s: GameState, p: PlayerState) {
  return Object.values(breakdown(s, p)).reduce((a, b) => a + b, 0)
}
export function results(s: GameState) {
  const awards = s.players.map(() => [0, 0, 0])
  if (s.stability > 0) {
    ;[
      s.players.map(longest),
      s.players.map(research),
      s.players.map((p) => markers(s, p)),
    ].forEach((v, k) => {
      const max = Math.max(...v)
      if (max < 2) return
      const prize =
        v.filter((x) => x === max).length > 1
          ? balance.points.tiedPrize
          : balance.points.prize
      v.forEach((n, i) => {
        if (n === max) awards[i][k] = prize
      })
    })
  }
  const rows = s.players.map((p, i) => ({
    p,
    awards: awards[i],
    points: score(s, p) + awards[i].reduce((a, b) => a + b, 0),
    parts: breakdown(s, p),
  }))
  const keys = (r: (typeof rows)[number]) => [
    r.points,
    r.p.done.length,
    markers(s, r.p),
    totalStock(r.p),
  ]
  rows.sort((a, b) => {
    const x = keys(a),
      y = keys(b)
    return x.map((n, i) => y[i] - n).find((n) => n !== 0) ?? 0
  })
  const winners =
    s.stability === 0
      ? []
      : rows
          .filter((r) => keys(r).every((n, i) => n === keys(rows[0])[i]))
          .map((r) => r.p.id)
  return { rows, winners }
}
export function missionProgress(
  s: GameState,
  p: PlayerState,
  i: number
): [number, number] {
  const [n, max] = missionFor(s, i).progress(s, p)
  return [p.done.includes(i) ? max : Math.min(Math.floor(n), max), max]
}
