/**
 * Computergegner von EUROLITY. Sie nutzen dieselben Regeln wie Menschen
 * und bekommen keine versteckten Ressourcen. Persönlichkeiten verändern nur Gewichte.
 * Die Bots verändern den Spielzustand nicht und ziehen keinen Zufall aus dem Spielstand.
 */
import { BALANCE, RES, stock, type Res, type Stock } from './balance'
import { capitalById, capitals, links, linksOf, otherEnd } from './map'
import { landmarks, landmarksIn } from '../data/landmarks'
import { profileOf } from '../data/cityProfiles'
import type { GameAction, GameState, Personality } from './model'
import {
  actorOf,
  canPay,
  incomeOf,
  landmarkCost,
  landmarkMinLevel,
  landmarkPoints,
  landmarkUnlocked,
  marketRate,
  missing,
  network,
  roadCost,
  repairPayment,
  robTargets,
  sabotageTargets,
  settlementsOf,
  total,
  tradeFee,
  upgradeCost,
  validateAction,
} from './rules'

interface Style {
  build: number
  invest: number
  knowledge: number
  trade: number
  aggression: number
}
const styles: Record<Personality, Style> = {
  // Alle Persönlichkeiten investieren gleich stark; sie unterscheiden sich im Weg dorthin.
  Alexander: { build: 1.05, invest: 1.1, knowledge: 1, trade: 1, aggression: 1 },
  Clara: { build: 0.95, invest: 1.1, knowledge: 1, trade: 1.05, aggression: 0.85 },
  Emil: { build: 1.1, invest: 1.1, knowledge: 0.95, trade: 0.95, aggression: 1.05 },
  Sofia: { build: 1, invest: 1.1, knowledge: 1.15, trade: 1, aggression: 0.9 },
  Helena: { build: 1, invest: 1.1, knowledge: 1, trade: 1.1, aggression: 1.1 },
}
/** Wie viele Ressourcen entsprechen einem Europapunkt? */
const KAPPA = 4.2
/** Diplomatie ist knapp (nur richtige Antworten) und bezahlt Handel und Bank. */
const resWeight: Stock = { K: 1, I: 1, W: 1.1, D: 1.6 }
const units = (x: Stock) => RES.reduce((a, r) => a + x[r] * resWeight[r], 0)

function hash(...n: number[]) {
  let h = 2166136261
  for (const v of n) h = Math.imul(h ^ (v | 0), 16777619)
  return (h >>> 0) / 4294967296
}
const level = (s: GameState) => s.config.difficulty
/** Eigene Züge nach diesem Zug. */
const turnsAfter = (s: GameState) => (BALANCE.rounds - s.round) * BALANCE.passes + (BALANCE.passes - (s.pass ?? 1))

// ------------------------------------------------------------------ Bewertung
function landmarkPotential(s: GameState, city: string, p: number) {
  return landmarksIn(city)
    .filter((l) => s.landmarks[l.id] === undefined && (landmarkUnlocked(s, l) || s.round < 4))
    .reduce((a, l) => a + landmarkPoints(l) * (p >= 0 ? 0.28 : 0.2), 0)
}
function settleValue(s: GameState, city: string, p: number) {
  const r = turnsAfter(s)
  const perTurn = 3 + profileOf(city).bonus
  // 1 Europapunkt sofort, dazu die Einnahmen der restlichen Züge
  return 1 + (perTurn * r) / KAPPA + (r >= 1 ? landmarkPotential(s, city, p) : 0)
}

interface Option {
  action: GameAction
  value: number
  cost: Stock
}

