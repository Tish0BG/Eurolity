/**
 * Regelversion 4 – modulare Erweiterungen: öffentliche Aufträge, besondere Bauwerke,
 * Spezialisierungen, historische Entscheidungen, dynamischer Markt, regionale Entwicklung,
 * Aufholhilfe, Hauptbuch und wirtschaftliche Handelsbewertung.
 * Keine Funktion dieser Datei greift auf React, DOM oder Zeit zu.
 */
import { balanceFor } from './balance'
import { cityById, routeById, components, network, score } from './missions'
import {
  resources,
  projects,
  eventIndex,
  epoch,
  totalRounds,
  roundEvents,
  shuffle,
  type Cost,
  type GameAction,
  type GameConfig,
  type GameState,
  type ModuleId,
  type PlayerState,
  type Resource,
  type ResourceInventory,
  type V4State,
} from './model'
import { orders, openOrders, type Order } from '../data/orders'
import { specials, specialOffer } from '../data/specials'
import { roles } from '../data/roles'
import { decisionFor } from '../data/decisions'

export const moduleNames: Record<ModuleId, string> = {
  orders: 'Öffentliche Aufträge',
  specials: 'Besondere Bauwerke',
  roles: 'Spezialisierungen',
  decisions: 'Historische Entscheidungen',
  dynMarket: 'Dynamischer Markt',
  regions: 'Regionale Entwicklung',
  catchup: 'Aufholhilfe',
}
/** Optionale Module, die nur im Strategiemodus angeboten werden. */
export const strategyOnly: ModuleId[] = ['dynMarket', 'regions', 'catchup']
export function defaultModules(
  mode: GameConfig['mode']
): Record<ModuleId, boolean> {
  return {
    orders: mode !== 'learn',
    specials: mode !== 'learn',
    roles: mode !== 'learn',
    decisions: mode !== 'learn',
    dynMarket: false,
    regions: false,
    catchup: false,
  }
}
export function resolveModules(c: GameConfig) {
  const m = { ...defaultModules(c.mode), ...(c.modules ?? {}) }
  if (c.mode !== 'strategy') for (const k of strategyOnly) m[k] = false
  return m
}
export const on = (s: GameState, m: ModuleId) => !!s.v4?.modules[m]
export const v4 = (s: GameState) => s.v4!

/* ------------------------------------------------------------------ Aufbau */

export function initV4(s: GameState) {
  const modules = resolveModules(s.config)
  const pool = [1, 2, 3, 4, 5, 6].filter((i) => modules.specials || i !== 6)
  const human = modules.roles ? (s.config.role ?? 0) : -1
  const bots = shuffle(
    s,
    pool.filter((i) => i !== human)
  )
  const state: V4State = {
    modules,
    roles: s.players.map((_, i) =>
      !modules.roles ? -1 : i === 0 ? human : bots[(i - 1) % bots.length]
    ),
    orders: { open: [], deck: [], claimed: [] },
    specials: specials.map(() => null),
    choice: null,
    decided: [],
    market: resources.map(() => 1),
    catchup: s.players.map(() => 0),
    projectStability: 0,
    points: {
      orders: s.players.map(() => 0),
      specials: s.players.map(() => 0),
      decisions: s.players.map(() => 0),
      regions: s.players.map(() => 0),
    },
    ledger: [],
  }
  s.v4 = state
  for (const p of s.players) {
    const start = roles[state.roles[p.id]]?.start
    if (start)
      for (const r of resources)
        p.stock[r] = Math.min(balanceFor(s).cap, p.stock[r] + (start[r] ?? 0))
  }
  if (modules.orders) {
    state.orders.deck = shuffle(
      s,
      orders
        .map((_, i) => i)
        .filter((i) => {
          const o = orders[i]
          return (
            (o.needs !== 'strategy' || s.config.mode === 'strategy') &&
            (o.needs !== 'specials' || modules.specials)
          )
        })
    )
    refillOrders(s)
  }
}

/* ---------------------------------------------------------------- Hauptbuch */

export function record(
  s: GameState,
  p: number,
  k: string,
  x?: number | string
) {
  if (!s.v4) return
  const e: V4State['ledger'][number] = { r: s.round, t: s.history.length, p, k }
  if (x !== undefined) e.x = x
  s.v4.ledger.push(e)
}
const since = (s: GameState, p: number, t: number, k: string) =>
  s.v4!.ledger.filter((e) => e.p === p && e.t >= t && e.k === k)

