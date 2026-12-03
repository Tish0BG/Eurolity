import { cityById, components } from './missions'
import {
  balance,
  classic,
  editionBalance,
  resources,
  roundEvents,
  emptyStock,
  totalRounds,
  type GameState,
  type GameAction,
  type PlayerState,
  type Cost,
  type Resource,
} from './model'
import { dynamics, technologiesFor } from '../data/strategy'
import { balanceFor } from './balance'
import { specialIncome } from './v4'
export const programs = [
  {
    name: 'Europäisches Schienennetz',
    round: 4,
    kind: 'route',
    resource: 'industrie',
    text: 'Alle Verbindungen kosten in der nächsten Runde 1 Industrie weniger.',
  },
  {
    name: 'Gemeinsames Forschungsprogramm',
    round: 8,
    kind: 'income',
    resource: 'wissen',
    text: 'Alle Delegationen erhalten in der nächsten Einnahmenphase 1 Wissen zusätzlich.',
  },
] as const
export function assembly(s: GameState) {
  return s.config.mode === 'strategy' && s.stability > 2
    ? programs.find((x) => x.round === s.round)
    : undefined
}
export const cityPowers: Record<string, string> = {
  Wien: 'Ein Forschungszentrum in Wien kostet 1 Wissen weniger.',
  Brüssel:
    'Mit einer Niederlassung in Brüssel kostet dein erster Projektbeitrag pro Runde 1 Kapital weniger, falls Kapital verlangt wird.',
  Frankfurt: 'Ein Handelszentrum in Frankfurt produziert zusätzlich 1 Kapital.',
}
export function strategyModifiers(s: GameState, a: GameAction) {
  const list: { name: string; r: Resource; n: number }[] = []
  const x = s.edition,
    p = s.players[s.active]
  if (!x || s.config.mode !== 'strategy') return list
  const first = !x.used[p.id].includes(a.type)
  for (const i of x.tech[p.id]) {
    const t = technologiesFor(s)[i]
    if (first && t.kind === a.type)
      list.push({ name: t.name, r: t.resource, n: t.amount })
  }
  const d = x.dynamic === null ? null : dynamics[x.dynamic]
  if (first && d && d.kind === a.type)
    list.push({ name: d.name, r: d.resource, n: d.amount })
  if (a.type === 'build' && a.city === 'Wien' && a.kind === 'research')
    list.push({ name: 'Stadtfähigkeit Wien', r: 'wissen', n: -1 })
  if (
    a.type === 'project' &&
    first &&
    p.buildings.some((b) => b.city === 'Brüssel')
  )
    list.push({ name: 'Stadtfähigkeit Brüssel', r: 'kapital', n: -1 })
  if (a.type === 'route' && x.program === 0 && x.programRound === s.round)
    list.push({ name: programs[0].name, r: 'industrie', n: -1 })
  return list
}
export type IncomeRow = { label: string; values: Cost; city?: string }
export function incomeRows(
  s: GameState,
  p: PlayerState,
  regular = false
): IncomeRow[] {
  const rows: IncomeRow[] = [
    {
      label: 'Grundproduktion',
      values: s.table ? { ...balanceFor(s).baseIncome } : { ...balance.base },
    },
  ]
  const add = (label: string, values: Cost, city?: string) => {
    rows.push(city ? { label, values, city } : { label, values })
  }
  const tb = s.table ? balanceFor(s) : null
  if (
    tb &&
    components(p).some(
      (g) =>
        p.buildings.filter((b) => g.cities.has(b.city)).length >=
        tb.network.buildings
    )
  )
    add('Drei verbundene Standorte', { ...tb.network.income })
  const high = tb?.stability.high ?? 8,
    low = tb?.stability.low ?? 4
  if (s.stability >= high || s.stability <= low)
    add('Europäische Stabilität', { kapital: s.stability >= high ? 1 : -1 })
  if (totalRounds(s) === 6)
    add(
      classic(s) ? 'Klassische Grundversorgung' : 'Schnellspiel-Ertrag',
      classic(s) ? editionBalance.classicBonus : balance.quickBonus
    )
  for (const b of p.buildings) {
    const r = cityById.get(b.city)!.resource
    add(
      (b.level === 2 ? 'Handelszentrum' : 'Handelsvertretung') +
        ' in ' +
        b.city,
      { [r]: b.level },
      b.city
    )
    if (b.extension === 'research') {
      add('Forschungszentrum in ' + b.city, { wissen: 1 }, b.city)
      if (!regular && roundEvents(s).includes(5))
        add('Erasmus in ' + b.city, { wissen: 1 }, b.city)
    }
    if (b.extension === 'culture')
      add('Kulturzentrum in ' + b.city, { diplomatie: 1 }, b.city)
    if (s.config.mode === 'strategy' && b.city === 'Frankfurt' && b.level === 2)
      add('Stadtfähigkeit Frankfurt', { kapital: 1 }, b.city)
  }
  for (const { x } of specialIncome(s, p)) add(x.name, { ...x.income! }, x.site)
  const x = s.edition
  if (x) {
    for (const i of x.tech[p.id]) {
      const t = technologiesFor(s)[i]
      if (t.kind === 'income') add(t.name, { [t.resource]: t.amount })
    }
    if (!regular) {
      const d = x.dynamic === null ? null : dynamics[x.dynamic]
      if (d?.kind === 'income') add(d.name, { [d.resource]: d.amount })
      if (x.program === 1 && x.programRound === s.round)
        add(programs[1].name, { wissen: 1 })
    }
  }
  return rows
}
export function sumIncome(rows: IncomeRow[]) {
  const result = emptyStock()
  for (const line of rows)
    for (const r of resources) result[r] += line.values[r] ?? 0
  for (const r of resources) result[r] = Math.max(0, result[r])
  return result
}