function options(s: GameState, p: number): Option[] {
  const me = s.players[p]
  const st = styles[me.personality]
  const r = turnsAfter(s)
  const out: Option[] = []
  const own = settlementsOf(s, p)
  // Investitionen
  for (const l of landmarks) {
    if (s.landmarks[l.id] !== undefined) continue
    const x = s.settlements[l.city]
    if (!x || x.owner !== p || !landmarkUnlocked(s, l) || x.level < landmarkMinLevel(l)) continue
    out.push({ action: { type: 'invest', landmark: l.id }, value: landmarkPoints(l) * st.invest, cost: landmarkCost(l) })
  }
  if (r > 0) {
    for (const city of own) {
      const x = s.settlements[city]
      const pending = landmarksIn(city).filter((l) => s.landmarks[l.id] === undefined)
      if (x.level < 2) {
        const unlock = pending.filter((l) => landmarkMinLevel(l) === 2).reduce((a, l) => a + landmarkPoints(l), 0)
        const spec = profileOf(city).spec
        out.push({
          action: { type: 'upgrade', city },
          // +1 Europapunkt sofort, +1 in der Spezialisierung je weiterem Zug
          value: (1 + (resWeight[spec] * r) / KAPPA) * (spec === 'W' ? st.knowledge : st.build) + unlock * (r >= 1 ? 0.35 : 0.15),
          cost: upgradeCost(),
        })
      }
    }
    // Neue Siedlungen: nur freie Hauptstädte im eigenen erreichbaren Netz
    const net = network(s, p)
    for (const c of capitals) {
      if (s.settlements[c.id] || !net.has(c.id)) continue
      void capitalById
      out.push({ action: { type: 'settle', city: c.id }, value: settleValue(s, c.id, p) * st.build, cost: BALANCE.cost.settle })
    }
    // Straßen: nur freie Verbindungen, die an das eigene Netz anschließen (Straßen gehören genau einer Delegation)
    if (r >= 1) {
      const rivals = s.players.filter((x) => x.id !== p).map((x) => network(s, x.id))
      for (const l of links) {
        if (s.roads[l.id] !== undefined) continue
        const from = net.has(l.a) ? l.a : net.has(l.b) ? l.b : null
        if (!from) continue
        const to = otherEnd(l, from)
        if (s.settlements[to] || net.has(to)) continue
        // Umkämpft: Ein Gegner erreicht dieselbe freie Stadt bald selbst – eigene Expansion früh sichern.
        const contested = rivals.some((n) => n.has(to) || linksOf(to).some((x) => s.roads[x.id] === undefined && n.has(otherEnd(x, to))))
        const v = settleValue(s, to, p) - units(BALANCE.cost.settle) / KAPPA
        out.push({ action: { type: 'road', link: l.id }, value: Math.max(0, v) * 0.85 * st.build * (contested ? 1.15 : 1), cost: roadCost(l) })
      }
    }
  }
  return out
}

/** Bestes nächstes Ziel, auch wenn es noch nicht bezahlbar ist. */
function goal(s: GameState, p: number, opts = options(s, p)) {
  const r = turnsAfter(s)
  const scored = opts
    .map((o) => ({ ...o, score: o.value - (r > 0 ? units(o.cost) / KAPPA : 0) }))
    .filter((o) => o.score > (level(s) === 'einfach' ? 0.15 : 0.02))
    .sort((a, b) => b.score - a.score)
  return scored
}

/** Bedarf: Wie wichtig ist eine Ressource gerade für diesen Bot? */
function needWeights(s: GameState, p: number): Stock {
  const me = s.players[p]
  const w: Stock = { ...resWeight }
  const top = goal(s, p).slice(0, 3)
  for (const o of top) {
    const gap = missing(me.stock, o.cost)
    for (const r of RES) if (gap[r] > 0) w[r] += 0.6
  }
  for (const r of RES) if (r !== 'D' && me.stock[r] >= 6) w[r] *= 0.7
  return w
}
const worth = (x: Stock, w: Stock) => RES.reduce((a, r) => a + x[r] * w[r], 0)

