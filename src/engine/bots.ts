import { technologiesFor } from '../data/strategy'
import { assembly } from './economy'
import { citiesFor } from '../data/tableAtlas'
import { tradeOpen } from './tableRules'
import { questions } from '../data/history'
import {
  applyAction,
  getLegalActions,
  validateAction,
  offerValue,
  actionPrice,
} from './rules'
import { orderPull, stockDelta, botPriority, wants } from './v4'
import { specials } from '../data/specials'
import { decisionFor } from '../data/decisions'
import { balanceFor } from './balance'
import { production } from './rules'
const incomeOf = (s: GameState, id: number) => production(s, s.players[id])
import {
  missionFor,
  missions,
  network,
  score,
  cityById,
  routeById,
  components,
} from './missions'
import {
  projects,
  resources,
  totalRounds,
  roundEvents,
  eventIndex,
  type BotPersonality,
  type GameAction,
  type GameState,
  type Resource,
} from './model'
const hash = (n: number, s: string) => {
  for (const c of s) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0
  return n / 4294967296
}
const priority = botPriority as Record<BotPersonality, Resource>
function evaluate(s: GameState, a: GameAction) {
  const p = s.players[s.active],
    person = p.bot ?? 'Helena',
    rem = totalRounds(s) - s.round,
    net = network(p)
  const need = (r: Resource) =>
    Math.max(0, 5 - p.stock[r]) * 0.28 + (priority[person] === r ? 0.4 : 0)
  const current = score(s, p),
    leader = Math.max(...s.players.map((pl) => score(s, pl)))
  let v = -5
  switch (a.type) {
    case 'tech': {
      const t = technologiesFor(s)[a.index]
      const preference =
        (person === 'Sofia' && t.group.startsWith('Wissenschaft')) ||
        (person === 'Alexander' && t.group.startsWith('Transport')) ||
        (person === 'Emil' && t.group.startsWith('Wirtschaft'))
      v =
        1.6 +
        Math.min(rem, 6) * 0.43 +
        (preference ? 0.65 : 0) +
        (t.kind === 'income' ? need(t.resource) : 0.15)
      break
    }
    case 'mission':
      v = 5 + missionFor(s, a.index).points + (rem === 0 ? 2 : 0)
      break
    case 'build': {
      const c = cityById.get(a.city)!
      const k = a.kind
      v =
        k === 'office'
          ? 2.4 + need(c.resource) + Math.min(rem, 6) * 0.19
          : k === 'center'
            ? 2 + need(c.resource) + Math.min(rem, 6) * 0.18
            : 3.7 + Math.min(rem, 6) * 0.12
      if (
        (k === 'research' && person === 'Sofia') ||
        (k === 'culture' && person === 'Clara')
      )
        v += 0.3
      if (s.edition && k === 'center') v += s.v4 ? 0.9 : 1.55
      if (s.config.mode === 'strategy' && k === 'research' && a.city === 'Wien')
        v += 0.4
      if (k === 'center' && person === 'Emil' && rem > 2)
        v += s.edition && p.stock[c.resource] > 9 ? -0.5 : s.v4 ? 0.2 : 0.5
      if (
        k === 'research' &&
        p.buildings.filter((b) => b.extension === 'research').length < 2
      )
        v += 0.65
      if (
        k === 'research' &&
        p.stock.wissen >= 10 &&
        !p.missions.some((i) => i === 1 && !p.done.includes(i))
      )
        v -= 1
      if (k === 'culture' && p.stock.diplomatie >= 10) v -= 0.85
      if (
        !s.v4 &&
        k === 'center' &&
        person === 'Emil' &&
        c.resource === 'industrie' &&
        rem > 3
      )
        v += 0.5
      if (
        k === 'office' &&
        person === 'Alexander' &&
        rem > 2 &&
        p.routes.length > p.buildings.length - 2
      )
        v += 0.65
      if (k === 'office' && person === 'Emil' && rem > 3) v += s.v4 ? 0 : 0.4
      if (s.edition && k === 'office' && person === 'Alexander' && rem > 1)
        v += 0.6
      if (
        s.edition &&
        !s.v4 &&
        k === 'research' &&
        person === 'Sofia' &&
        p.buildings.filter((b) => b.extension === 'research').length >= 2 &&
        rem < 4
      )
        v -= 0.65
      if (k === 'office' && p.buildings.length < 3) v += 1
      // Regelversion 4: Die Wissenschaftlerin erweitert ihr Netz, bevor das Wissen überläuft.
      if (
        s.v4 &&
        person === 'Sofia' &&
        k === 'office' &&
        p.buildings.some((b) => b.extension === 'research')
      )
        v += 0.6
      if (s.v4 && person === 'Sofia' && k === 'research' && p.stock.wissen >= 5)
        v += 0.8
      break
    }
    case 'route': {
      const r = routeById.get(a.route)!
      const next = [r.a, r.b].filter((c) => !net.has(c))
      const expansion = next.length
        ? Math.max(...next.map((c) => need(cityById.get(c)!.resource)))
        : 0
      v =
        2.3 +
        expansion +
        (next.length ? 0.6 : 0) +
        (person === 'Alexander' && p.routes.length < p.buildings.length + 1
          ? 0.45
          : 0) +
        (p.routes.length < 2 ? 0.55 : 0) +
        Math.min(rem, 5) * 0.09
      if (
        p.missions.some(
          (i) => !p.done.includes(i) && [0, 4, 6, 7, 12, 15, 16].includes(i)
        )
      )
        v += 0.55
      break
    }
    case 'project': {
      const c = s.contributions[a.index]
      const complete = c.length + 1 === s.players.length
      v =
        3.45 +
        (complete ? 2 : 0) +
        (c.some((id) => id !== p.id) ? 0.85 : 0) +
        (person === 'Clara' ? (s.v4 ? 0.65 : 0.85) : 0) +
        (s.stability < 5 ? 2.3 : 0) +
        (rem === 0 && !complete ? -2 : 0)
      if (c.includes(p.id)) v += 0.5
      if (person === 'Sofia' && a.index === 2) v += 0.8
      if (
        complete &&
        leader > current &&
        c.some((i) => i !== p.id && score(s, s.players[i]) === leader)
      )
        v -= 0.4
      break
    }
    case 'special': {
      const x = specials[a.index]
      v =
        2.6 +
        x.points * 0.75 +
        (x.income ? Math.min(rem, 5) * 0.35 : 0) +
        (person === 'Emil' || person === 'Helena' ? 0.3 : 0)
      break
    }
    case 'procure':
      v =
        p.stock[a.resource] <= 1
          ? a.resource === 'industrie'
            ? 2.9
            : a.resource === 'kapital'
              ? 2.65
              : 1.75
          : -1.5
      break
    case 'market':
      v =
        1 +
        need(a.take) * 1.3 -
        need(a.give) +
        (p.stock[a.give] >= 10 ? 0.6 : 0)
      if (s.v4) {
        // Ein volles Lager verliert in der nächsten Einnahmenphase Güter: rechtzeitig tauschen.
        const income = incomeOf(s, p.id)[a.give]
        if (p.stock[a.give] + income > balanceFor(s).cap) v += 1.4
      }
      break
    case 'offer':
      v =
        1.2 +
        need(a.take) * 1.5 -
        need(a.give) +
        (p.stock[a.give] >= 6 ? 0.55 : 0) +
        (s.players[a.to].stock[a.take] >= 5 ? 0.35 : 0) +
        (person === 'Clara' ? 0.45 : 0)
      break
    case 'end':
      v = -1
      break
  }
  if (
    (a.type === 'build' || a.type === 'route') &&
    s.config.difficulty !== 'Einfach'
  ) {
    const hypothetical = {
      ...p,
      buildings: p.buildings.map((b) => ({ ...b })),
      routes: [...p.routes],
    }
    if (a.type === 'route') hypothetical.routes.push(a.route)
    else if (a.kind === 'office')
      hypothetical.buildings.push({
        city: a.city,
        level: 1,
        starting: false,
        extension: null,
      })
    else {
      const b = hypothetical.buildings.find((b) => b.city === a.city)!
      if (a.kind === 'center') b.level = 2
      else b.extension = a.kind
    }
    if (
      p.missions.some(
        (i) =>
          !p.done.includes(i) &&
          !missionFor(s, i).test(s, p) &&
          missionFor(s, i).test(s, hypothetical)
      )
    )
      v += 2.2
  }
  if (s.config.difficulty === 'Schwer') {
    const next = eventIndex(s) + (totalRounds(s) === 12 ? 1 : 2)
    if (
      a.type === 'route' &&
      routeById.get(a.route)!.border &&
      eventIndex(s) < 6 &&
      next >= 6
    )
      v -= 0.85
    if (
      a.type === 'build' &&
      a.kind === 'research' &&
      eventIndex(s) < 5 &&
      next >= 5
    )
      v += 0.55
    if (a.type === 'project' && next >= 10 && s.stability < 6) v += 0.7
    if (a.type === 'route' && person === 'Alexander' && p.routes.length > 2) {
      const ours = Math.max(0, ...components(p).map((g) => g.edges))
      const other = Math.max(
        0,
        ...s.players
          .filter((o) => o.id !== p.id)
          .flatMap((o) => components(o).map((g) => g.edges))
      )
      if (ours > other + 1) v -= 0.6
    }
  }
  if (s.v4) {
    v += orderPull(s, a) * (s.config.difficulty === 'Einfach' ? 0.3 : 0.7)
    // Kosten zählen: Vorhaben, die knappe Güter verbrauchen, werden etwas niedriger bewertet.
    if (a.type === 'build' || a.type === 'route' || a.type === 'project' || a.type === 'special') {
      const cost = actionPrice(s, a).cost
      v -= Math.max(0, -stockDelta(s, p, {}, cost, priority[person]) - 4) * 0.25
    }
  }
  const noise =
    hash(s.seed + s.history.length * 977, JSON.stringify(a)) *
    (s.config.difficulty === 'Einfach' ? 4.5 : 1.55)
  return v + noise
}
export function botAction(s: GameState): GameAction {
  const p = s.players[s.active],
    person = p.bot ?? 'Helena'
  if (s.phase === 'draft') {
    const open = citiesFor(s).filter(
      (c) => !validateAction(s, { type: 'draft', city: c.id })
    )
    open.sort((a, b) => {
      const weight = (c: typeof a) =>
        (c.resource === priority[person] ? 1 : 0) +
        (p.buildings.some((x) => cityById.get(x.city)!.resource === c.resource)
          ? -2
          : 0) +
        hash(s.seed + p.id, c.id)
      return weight(b) - weight(a)
    })
    return { type: 'draft', city: open[0].id }
  }
  if (s.phase === 'missions')
    return { type: 'keep', discard: s.players[0].missions[2] }
  if (s.phase === 'decision') {
    if (s.v4 && !assembly(s)) return fundVote(s)
    if (assembly(s))
      return {
        type: 'vote',
        pay:
          p.stock.kapital > 1 &&
          (person === 'Clara' ||
            p.stock.kapital > 4 ||
            hash(s.seed + s.round, p.name) > 0.45)
            ? 'kapital'
            : null,
      }
    const pay =
      p.stock.kapital >= 2
        ? 'kapital'
        : p.stock.diplomatie >= 2
          ? 'diplomatie'
          : null
    return {
      type: 'vote',
      pay:
        s.stability <= 4 ||
        roundEvents(s).includes(10) ||
        person === 'Clara' ||
        hash(s.seed + s.round, p.name) > 0.42
          ? pay
          : null,
    }
  }
  if (s.phase === 'choice') return { type: 'decide', option: chooseOption(s) }
  if (s.phase === 'quiz')
    return { type: 'answer', choice: questions[s.quizIndex].correct }
  if (s.phase !== 'turn') return { type: 'next' }
  if (s.offer && s.v4) {
    const o = s.offer
    const v = offerValue(s, o, o.counter ? 'from' : 'to')
    return { type: 'reply', accept: v >= (o.counter ? 0 : 0.05) }
  }
  if (s.offer) {
    const o = s.offer,
      receiver = s.players[o.counter ? o.from : o.to]
    const accepts = o.counter
      ? receiver.stock[o.give] > 2 && o.giveN <= o.takeN + 1
      : o.giveN >= o.takeN
    return { type: 'reply', accept: accepts }
  }
  if (s.table?.sector === null) return { type: 'spin' }
  if (s.v4 && tradeOpen(s)) {
    const deal = proposeTrade(s)
    if (deal) return deal
  }
  if (s.table && !s.v4 && tradeOpen(s)) {
    const deals = getLegalActions(s)
      .filter((a) => a.type === 'offer')
      .map((a) => {
        const other = s.players[a.to]
        const surplus = p.stock[a.give] - p.stock[a.take],
          counterpart = other.stock[a.take] - other.stock[a.give]
        const value =
          surplus +
          Math.min(3, counterpart) * 0.8 +
          (a.take === 'industrie' && p.stock.industrie < 2 ? 1.5 : 0)
        return { a, value }
      })
      .sort((a, b) => b.value - a.value)
    if (
      deals[0]?.value >= 4.8 &&
      p.stock[deals[0].a.give] >= 3 &&
      p.stock[deals[0].a.take] <= 3
    )
      return deals[0].a
  }
  if (s.ap === 0) return { type: 'end' }
  const choices = getLegalActions(s)
    // Ab Regelversion 4 entstehen Angebote nur aus der wirtschaftlichen Verhandlungsplanung.
    .filter((a) => !(s.v4 && a.type === 'offer'))
    .map((a) => ({ a, value: evaluate(s, a) }))
    .sort((a, b) => b.value - a.value)
  if (s.config.difficulty !== 'Einfach' && s.ap > 1) {
    const top = choices.slice(0, s.config.difficulty === 'Schwer' ? 5 : 3)
    for (const x of top) {
      if (
        x.a.type === 'end' ||
        x.a.type === 'offer' ||
        x.a.type === 'market' ||
        x.a.type === 'procure'
      )
        continue
      const t = applyAction(s, x.a)
      const after = getLegalActions(t).filter(
        (a) => a.type !== 'offer' && a.type !== 'market'
      )
      const best = Math.max(0, ...after.map((a) => evaluate(t, a)))
      x.value += best * 0.2
    }
    return top.sort((a, b) => b.value - a.value)[0].a
  }
  return choices[0].a
}
/** Historische Entscheidung: Nutzen aus Punkten, Gütern und gemeinsamer Stabilität. */
function chooseOption(s: GameState) {
  const p = s.players[s.active],
    person = p.bot ?? 'Helena',
    d = decisionFor(s.v4!.choice!.event)!
  let best = d.options.length - 1,
    bestValue = -Infinity
  d.options.forEach((o, i) => {
    if (validateAction(s, { type: 'decide', option: i })) return
    let v =
      (o.points ?? 0) * 1.6 +
      stockDelta(s, p, o.gain ?? {}, o.cost, priority[person])
    if (o.stability)
      v += (s.stability <= 5 ? 1.2 : 0.3) + (person === 'Clara' ? 0.5 : 0)
    v += hash(s.seed + s.round * 31, p.name + i) * 0.4
    if (v > bestValue) {
      bestValue = v
      best = i
    }
  })
  return best
}
/**
 * Rettungsfonds (Regelversion 4): Jede Delegation wägt eigene Kosten gegen das gemeinsame
 * Scheitern ab. Wer für die nötige Mehrheit unverzichtbar ist, zahlt, sofern möglich.
 */