/* ------------------------------------------------------ Öffentliche Aufträge */

function componentStats(p: PlayerState) {
  const groups = components(p)
  return {
    cities: Math.max(0, ...groups.map((g) => g.cities.size)),
    regions: Math.max(
      0,
      ...groups.map(
        (g) => new Set([...g.cities].map((c) => cityById.get(c)!.region)).size
      )
    ),
  }
}
export function orderValue(
  s: GameState,
  p: PlayerState,
  o: Order,
  t: number
): number {
  const count = (k: string) => since(s, p.id, t, k).length
  switch (o.metric) {
    case 'route':
    case 'sea':
    case 'office':
    case 'center':
    case 'research':
    case 'culture':
    case 'contribute':
    case 'project':
    case 'tech':
    case 'special':
      return count(o.metric)
    case 'build':
      return ['office', 'center', 'research', 'culture'].reduce(
        (n, k) => n + count(k),
        0
      )
    case 'tradePartners':
      return new Set(
        since(s, p.id, t, 'trade').map((e) => String(e.x).split(':')[0])
      ).size
    case 'officeRegions':
      return new Set(
        since(s, p.id, t, 'office').map((e) => cityById.get(String(e.x))!.region)
      ).size
    case 'regions':
      return new Set(p.buildings.map((b) => cityById.get(b.city)!.region)).size
    case 'componentCities':
      return componentStats(p).cities
    case 'componentRegions':
      return componentStats(p).regions
    case 'hub':
      return +p.buildings.some((b) => b.level === 2 && b.extension)
  }
}
export function orderProgress(s: GameState, p: PlayerState, slot: number) {
  const open = s.v4!.orders.open[slot]
  const o = orders[open.id]
  return Math.min(open.target, orderValue(s, p, o, open.since))
}
function refillOrders(s: GameState) {
  const x = s.v4!.orders
  while (x.open.length < openOrders && x.deck.length) {
    const id = x.deck.shift()!,
      o = orders[id]
    const remaining = totalRounds(s) - s.round
    const target =
      o.counts === 'since' && remaining <= 2 && o.target > 1
        ? o.target - 1
        : o.target
    const card = { id, target, since: s.history.length }
    // Eine Karte über bestehenden Besitz darf nicht sofort eingelöst werden.
    if (
      o.counts === 'total' &&
      s.players.some((p) => orderValue(s, p, o, 0) >= target)
    )
      continue
    x.open.push(card)
  }
}
/** Prüft nach jeder Aktion alle offenen Aufträge. Die aktive Delegation hat Vorrang. */
export function checkOrders(s: GameState) {
  if (!on(s, 'orders') || ['draft', 'end'].includes(s.phase)) return
  const x = s.v4!.orders,
    n = s.players.length
  let changed = true
  while (changed) {
    changed = false
    for (const [slot, card] of x.open.entries()) {
      const o = orders[card.id]
      for (let k = 0; k < n; k++) {
        const p = s.players[(s.active + k) % n]
        if (orderValue(s, p, o, card.since) >= card.target) {
          x.claimed.push({ id: card.id, p: p.id, r: s.round })
          s.v4!.points.orders[p.id] += o.points
          record(s, p.id, 'order', card.id)
          s.log.push({
            round: s.round,
            text: p.name + ' erfüllt den Auftrag „' + o.title + '“ · +' + o.points + ' Europapunkte.',
          })
          x.open.splice(slot, 1)
          refillOrders(s)
          changed = true
          break
        }
      }
      if (changed) break
    }
  }
}
/** Bewertung einer möglichen Aktion für offene Aufträge (Bots, Assistent). */
export function orderPull(s: GameState, a: GameAction) {
  if (!on(s, 'orders')) return 0
  const kinds =
    a.type === 'build'
      ? [a.kind, 'build', ...(a.kind === 'office' ? ['officeRegions', 'regions'] : [])]
      : a.type === 'route'
        ? ['route', 'componentCities', 'componentRegions']
        : a.type === 'project'
          ? ['contribute', 'project']
          : a.type === 'tech'
            ? ['tech']
            : a.type === 'special'
              ? ['special']
              : []
  let v = 0
  for (const card of s.v4!.orders.open) {
    const o = orders[card.id]
    if (kinds.includes(o.metric)) v += o.points / card.target
  }
  return v
}