// ------------------------------------------------------------------ Entscheidungen
function pickStart(s: GameState, p: number): GameAction {
  const st = styles[s.players[p].personality]
  const scored = capitals
    .filter((c) => !validateAction(s, { type: 'pick', city: c.id }))
    .map((c) => {
      const freeNeighbours = linksOf(c.id).filter((l) => !s.settlements[otherEnd(l, c.id)]).length
      // Ausweichrouten: freie Städte zwei Verbindungen entfernt (bei exklusiven Straßen wichtig)
      const ring2 = new Set(
        linksOf(c.id).flatMap((l) => linksOf(otherEnd(l, c.id)).map((x) => otherEnd(x, otherEnd(l, c.id))))
      )
      ring2.delete(c.id)
      const secondRing = [...ring2].filter((x) => !s.settlements[x]).length
      const lm = landmarksIn(c.id).reduce((a, l) => a + landmarkPoints(l), 0)
      return {
        city: c.id,
        score:
          freeNeighbours * 0.45 * st.build +
          secondRing * 0.08 +
          profileOf(c.id).bonus * 0.55 +
          lm * 0.18 * st.invest +
          hash(s.seed, p, c.lon * 100) * (level(s) === 'einfach' ? 2.5 : 1.2),
      }
    })
    .sort((a, b) => b.score - a.score)
  return { type: 'pick', city: scored[0].city }
}

function turnEntries(s: GameState) {
  let i = s.log.length - 1
  while (i >= 0 && s.log[i].kind !== 'turn') i--
  return s.log.slice(i + 1)
}

function reply(s: GameState, p: number): GameAction {
  const o = s.offer!
  // p bewertet aus eigener Sicht: Was bekomme ich, was gebe ich?
  const iAmTarget = o.to === p
  const gets = iAmTarget ? o.give : o.get
  const gives = iAmTarget ? o.get : o.give
  const w = needWeights(s, p)
  const partner = s.players[iAmTarget ? o.from : o.to]
  const me = s.players[p]
  const leaderPenalty = partner.points >= me.points + 6 ? 1.3 : 1
  // Wer das Angebot gemacht hat, zahlt zusätzlich die Diplomatie-Gebühr
  const fee = iAmTarget ? 0 : tradeFee(o.get)
  if (!iAmTarget && me.stock.D < fee) return { type: 'reply', accept: false }
  const gain = worth(gets, w),
    loss = worth(gives, w) * leaderPenalty + fee * w.D
  if (gain >= loss) return { type: 'reply', accept: true }
  if (iAmTarget && !o.counter && gain >= loss * 0.6) {
    // einfacher Gegenvorschlag: eine Einheit weniger abgeben
    const less = { ...o.get }
    const r = RES.filter((x) => x !== 'D' && less[x] > 0).sort((a, b) => w[b] - w[a])[0]
    if (r && total(less) > 1) {
      less[r]--
      return { type: 'counter', give: o.give, get: less }
    }
  }
  return { type: 'reply', accept: false }
}

function effect(s: GameState, p: number): GameAction {
  const me = s.players[p]
  const st = styles[me.personality]
  const w = needWeights(s, p)
  if (s.sector === 'wahl') {
    const res = (['K', 'I', 'W'] as Res[]).sort((a, b) => w[b] - w[a])[0]
    return { type: 'choose', res }
  }
  if (s.sector === 'raub') {
    const choices = robTargets(s, p).map((t) => {
      const them = s.players[t].stock
      const take = stock()
      for (let k = 0; k < BALANCE.compass.robMax; k++) {
        const r = RES.filter((x) => x !== 'D' && them[x] - take[x] > 0).sort((a, b) => w[b] - w[a])[0]
        if (!r) break
        take[r]++
      }
      const lead = s.players[t].points - me.points
      return { t, take, score: worth(take, w) + Math.max(0, lead) * 0.15 * st.aggression }
    })
    choices.sort((a, b) => b.score - a.score)
    return choices.length ? { type: 'rob', target: choices[0].t, take: choices[0].take } : { type: 'skip' }
  }
  if (s.sector === 'sabotage') {
    const targets = sabotageTargets(s, p).map((city) => {
      const x = s.settlements[city]
      const owner = s.players[x.owner]
      const loses = !repairPayment(owner.stock)
      const lead = owner.points - me.points
      return {
        city,
        score: (loses ? 3 + x.level : 1) + lead * 0.2 * st.aggression + (level(s) === 'schwer' ? owner.points * 0.1 : 0),
      }
    })
    targets.sort((a, b) => b.score - a.score)
    if (!targets.length) return { type: 'skip' }
    if (level(s) === 'einfach') return { type: 'sabotage', city: targets[Math.floor(hash(s.seed, s.turn) * targets.length)].city }
    return { type: 'sabotage', city: targets[0].city }
  }
  return { type: 'skip' }
}