function fundVote(s: GameState): GameAction {
  const p = s.players[s.active],
    person = p.bot ?? 'Helena'
  const options = (['kapital', 'diplomatie'] as const).filter(
    (r) => p.stock[r] >= balanceFor(s).fund.cost
  )
  if (!options.length) return { type: 'vote', pay: null }
  const pay = options.sort(
    (a, b) =>
      stockDelta(s, p, {}, { [a]: 2 }, priority[person]) -
      stockDelta(s, p, {}, { [b]: 2 }, priority[person])
  )[options.length - 1]
  const n = s.players.length,
    needed = Math.ceil(n / 2),
    yes = s.votes.filter(Boolean).length,
    later = n - s.active - 1
  const pivotal = needed - yes > later
  if (pivotal && yes < needed) return { type: 'vote', pay }
  const willingness =
    { Clara: 0.85, Helena: 0.55, Sofia: 0.5, Alexander: 0.45, Emil: 0.35 }[
      person
    ] + (s.stability <= 2 ? 0.25 : 0)
  return {
    type: 'vote',
    pay:
      yes < needed && hash(s.seed + s.round * 7, p.name) < willingness
        ? pay
        : null,
  }
}
/**
 * Verhandlungsvorschlag (Regelversion 4): Überschuss gegen fehlende Güter. Der Bot schätzt die
 * Gegenseite nur aus öffentlichen Beständen. Er kennt deren Pläne nicht genau.
 */