/* ------------------------------------------------------- Besondere Bauwerke */

export function specialsOffered(s: GameState) {
  if (!on(s, 'specials')) return []
  return specials
    .map((x, i) => ({ x, i }))
    .filter(({ x, i }) => x.unlock <= eventIndex(s) && s.v4!.specials[i] === null)
    .slice(0, specialOffer)
    .map(({ i }) => i)
}
export function specialError(s: GameState, p: PlayerState, index: number) {
  const x = specials[index]
  if (!x || !on(s, 'specials')) return 'Dieses Bauwerk ist nicht verfügbar.'
  if (s.v4!.specials[index] !== null) return 'Dieses Bauwerk wurde bereits errichtet.'
  if (!specialsOffered(s).includes(index))
    return x.unlock > eventIndex(s)
      ? 'Dieses Bauwerk wird später freigeschaltet.'
      : 'Erst wenn ein früheres Bauwerk fertig ist, wird dieses angeboten.'
  if (!p.buildings.some((b) => x.cities.includes(b.city)))
    return 'Du brauchst eine eigene Handelsvertretung in ' + x.cities.join(' oder ') + '.'
  return null
}
export function specialIncome(s: GameState, p: PlayerState) {
  if (!s.v4) return []
  return specials
    .map((x, i) => ({ x, i }))
    .filter(({ x, i }) => s.v4!.specials[i] === p.id && x.income)
}

/* ------------------------------------------------------------ Spezialisierung */

export const roleOf = (s: GameState, p: number) =>
  s.v4 && s.v4.roles[p] >= 0 ? roles[s.v4.roles[p]] : undefined
export function roleModifiers(s: GameState, a: GameAction, base: Cost) {
  const list: { name: string; r: Resource; n: number }[] = []
  const role = roleOf(s, s.active),
    d = role?.discount
  if (!role || !d || a.type !== d.action || s.phase !== 'turn') return list
  if (a.type === 'build' && d.kind && a.kind !== d.kind) return list
  if (a.type === 'route' && d.kind === 'sea' && !routeById.get(a.route)?.sea)
    return list
  const first = !s.edition!.used[s.active].includes(a.type)
  if ((a.type === 'project' || a.type === 'route') && !first) return list
  const r = d.r ?? resources.find((k) => base[k])
  if (r && base[r]) list.push({ name: role.short, r, n: -d.n })
  return list
}
export function tradeLimit(s: GameState, p: number) {
  return roleOf(s, p)?.extraOffer ? 2 : 1
}

/* ------------------------------------------------------- Historische Entscheidung */

export function pendingDecision(s: GameState) {
  if (!on(s, 'decisions')) return undefined
  return roundEvents(s)
    .map((e) => decisionFor(e))
    .find((d) => d && !s.v4!.decided.includes(d.event))
}

/* --------------------------------------------------------- Aufholhilfe (Strategie) */

export const catchupGap = 6
export function grantCatchup(s: GameState, previousEpoch: number) {
  if (!on(s, 'catchup')) return
  if (epoch(s) === previousEpoch) return
  const scores = s.players.map((p) => score(s, p))
  const leader = Math.max(...scores)
  s.players.forEach((p, i) => {
    s.v4!.catchup[i] = scores[i] <= leader - catchupGap ? 1 : 0
    if (s.v4!.catchup[i])
      s.log.push({
        round: s.round,
        text: p.name + ' erhält eine Aufholhilfe für das nächste Gebäude.',
      })
  })
}

/* ------------------------------------------------ Regionale Entwicklung (Strategie) */