/**
 * Versucht, eine Lücke für das wichtigste Ziel durch Handel oder die Bank zu schließen.
 * Handel kostet die anbietende Seite 1 Diplomatie je erhaltener Ressource; die Bank tauscht
 * Diplomatie 4:1 und – ab 5 Siedlungen – Kapital, Industrie und Wissen 3:1.
 */
function trade(s: GameState, p: number, target: { cost: Stock }, reserved: Stock): GameAction | null {
  const me = s.players[p]
  const gap = missing(me.stock, target.cost)
  const need = total(gap)
  if (need < 1 || need > 3 || gap.D > 0) return null
  const entries = turnEntries(s)
  const offers = entries.filter((e) => e.kind === 'offer' && e.from === p && !e.counter).length
  const st = styles[me.personality]
  const maxOffers = level(s) === 'einfach' ? 1 : st.trade > 1 ? 3 : 2
  const surplus = stock()
  for (const r of RES) surplus[r] = r === 'D' ? 0 : Math.max(0, me.stock[r] - target.cost[r] - reserved[r])
  const r = (RES.filter((x) => gap[x] > 0) as Res[])[0]
  if (offers < maxOffers && total(surplus) >= 1 && me.stock.D >= tradeFee(stock({ [r]: 1 }))) {
    const get = stock({ [r]: 1 })
    const give = stock()
    const g = RES.filter((y) => surplus[y] > 0).sort((a, b) => surplus[b] - surplus[a])[0]
    give[g] = 1
    const asked = new Set(entries.filter((e) => e.kind === 'offer' && e.from === p).map((e) => (e.kind === 'offer' ? e.to : -1)))
    const partners = s.players
      .filter((x) => x.id !== p && x.stock[r] >= 1 && !asked.has(x.id))
      .sort((a, b) => Number(!a.bot) - Number(!b.bot) || b.stock[r] - a.stock[r])
    const partner = partners.find((x) => x.bot) ?? (level(s) !== 'einfach' && offers === 0 ? partners[0] : undefined)
    if (partner) return { type: 'offer', to: partner.id, give, get }
  }
  // Bank: Diplomatie 4:1, solange die Diplomatie für die ganze Lücke reicht
  if (me.stock.D >= need * BALANCE.market.diplomacyRate) return { type: 'market', give: 'D', get: r }
  if (need === 1) {
    // sonst (ab 5 Siedlungen) 3:1
    const g = (['K', 'I', 'W'] as Res[])
      .filter((x) => x !== r && marketRate(s, p, x) !== null && surplus[x] >= marketRate(s, p, x)!)
      .sort((a, b) => surplus[b] - surplus[a])[0]
    if (g) return { type: 'market', give: g, get: r }
  }
  return null
}