function proposeTrade(s: GameState): GameAction | undefined {
  const p = s.players[s.active],
    person = p.bot ?? 'Helena',
    want = wants(s, p)
  const surplus = resources.filter((r) => p.stock[r] > want[r])
  const short = resources.filter((r) => p.stock[r] < want[r])
  let best: { a: GameAction; v: number } | undefined
  for (const other of s.players) {
    if (other === p) continue
    for (const give of surplus)
      for (const take of short)
        for (const [giveN, takeN] of [
          [1, 1],
          [2, 1],
          [2, 2],
        ]) {
          const a: GameAction = {
            type: 'offer',
            to: other.id,
            give,
            take,
            giveN,
            takeN,
          }
          if (validateAction(s, a)) continue
          const own = stockDelta(s, p, { [take]: takeN }, { [give]: giveN }, priority[person])
          // Die Gegenseite wird nur aus öffentlichen Daten geschätzt: Bestand, Gebäude und offene
          // Projekte. Ihre Vorlieben und geheimen Ziele kennt der Bot nicht. Er verhandelt daher
          // etwas optimistisch; Gegenvorschläge und Ablehnungen bleiben möglich.
          const theirs =
            stockDelta(s, other, { [give]: giveN }, { [take]: takeN }) -
            (score(s, p) >= score(s, other) + 4 ? 0.3 : 0)
          const v = own + Math.min(theirs, 1) * 0.3 - (giveN - takeN) * 0.15
          if (own > 0.3 && theirs > 0 && (!best || v > best.v)) best = { a, v }
        }
  }
  return best?.a
}
export function runTo(s: GameState, stop: (s: GameState) => boolean) {
  for (let i = 0; i < 1400; i++) {
    if (stop(s) || s.phase === 'end') return s
    s = applyAction(s, botAction(s))
  }
  throw Error('Partie überschreitet das Aktionslimit.')
}
export const botTarget = (a: GameAction) =>
  a.type === 'build' || a.type === 'draft'
    ? a.city
    : a.type === 'route'
      ? routeById.get(a.route)?.b
      : undefined
export const actionName = (a: GameAction) =>
  a.type === 'build'
    ? 'Bauvorhaben'
    : a.type === 'route'
      ? 'Verkehrsverbindung'
      : a.type === 'market' || a.type === 'offer'
        ? 'Handel'
        : a.type === 'project'
          ? projects[a.index].name
          : a.type === 'mission'
            ? missions[a.index].title
            : 'Zugabschluss'