export const regionPoints = 2
export function checkRegions(s: GameState, p: PlayerState) {
  if (!on(s, 'regions')) return
  for (const g of components(p)) {
    const byRegion = new Map<string, number>()
    for (const b of p.buildings)
      if (g.cities.has(b.city)) {
        const r = cityById.get(b.city)!.region
        byRegion.set(r, (byRegion.get(r) ?? 0) + 1)
      }
    for (const [region, n] of byRegion)
      if (
        n >= 3 &&
        !s.v4!.ledger.some((e) => e.p === p.id && e.k === 'region' && e.x === region)
      ) {
        record(s, p.id, 'region', region)
        s.v4!.points.regions[p.id] += regionPoints
        s.log.push({
          round: s.round,
          text: p.name + ' entwickelt die Region ' + region + ' · +' + regionPoints + ' Europapunkte.',
        })
      }
  }
}

/* ---------------------------------------------------------------- Punkte */

export function extraPoints(s: GameState, p: number) {
  if (!s.v4) return 0
  const x = s.v4.points
  return x.orders[p] + x.specials[p] + x.decisions[p] + x.regions[p]
}
/* ------------------------------------------------- Wirtschaftliche Bewertung */

const plan = (s: GameState, p: PlayerState) => {
  const b = balanceFor(s),
    list: Cost[] = []
  const net = network(p),
    own = new Set(p.buildings.map((x) => x.city))
  const occupied = (c: string) =>
    s.players.filter((x) => x.buildings.some((y) => y.city === c)).length >= 2
  if ([...net].some((c) => !own.has(c) && !occupied(c))) list.push(b.costs.office)
  list.push(b.costs.route)
  if (eventIndex(s) >= 2 && p.buildings.some((x) => x.level === 1))
    list.push(b.costs.center)
  if (p.buildings.some((x) => !x.extension))
    list.push(b.costs.research, b.costs.culture)
  projects.forEach((pr, i) => {
    const c = s.contributions[i]
    if (pr.unlock <= eventIndex(s) && c.length < s.players.length) list.push(pr.cost)
  })
  for (const i of specialsOffered(s))
    if (!specialError(s, p, i)) list.push(specials[i].cost)
  return list
}
/** Was eine Delegation für ihre zwei nächstliegenden Vorhaben braucht (nur öffentliche Daten). */
export function wants(s: GameState, p: PlayerState): ResourceInventory {
  const missing = (c: Cost) =>
    resources.reduce((n, r) => n + Math.max(0, (c[r] ?? 0) - p.stock[r]), 0)
  const near = plan(s, p)
    .map((c) => ({ c, m: missing(c) }))
    .sort((a, b) => a.m - b.m)
    .slice(0, 2)
  const w = { kapital: 1, industrie: 0, wissen: 0, diplomatie: 0 }
  for (const { c } of near)
    for (const r of resources) w[r] = Math.max(w[r], c[r] ?? 0)
  return w
}
const unit = (
  s: GameState,
  want: ResourceInventory,
  r: Resource,
  k: number,
  priority?: Resource
) => {
  const late = totalRounds(s) - s.round <= 0 ? 0.6 : 1
  const v = k <= want[r] ? 1 : k <= want[r] + 2 ? 0.45 : 0.15
  return v * late + (r === priority && k <= want[r] + 1 ? 0.15 : 0)
}
/** Nutzenänderung eines Bestandswechsels für eine Delegation. */
export function stockDelta(
  s: GameState,
  p: PlayerState,
  gain: Cost,
  loss: Cost,
  priority?: Resource
) {
  const want = wants(s, p)
  let v = 0
  for (const r of resources) {
    const x = p.stock[r]
    for (let k = 1; k <= (gain[r] ?? 0); k++) v += unit(s, want, r, x + k, priority)
    for (let k = 0; k < (loss[r] ?? 0); k++) v -= unit(s, want, r, x - k, priority)
  }
  return v
}
export const botPriority: Record<string, Resource> = {
  Clara: 'diplomatie',
  Emil: 'kapital',
  Sofia: 'wissen',
  Alexander: 'industrie',
  Helena: 'industrie',
}
/** Hat dieses Paar in dieser Runde bereits genau umgekehrt gehandelt? */
export function circular(
  s: GameState,
  from: number,
  to: number,
  give: Resource,
  take: Resource
) {
  return !!s.v4?.ledger.some(
    (e) =>
      e.k === 'trade' &&
      e.r === s.round &&
      e.p === from &&
      e.x === to + ':' + take + '>' + give
  )
}
export const acceptThreshold = (s: GameState) =>
  s.config.mode === 'learn' ? -1.5 : 0.05