function actions(s: GameState, p: number): GameAction {
  const me = s.players[p]
  if (turnEntries(s).length > 40) return { type: 'end' }
  const opts = options(s, p)
  const ranked = goal(s, p, opts)
  // Ab Runde 3 Ressourcen für die beste erreichbare Sehenswürdigkeit zurückhalten
  const reserved = stock()
  if (level(s) !== 'einfach' && s.round >= 3) {
    const next = incomeOf(s, p)
    const lookahead = level(s) === 'schwer' ? 1.6 : 1
    const invest = ranked.filter((o) => o.action.type === 'invest')[0]
    if (invest && !canPay(me.stock, invest.cost)) {
      const gap = missing(me.stock, invest.cost)
      const reachable = RES.every((r) => gap[r] <= next[r] * lookahead + (r === 'D' ? 1 : 0))
      if (reachable) for (const r of RES) reserved[r] = Math.min(me.stock[r], invest.cost[r])
    }
  }
  for (const o of ranked) {
    if (!canPay(me.stock, o.cost)) continue
    if (o.action.type !== 'invest') {
      const after = stock()
      for (const r of RES) after[r] = me.stock[r] - o.cost[r]
      if (RES.some((r) => after[r] < reserved[r]) && o.score < 0.6) continue
    }
    if (!validateAction(s, o.action)) return o.action
  }
  for (const o of ranked.slice(0, 2)) {
    const t = trade(s, p, o, reserved)
    if (t && !validateAction(s, t)) return t
  }
  // Letzter Zug: Restvorräte über die Bank in eine Sehenswürdigkeit oder einen Ausbau verwandeln
  if (turnsAfter(s) === 0) {
    for (const o of ranked.filter((x) => x.action.type === 'invest' || x.action.type === 'upgrade' || x.action.type === 'settle')) {
      const gap = missing(me.stock, o.cost)
      if (total(gap) >= 1 && gap.D === 0 && me.stock.D >= total(gap) * BALANCE.market.diplomacyRate) {
        const r = RES.find((x) => gap[x] > 0)!
        return { type: 'market', give: 'D', get: r }
      }
    }
    for (const o of ranked.filter((x) => x.action.type === 'invest')) {
      const gap = missing(me.stock, o.cost)
      const spare = stock()
      for (const r of RES) spare[r] = Math.max(0, me.stock[r] - o.cost[r])
      const need = RES.filter((r) => gap[r] > 0)
      const rateOf = (r: Res) => marketRate(s, p, r)
      const marketable = RES.reduce((a, r) => a + (rateOf(r) ? Math.floor(spare[r] / rateOf(r)!) : 0), 0)
      if (need.includes('D') || total(gap) > marketable) continue
      const give = RES.filter((r) => rateOf(r) !== null && spare[r] >= rateOf(r)!).sort((a, b) => spare[b] - spare[a])[0]
      const m: GameAction = { type: 'market', give, get: need[0] }
      if (give && !validateAction(s, m)) return m
    }
  }
  return { type: 'end' }
}

/** Nächste Aktion eines Bots – oder null, wenn er gerade nichts zu entscheiden hat. */
export function botAction(s: GameState, p: number): GameAction | null {
  if (!s.players[p]?.bot) return null
  return decide(s, p)
}

/** Entscheidung nach Bot-Logik für eine beliebige Delegation (auch für Simulation und Hinweise). */
export function decide(s: GameState, p: number): GameAction | null {
  if (s.phase === 'setup') return actorOf(s) === p ? pickStart(s, p) : null
  if (s.phase === 'end' || s.phase === 'epoch' || s.phase === 'question' || s.phase === 'questionResult') return null
  if (s.offer) return actorOf(s) === p ? reply(s, p) : null
  if (s.active !== p) return null
  if (s.phase === 'compass') return { type: 'spin' }
  if (s.phase === 'effect') return effect(s, p)
  if (s.phase === 'actions') return actions(s, p)
  return null
}

/** Welche Systemaktion steht an (Bestätigungen ohne menschliche Entscheidung)? */
export function systemAction(s: GameState): GameAction | null {
  if (s.phase === 'epoch' || s.phase === 'questionResult') return { type: 'ack' }
  if (s.phase === 'question' && s.question && !s.question.shown) return { type: 'showQuestion' }
  return null
}
