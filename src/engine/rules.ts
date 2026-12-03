import {
  incomeRows,
  sumIncome,
  strategyModifiers,
  assembly,
  programs,
} from './economy'
import { technologies, technologiesFor, dynamics } from '../data/strategy'
import { citiesFor, routesFor } from '../data/tableAtlas'
import { balanceFor } from './balance'
import {
  initV4,
  record,
  checkOrders,
  specialError,
  specialsOffered,
  roleModifiers,
  pendingDecision,
  grantCatchup,
  checkRegions,
  stockDelta,
  botPriority,
  circular,
  acceptThreshold,
} from './v4'
import { specials } from '../data/specials'
import { decisionFor } from '../data/decisions'
import { roles } from '../data/roles'
import {
  compassPrice,
  rollSector,
  sectors,
  supply,
  tradeOpen,
} from './tableRules'
import { events, questions } from '../data/history'
import {
  cityById,
  routeById,
  missionFor,
  missions,
  network,
  score,
} from './missions'
import {
  balance,
  resources,
  projects,
  labels,
  buildingNames,
  botNames,
  shuffle,
  random,
  roundEvents,
  rate,
  totalRounds,
  eventIndex,
  type GameAction,
  type GameState,
  type GameConfig,
  type PlayerState,
  type Cost,
  type Resource,
  type TradeOffer,
  classic,
  modern,
  emptyStock,
  editionBalance,
  epoch,
  capacity,
} from './model'
/** Persönliche Ziele werden automatisch belohnt: Klassik, Lernpartie und alle Partien ab Regelversion 4. */
export const autoMissions = (s: GameState) => classic(s) || s.version >= 4
export const canPay = (p: PlayerState, c: Cost) =>
  resources.every((r) => p.stock[r] >= (c[r] ?? 0))
const spend = (p: PlayerState, c: Cost) =>
  resources.forEach((r) => (p.stock[r] -= c[r] ?? 0))
const gain = (s: GameState, p: PlayerState, r: Resource, n: number) =>
  (p.stock[r] = Math.min(capacity(s), p.stock[r] + n))
const log = (s: GameState, text: string) => s.log.push({ round: s.round, text })
const stability = (s: GameState, d: number) =>
  (s.stability = Math.max(0, Math.min(10, s.stability + d)))
const office = (p: PlayerState, city: string, starting: boolean) =>
  p.buildings.push({ city, level: 1, extension: null, starting })
export function validConfig(c: GameConfig) {
  return (
    c &&
    ['standard', 'quick', 'tutorial', 'classic', 'strategy', 'learn'].includes(
      c.mode
    ) &&
    typeof c.name === 'string' &&
    c.name.trim().length > 0 &&
    c.name.length <= 30 &&
    (c.rules ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).includes(c.color) &&
    [0, 1, 2, 3].includes(c.avatar) &&
    Object.hasOwn(balance.quizChance, c.difficulty) &&
    typeof c.autoStart === 'boolean' &&
    Array.isArray(c.bots) &&
    (c.rules === undefined
      ? c.bots.length >= 1 && c.bots.length <= 3
      : (c.rules === 3 || c.rules === 4) &&
        modern(c.mode) &&
        c.bots.length >= 3 &&
        c.bots.length <= 5) &&
    (c.rules === 4 || (c.modules === undefined && c.role === undefined)) &&
    (c.modules === undefined ||
      (typeof c.modules === 'object' &&
        Object.entries(c.modules).every(
          ([k, v]) =>
            [
              'orders',
              'specials',
              'roles',
              'decisions',
              'dynMarket',
              'regions',
              'catchup',
            ].includes(k) && typeof v === 'boolean'
        ))) &&
    (c.role === undefined ||
      (Number.isInteger(c.role) && c.role >= 0 && c.role < roles.length)) &&
    new Set(c.bots).size === c.bots.length &&
    c.bots.every((b) => botNames.includes(b)) &&
    (modern(c.mode) || c.mode === 'standard' || c.bots.length === 2)
  )
}
export function createGame(config: GameConfig, seed: number): GameState {
  if (
    !validConfig(config) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    throw Error('Ungültige Spielkonfiguration.')
  const s: GameState = {
    version:
      config.rules === 4
        ? 4
        : config.rules === 3
          ? 3
          : modern(config.mode)
            ? 2
            : 1,
    config: structuredClone(config),
    seed,
    rng: seed,
    round: 1,
    phase: 'draft',
    active: 0,
    turn: 0,
    ap: 0,
    draft: 0,
    stability: config.rules
      ? balanceFor({ version: config.rules }).stability.start
      : balance.stability,
    players: [],
    contributions: projects.map(() => []),
    offer: null,
    retry: false,
    extraUsed: false,
    votes: [],
    quizIndex: -1,
    asked: [],
    lastAnswer: '',
    history: [],
    log: [],
    series: [],
  }
  const colors = [
    config.color,
    ...(s.version >= 3 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).filter(
      (i) => i !== config.color
    ),
  ]
  for (const [id, bot] of [null, ...config.bots].entries()) {
    const pool = missions
      .map((m, i) => ({ m, i }))
      .filter(({ i }) => s.version !== 3 || i !== 13)
      .map(({ i }) => ({ m: missionFor(s, i), i }))
      .filter(({ m, i }) =>
        classic(s)
          ? [0, 5, 8, 10, 11, 13, 16, 17].includes(i)
          : totalRounds(s) === 12 || !m.long
      )
    const hand = shuffle(s, pool)
      .slice(0, 3)
      .map((x) => x.i)
    s.players.push({
      id,
      name: bot ?? config.name,
      bot,
      color: colors[id],
      avatar: id === 0 ? config.avatar : id,
      stock:
        s.version >= 3 ? { ...balanceFor(s).start } : { ...balance.start },
      buildings: [],
      routes: [],
      missions: bot || modern(config.mode) ? hand.slice(0, 2) : hand,
      done: [],
      routeDiscount: false,
      projectTurn: [],
    })
  }
  if (s.version >= 3)
    s.table = {
      sector: null,
      last: s.players.map(() => -1),
      incoming: s.players.map(() => 0),
      trades: 0,
    }
  if (
    config.autoStart ||
    (config.rules === undefined && config.mode !== 'standard')
  ) {
    const deck = shuffle(s, citiesFor(s))
    for (const p of s.players) {
      const first = deck.splice(0, 1)[0]
      let ix = deck.findIndex(
        (c) => c.resource !== first.resource && c.region !== first.region
      )
      // Ab Regelversion 4 besitzen beide Startorte immer verschiedene Ressourcen.
      if (ix < 0 && s.version >= 4)
        ix = deck.findIndex((c) => c.resource !== first.resource)
      const second = deck.splice(Math.max(0, ix), 1)[0]
      office(p, first.id, true)
      office(p, second.id, true)
    }
    s.phase = modern(config.mode) ? 'event' : 'missions'
  }
  if (modern(config.mode))
    s.edition = {
      tech: s.players.map(() => []),
      used: s.players.map(() => []),
      dynamic: null,
      drawn: [],
      program: null,
      programRound: 0,
      baseline: snapshot(s),
      received: s.players.map(emptyStock),
      before: s.players.map((p) => ({ ...p.stock })),
      sources: s.players.map(() => []),
    }
  if (s.version >= 4) initV4(s)
  return s
}
function snapshot(s: GameState) {
  return s.players.map((p) => ({
    builds: p.buildings.reduce(
      (n, b) => n + b.level + (b.extension ? 1 : 0),
      0
    ),
    routes: p.routes.length,
    points: score(s, p),
    goals: p.done.length,
  }))
}
function baseCost(s: GameState, a: GameAction): Cost {
  if (s.table) {
    const c = balanceFor(s).costs
    if (a.type === 'build') return c[a.kind]
    if (a.type === 'route')
      return routeById.get(a.route)?.sea ? c.seaRoute : c.route
    if (a.type === 'special') return specials[a.index]?.cost ?? {}
  }
  if (a.type === 'tech') return technologiesFor(s)[a.index]?.cost ?? {}
  if (s.edition && a.type === 'build' && a.kind === 'center')
    return editionBalance.centerCost
  if (a.type === 'build') return balance.costs[a.kind]
  if (a.type === 'project') return projects[a.index]?.cost ?? {}
  if (a.type === 'route') return balance.costs.route
  return {}
}
export function actionPrice(s: GameState, a: GameAction) {
  const base = baseCost(s, a),
    cost = { ...base },
    candidates = [
      ...strategyModifiers(s, a),
      ...compassPrice(s, a, base),
      ...(s.v4 ? roleModifiers(s, a, base) : []),
    ]
  if (
    s.v4?.modules.catchup &&
    a.type === 'build' &&
    s.v4.catchup[s.active] &&
    s.phase === 'turn'
  )
    candidates.push({ name: 'Aufholhilfe', r: 'kapital', n: -1 })
  if (a.type === 'route') {
    if (routeById.get(a.route)?.border && eventIndex(s) < 6)
      candidates.unshift({
        name: 'Ost-West-Verbindung vor 1989',
        r: 'industrie',
        n: balance.eastWestFee,
      })
    if (roundEvents(s).includes(7) && !s.players[s.active].routeDiscount)
      candidates.unshift({
        name: 'Maastricht und Schengen',
        r: 'kapital',
        n: -(base.kapital ?? 0),
      })
  }
  const modifiers: typeof candidates = []
  // Regelversion 4 begrenzt gestapelte Rabatte. Historische Ereignisse zählen nicht mit.
  const limit = s.v4
    ? balanceFor(s).maxDiscount[
        s.config.mode === 'strategy' ? 'strategy' : 'classic'
      ]
    : 0
  let discount = 0
  for (const m of candidates) {
    if (!base[m.r] && m.name !== sectors[6].name) continue
    const historic = m.name === 'Maastricht und Schengen'
    let n = m.n
    if (limit && n < 0 && !historic) n = Math.max(n, discount - limit)
    if (n === 0) continue
    const old = cost[m.r] ?? 0,
      updated = Math.max(0, old + n)
    if (limit && updated < old && !historic) discount += old - updated
    if (updated !== old) {
      cost[m.r] = updated
      modifiers.push({ ...m, n: updated - old })
    }
  }
  return { cost, modifiers }
}
export const costFor = (s: GameState, a: GameAction) => actionPrice(s, a).cost
const whole = (n: number) => Number.isInteger(n) && n >= 1 && n <= 20
function tradeError(s: GameState, o: TradeOffer) {
  const a = s.players[o.from],
    b = s.players[o.to]
  if (
    !a ||
    !b ||
    a === b ||
    !resources.includes(o.give) ||
    !resources.includes(o.take) ||
    o.give === o.take ||
    !whole(o.giveN) ||
    !whole(o.takeN)
  )
    return 'Wähle zwei verschiedene Ressourcen und gültige Mengen.'
  if (a.stock[o.give] < o.giveN || b.stock[o.take] < o.takeN)
    return 'Eine Delegation besitzt zu wenig von der angebotenen Ressource.'
  if (
    a.stock[o.take] + o.takeN > capacity(s) ||
    b.stock[o.give] + o.giveN > capacity(s)
  )
    return 'Dieser Handel überschreitet das Lagerlimit.'
  return null
}
export function validateAction(s: GameState, a: GameAction): string | null {
  if (!a || typeof a !== 'object') return 'Ungültige Aktion.'
  const p = s.players[s.active],
    blocked = 'In dieser Phase nicht verfügbar.'
  switch (a.type) {
    case 'draft':
      return s.phase !== 'draft'
        ? blocked
        : !citiesFor(s).some((c) => c.id === a.city) ||
            (s.table &&
              p.buildings.length &&
              cityById.get(p.buildings[0].city)!.resource ===
                cityById.get(a.city)?.resource) ||
            s.players.some((pl) => pl.buildings.some((b) => b.city === a.city))
          ? 'Wähle eine freie Startstadt.'
          : null
    case 'keep':
      return s.phase !== 'missions' ||
        !s.players[0].missions.includes(a.discard)
        ? 'Lege eine der drei Missionen zurück.'
        : null
    case 'next':
      return ['event', 'income', 'summary'].includes(s.phase) ? null : blocked
    case 'vote':
      if (assembly(s) && s.phase === 'decision')
        return a.pay === null ||
          (a.pay === 'kapital' &&
            p.stock.kapital >= editionBalance.assemblyCost)
          ? null
          : 'Für deine Zustimmung brauchst du 1 Kapital.'
      return s.phase !== 'decision' || s.votes[s.active] !== null
        ? blocked
        : a.pay !== null &&
            (!['kapital', 'diplomatie'].includes(a.pay) ||
              p.stock[a.pay] < balance.crisisCost)
          ? 'Beitrag nicht verfügbar.'
          : null
    case 'answer':
      return s.phase === 'quiz' &&
        Number.isInteger(a.choice) &&
        a.choice >= -1 &&
        a.choice <= 3
        ? null
        : blocked
    case 'decide': {
      const d = s.v4?.choice && decisionFor(s.v4.choice.event)
      if (s.phase !== 'choice' || !d) return blocked
      const o = d.options[a.option]
      if (!Number.isInteger(a.option) || !o) return 'Wähle eine der Möglichkeiten.'
      return canPay(p, o.cost) ? null : 'Dafür fehlen dir Ressourcen.'
    }
    case 'reply':
      return s.phase === 'turn' && s.offer && typeof a.accept === 'boolean'
        ? a.accept
          ? tradeError(s, s.offer)
          : null
        : blocked
  }
  if (s.phase !== 'turn' || s.offer) return blocked
  if (a.type === 'spin')
    return !s.table
      ? blocked
      : s.table.sector === null
      ? null
      : 'Der Kompass wurde bereits gedreht.'
  if (s.table?.sector === null) return 'Drehe zuerst den Europakompass.'
  if (a.type === 'end') return null
  const trading = a.type === 'offer' || a.type === 'market'
  if (s.table && trading && !tradeOpen(s, a.type))
    return 'Deine Handelsmöglichkeit ist verbraucht.'
  if (
    s.table &&
    a.type === 'offer' &&
    s.table.incoming[a.to] >= balanceFor(s).trade.incomingPerRound
  )
    return 'Diese Delegation hat in dieser Runde bereits zwei eingehende Geschäfte abgeschlossen.'
  if (s.ap < 1 && !(s.table && trading) && !(a.type === 'offer' && s.retry))
    return 'Keine Aktionspunkte mehr.'
  if (a.type === 'offer')
    return tradeError(s, { ...a, from: p.id, counter: false })
  if (a.type === 'market')
    return !resources.includes(a.give) ||
      !resources.includes(a.take) ||
      a.give === a.take
      ? 'Wähle unterschiedliche Ressourcen.'
      : p.stock[a.give] < rate(s, a.take)
        ? 'Nicht genügend Tauschmittel.'
        : p.stock[a.take] >= capacity(s)
          ? 'Das Lager ist voll.'
          : null
  if (a.type === 'procure')
    return !s.table || !resources.includes(a.resource)
      ? blocked
      : s.edition!.used[p.id].includes('procure')
        ? 'Bereits in diesem Zug beschafft.'
        : p.stock[a.resource] >= capacity(s)
          ? 'Dein Lager ist voll.'
          : balanceFor(s).procure.onlyWhenBlocked && coreAvailable(s)
            ? 'Beschaffung ist nur möglich, wenn du sonst nichts bauen oder finanzieren kannst.'
            : null
  if (
    s.table &&
    (a.type === 'route' || a.type === 'build') &&
    supply(s, p, a.type === 'route' ? 'route' : a.kind) <= 0
  )
    return 'Alle Figuren dieser Art sind eingesetzt.'
  if (autoMissions(s) && a.type === 'mission')
    return 'Dieses Ziel wird automatisch belohnt.'
  if (a.type === 'mission')
    return !p.missions.includes(a.index) ||
      p.done.includes(a.index) ||
      !missions[a.index] ||
      !missionFor(s, a.index).test(s, p)
      ? 'Die Missionsbedingung ist noch nicht erfüllt.'
      : null
  if (a.type === 'tech') {
    const t = technologiesFor(s)[a.index]
    if (!s.edition || s.config.mode !== 'strategy' || !t || epoch(s) < t.epoch)
      return 'Diese Technologie ist noch nicht verfügbar.'
    if (s.edition.tech[p.id].includes(a.index)) return 'Bereits erforscht.'
  } else if (a.type === 'project') {
    const pr = projects[a.index],
      c = s.contributions[a.index]
    if (!pr || pr.unlock > eventIndex(s))
      return 'Dieses Projekt wird später freigeschaltet.'
    if (c.length >= s.players.length) return 'Projekt bereits abgeschlossen.'
    if (p.projectTurn.includes(a.index))
      return 'Du hast in diesem Zug bereits beigetragen.'
    if (
      s.table &&
      c.length + 1 === s.players.length &&
      new Set([...c, p.id]).size <
        (s.players.length === 4
          ? balanceFor(s).project.distinctSmall
          : balanceFor(s).project.distinctLarge)
    )
      return 'Für den Abschluss fehlt eine weitere Delegation.'
    if (
      c.filter((i) => i === p.id).length >=
      (s.table
        ? Math.floor(s.players.length / 2)
        : Math.ceil(s.players.length / 2))
    )
      return 'Dein Anteil am Projekt ist ausgeschöpft.'
  } else if (a.type === 'route') {
    const r = routeById.get(a.route)
    if (!r || (!s.table && !routesFor(s).some((rt) => rt.id === r.id)))
      return 'Unbekannte Route.'
    if (p.routes.includes(r.id))
      return 'Diese Route gehört bereits zu deinem Netz.'
    if (s.players.filter((x) => x.routes.includes(r.id)).length >= 2)
      return 'Beide Bauplätze sind belegt.'
    const net = network(p)
    if (!net.has(r.a) && !net.has(r.b))
      return 'Die Route muss an dein Netz anschließen.'
  } else if (a.type === 'special') {
    const e = specialError(s, p, a.index)
    if (e) return e
  } else if (a.type === 'build') {
    const b = p.buildings.find((b) => b.city === a.city)
    if (
      s.table?.sector === 7 &&
      balanceFor(s).compass.bureaucracy === 'onebuild' &&
      s.edition!.used[p.id].includes('build')
    )
      return 'Bürokratische Verzögerung: In diesem Zug ist nur ein Gebäude möglich.'
    if (
      !cityById.has(a.city) ||
      (!s.table && !citiesFor(s).some((c) => c.id === a.city)) ||
      !Object.hasOwn(buildingNames, a.kind)
    )
      return 'Unbekannter Bauplatz.'
    if (a.kind === 'office') {
      if (b) return 'Du bist hier bereits vertreten.'
      if (
        s.players.filter((x) => x.buildings.some((b) => b.city === a.city))
          .length >= 2
      )
        return 'Beide Stadtplätze sind belegt.'
      if (!network(p).has(a.city))
        return 'Baue zuerst eine eigene Route zu dieser Stadt.'
    } else {
      if (!b) return 'Hier fehlt eine eigene Handelsvertretung.'
      if (a.kind === 'center' && eventIndex(s) < 2)
        return 'Ab den Römischen Verträgen von 1957 verfügbar.'
      if (a.kind === 'center' && b.level === 2)
        return 'Bereits zum Handelszentrum ausgebaut.'
      if (a.kind !== 'center' && b.extension)
        return 'Der Erweiterungsplatz ist belegt.'
    }
  } else return 'Unbekannte Aktion.'
  return canPay(p, costFor(s, a)) ? null : 'Die benötigten Ressourcen fehlen.'
}
export function production(s: GameState, p: PlayerState) {
  return sumIncome(incomeRows(s, p))
}
export function collectIncome(s: GameState) {
  s.players.forEach((p) => {
    const rows = incomeRows(s, p),
      x = sumIncome(rows)
    if (s.edition) {
      s.edition.before[p.id] = { ...p.stock }
      s.edition.sources[p.id] = rows
      s.edition.received[p.id] = Object.fromEntries(
        resources.map((r) => [r, Math.min(capacity(s) - p.stock[r], x[r])])
      ) as typeof x
    }
    resources.forEach((r) => gain(s, p, r, x[r]))
  })
  log(s, 'Alle Delegationen erhalten ihre Rundeneinnahmen.')
}
export function resolveHistoricalEvent(s: GameState) {
  if (s.edition && s.config.mode === 'strategy') {
    const x = s.edition
    x.dynamic = null
    if (s.round >= 3 && random(s) < 0.67) {
      const pool = dynamics.map((_, i) => i).filter((i) => !x.drawn.includes(i))
      if (pool.length) {
        x.dynamic = pool[Math.floor(random(s) * pool.length)]
        x.drawn.push(x.dynamic)
        const d = dynamics[x.dynamic]
        if (d.kind === 'stability') stability(s, d.amount)
        log(s, 'Spielsituation · ' + d.name)
      }
    }
    if (
      (s.version >= 3
        ? balanceFor(s).pressureRounds
        : editionBalance.pressureRounds
      ).includes(s.round)
    ) {
      stability(s, -editionBalance.pressure)
      log(
        s,
        'Gemeinsame Belastung · −' + editionBalance.pressure + ' Stabilität.'
      )
    }
  }
  for (const i of roundEvents(s)) {
    log(s, events[i].date + ' · ' + events[i].title)
    for (const p of s.players) {
      if (i === 0) gain(s, p, 'industrie', balance.eventIncome.rebuilding)
      if (i === 2 || i === 8)
        gain(
          s,
          p,
          'kapital',
          i === 8 ? balance.eventIncome.euro : balance.eventIncome.rome
        )
      if (i === 4) gain(s, p, 'diplomatie', balance.eventIncome.enlargement)
    }
    if (i === 6) stability(s, 1)
    if (i === 10 || i === 11) stability(s, i === 10 ? -2 : -1)
  }
}
function startTurn(s: GameState) {
  s.active = (s.round - 1 + s.turn) % s.players.length
  s.ap =
    s.config.mode === 'tutorial' && s.round === 1
      ? balance.ap.tutorial
      : s.config.mode === 'standard'
        ? balance.ap.standard
        : balance.ap.quick
  if (s.edition) {
    s.ap = editionBalance.classicAP
    s.edition.used[s.active] = []
  }
  s.players[s.active].projectTurn = []
  s.retry = false
  s.extraUsed = false
  if (s.table) s.table.sector = null
  s.phase = 'turn'
}
function finishRound(s: GameState) {
  s.series.push(s.players.map((p) => score(s, p)))
  s.phase = 'summary'
  s.active = 0
}
function afterDecision(s: GameState) {
  s.active = 0
  if (
    s.stability > 0 &&
    !classic(s) &&
    (totalRounds(s) === 6 || s.round % 2 === 0)
  ) {
    const pool = questions.map((_, i) => i).filter((i) => !s.asked.includes(i))
    s.quizIndex = pool[Math.floor(random(s) * pool.length)]
    s.asked.push(s.quizIndex)
    s.phase = 'quiz'
  } else finishRound(s)
}
export function endTurn(s: GameState) {
  if (++s.turn < s.players.length) {
    startTurn(s)
    return
  }
  if (s.v4) {
    const b = balanceFor(s).stability
    if (
      b.tension &&
      s.round >= b.tensionFrom &&
      !s.v4.ledger.some((e) => e.k === 'project' && e.r === s.round)
    ) {
      stability(s, -b.tension)
      log(
        s,
        'Kein Gemeinschaftsprojekt vollendet · Europas Stabilität sinkt um ' +
          b.tension +
          '.'
      )
    }
  }
  if (
    s.stability <= (s.version >= 3 ? balanceFor(s).stability.crisis : 2) ||
    (s.edition
      ? (s.config.mode === 'strategy' ? [4, 8, 11] : [5]).includes(s.round)
      : roundEvents(s).some((i) => [1, 3, 4, 7, 10, 11].includes(i)))
  ) {
    s.votes = s.players.map(() => null)
    s.active = 0
    s.phase = 'decision'
  } else afterDecision(s)
}
export function resolveTrade(s: GameState, o: TradeOffer) {
  const a = s.players[o.from],
    b = s.players[o.to]
  if (s.table) {
    s.table.incoming[o.to]++
    s.table.trades++
  }
  a.stock[o.give] -= o.giveN
  b.stock[o.give] += o.giveN
  b.stock[o.take] -= o.takeN
  a.stock[o.take] += o.takeN
  record(s, a.id, 'trade', b.id + ':' + o.give + '>' + o.take)
  record(s, b.id, 'trade', a.id + ':' + o.take + '>' + o.give)
  log(s, a.name + ' und ' + b.name + ' schließen einen Handel ab.')
}
/** Nutzen eines Angebots für die empfangende Delegation (Regelversion 4). */
export function offerValue(s: GameState, o: TradeOffer, side: 'to' | 'from') {
  const x = s.players[side === 'to' ? o.to : o.from],
    other = s.players[side === 'to' ? o.from : o.to]
  const gain = side === 'to' ? { [o.give]: o.giveN } : { [o.take]: o.takeN },
    loss = side === 'to' ? { [o.take]: o.takeN } : { [o.give]: o.giveN }
  let v = stockDelta(s, x, gain, loss, x.bot ? botPriority[x.bot] : undefined)
  // Gegen eine klar führende Delegation wird vorsichtiger gehandelt.
  if (score(s, other) >= score(s, x) + 4) v -= 0.3
  return v
}
function respondV4(s: GameState, o: TradeOffer) {
  const b = s.players[o.to],
    need = acceptThreshold(s)
  if (circular(s, o.from, o.to, o.give, o.take)) {
    log(s, b.name + ' lehnt ein Rücktauschgeschäft ab.')
    return
  }
  if (offerValue(s, o, 'to') >= need) {
    resolveTrade(s, o)
    return
  }
  const options: TradeOffer[] = [
    { ...o, giveN: o.giveN + 1, counter: true },
    ...(o.takeN > 1 ? [{ ...o, takeN: o.takeN - 1, counter: true }] : []),
  ]
  const counter = options.find(
    (c) => !tradeError(s, c) && offerValue(s, c, 'to') >= need
  )
  if (counter) {
    s.offer = counter
    log(s, b.name + ' macht einen Gegenvorschlag.')
  } else log(s, b.name + ' lehnt das Angebot ab.')
}
function respond(s: GameState, o: TradeOffer) {
  if (s.v4) return respondV4(s, o)
  const b = s.players[o.to]
  const priority: Resource =
    b.bot === 'Sofia'
      ? 'wissen'
      : b.bot === 'Clara'
        ? 'diplomatie'
        : b.bot === 'Alexander'
          ? 'industrie'
          : 'kapital'
  const value = (r: Resource) =>
    1 + Math.max(0, 7 - b.stock[r]) * 0.09 + (r === priority ? 0.13 : 0)
  const ratio = (o.giveN * value(o.give)) / (o.takeN * value(o.take))
  if (
    ratio >=
    (s.config.mode === 'tutorial' || s.config.mode === 'learn' ? 0.1 : 0.93)
  ) {
    resolveTrade(s, o)
    return
  }
  const counter = { ...o, giveN: o.giveN + 1, counter: true }
  if (ratio >= 0.42 && !tradeError(s, counter)) {
    s.offer = counter
    log(s, b.name + ' macht einen Gegenvorschlag.')
  } else {
    log(s, b.name + ' lehnt das Angebot ab.')
    s.retry = !s.table && roundEvents(s).includes(7) && !s.extraUsed
  }
}
export function resolveProject(s: GameState, index: number) {
  const p = s.players[s.active],
    c = s.contributions[index]
  c.push(p.id)
  p.projectTurn.push(index)
  record(s, p.id, 'contribute', index)
  log(s, p.name + ' unterstützt das Projekt „' + projects[index].name + '“.')
  if (c.length === s.players.length) {
    for (const id of new Set(c)) record(s, id, 'project', index)
    if (
      !s.v4 ||
      s.v4.projectStability < balanceFor(s).project.stabilityPerRound
    ) {
      stability(s, balance.projectStability)
      if (s.v4) s.v4.projectStability++
      log(s, 'Projekt vollendet · ' + projects[index].name + ' · +1 Stabilität.')
    } else
      log(
        s,
        'Projekt vollendet · ' +
          projects[index].name +
          ' · Die Stabilität ist in dieser Runde bereits gestiegen.'
      )
  }
}
export function applyAction(s: GameState, a: GameAction): GameState {
  const error = validateAction(s, a)
  if (error) throw Error(error)
  const t: GameState = {
    ...structuredClone({ ...s, history: [], log: [] }),
    history: [...s.history, structuredClone(a)],
    log: [...s.log],
  }
  const p = t.players[t.active]
  switch (a.type) {
    case 'draft':
      office(p, a.city, true)
      t.draft++
      if (t.draft === 2 * t.players.length) {
        t.phase = t.table ? 'event' : 'missions'
        if (t.table) t.edition!.baseline = snapshot(t)
        t.active = 0
      } else
        t.active =
          t.draft < t.players.length
            ? t.draft
            : 2 * t.players.length - 1 - t.draft
      break
    case 'spin': {
      const id = rollSector(t, random(t))
      t.table!.sector = id
      t.table!.last[t.active] = id
      const sector = sectors[id]
      if ('resource' in sector) gain(t, p, sector.resource, 1)
      log(t, p.name + ' dreht den Europakompass · ' + sector.name + '.')
      break
    }
    case 'keep':
      t.players[0].missions = t.players[0].missions.filter(
        (i) => i !== a.discard
      )
      t.phase = 'event'
      break
    case 'next':
      if (t.phase === 'event') {
        resolveHistoricalEvent(t)
        const d = t.stability > 0 ? pendingDecision(t) : undefined
        if (d) {
          t.v4!.choice = { event: d.event, picks: t.players.map(() => null) }
          t.phase = 'choice'
          t.active = 0
        } else t.phase = 'income'
      } else if (t.phase === 'income') {
        collectIncome(t)
        t.turn = 0
        t.players.forEach((p) => (p.routeDiscount = false))
        startTurn(t)
      } else if (t.stability === 0 || t.round === totalRounds(t)) {
        t.phase = 'end'
      } else {
        const before = epoch(t)
        t.round++
        if (t.table) t.table.incoming.fill(0)
        if (t.v4) {
          t.v4.projectStability = 0
          // Der dynamische Markt kehrt jede Runde um eine Stufe zum Normalkurs zurück.
          t.v4.market = t.v4.market.map((m) => (m > 1 ? m - 1 : m < 1 ? m + 1 : m))
          grantCatchup(t, before)
        }
        t.phase = 'event'
        t.active = 0
        t.lastAnswer = ''
        if (t.edition) {
          t.edition.baseline = snapshot(t)
          t.edition.dynamic = null
        }
      }
      break
    case 'end':
      endTurn(t)
      break
    case 'vote':
      if (assembly(t)) {
        const program = assembly(t)!
        t.votes[t.active] = a.pay !== null
        if (++t.active >= t.players.length) {
          const passed = t.votes.filter(Boolean).length > t.players.length / 2
          if (passed) {
            t.votes.forEach((v, i) => {
              if (v)
                spend(t.players[i], { kapital: editionBalance.assemblyCost })
            })
            t.edition!.program = programs.indexOf(program)
            t.edition!.programRound = t.round + 1
          }
          log(t, program.name + (passed ? ' angenommen.' : ' abgelehnt.'))
          afterDecision(t)
        }
        break
      }
      if (a.pay) spend(p, { [a.pay]: balance.crisisCost })
      t.votes[t.active] = !!a.pay
      if (t.active + 1 < t.players.length) t.active++
      else {
        const yes = t.votes.filter(Boolean).length,
          ok = yes >= Math.ceil(t.players.length / 2)
        const delta = ok
          ? balance.fundGain
          : t.config.mode === 'standard' || yes === 0
            ? -1
            : t.v4
              ? -balanceFor(t).fund.failure
              : 0
        stability(t, delta)
        log(
          t,
          'Gemeinsame Entscheidung · ' +
            yes +
            ' Beiträge · Stabilität ' +
            (delta > 0 ? '+2' : delta < 0 ? '−1' : '±0') +
            '.'
        )
        afterDecision(t)
      }
      break
    case 'answer': {
      const q = questions[t.quizIndex]
      t.lastAnswer =
        a.choice === -1
          ? 'Frage übersprungen.'
          : a.choice === q.correct
            ? 'Richtig! Ein Wissen für deine Delegation.'
            : 'Richtige Antwort: ' + q.options[q.correct] + '.'
      if (a.choice === q.correct) gain(t, t.players[0], 'wissen', 1)
      for (const b of t.players.slice(1))
        if (random(t) < balance.quizChance[t.config.difficulty])
          gain(t, b, 'wissen', 1)
      finishRound(t)
      break
    }
    case 'decide': {
      const choice = t.v4!.choice!,
        d = decisionFor(choice.event)!,
        o = d.options[a.option]
      spend(p, o.cost)
      for (const r of resources) if (o.gain?.[r]) gain(t, p, r, o.gain[r]!)
      if (o.points) t.v4!.points.decisions[p.id] += o.points
      choice.picks[t.active] = a.option
      record(t, p.id, 'decision', choice.event + ':' + a.option)
      log(t, p.name + ' entscheidet: ' + o.label + '.')
      if (++t.active >= t.players.length) {
        d.options.forEach((x, i) => {
          if (
            x.stability &&
            choice.picks.filter((k) => k === i).length >=
              Math.ceil(t.players.length * x.stability)
          ) {
            stability(t, 1)
            log(t, d.title + ' · Europa gewinnt 1 Stabilität.')
          }
        })
        t.v4!.decided.push(choice.event)
        t.v4!.choice = null
        t.active = 0
        t.phase = 'income'
      }
      break
    }
    case 'reply':
      if (a.accept) resolveTrade(t, t.offer!)
      else {
        log(t, 'Das Handelsangebot wurde abgelehnt.')
        t.retry = !t.table && roundEvents(t).includes(7) && !t.extraUsed
      }
      t.offer = null
      break
    default: {
      const freeOffer = a.type === 'offer' && t.retry
      if (a.type === 'offer') {
        t.extraUsed = freeOffer
        t.retry = false
      }
      if (
        !freeOffer &&
        !(t.table && (a.type === 'market' || a.type === 'offer'))
      )
        t.ap--
      if (a.type === 'procure') {
        gain(t, p, a.resource, 1)
        log(t, p.name + ' beschafft 1 ' + labels[a.resource] + '.')
      }
      if (a.type !== 'offer') t.retry = false
      const paid = actionPrice(t, a)
      spend(p, paid.cost)
      if (
        t.v4 &&
        a.type === 'build' &&
        paid.modifiers.some((m) => m.name === 'Aufholhilfe')
      )
        t.v4.catchup[p.id] = 0
      if (t.edition) {
        t.edition.used[p.id].push(a.type)
        if (a.type === 'tech') {
          t.edition.tech[p.id].push(a.index)
          record(t, p.id, 'tech', a.index)
          log(t, p.name + ' erforscht ' + technologies[a.index].name + '.')
        }
      }
      if (a.type === 'route') {
        p.routes.push(a.route)
        p.routeDiscount = true
        const r = routeById.get(a.route)!
        record(t, p.id, 'route', a.route)
        if (r.sea) record(t, p.id, 'sea', a.route)
        log(t, p.name + ' verbindet ' + r.a + ' und ' + r.b + '.')
      }
      if (a.type === 'build') {
        const b = p.buildings.find((x) => x.city === a.city)
        if (a.kind === 'office') office(p, a.city, false)
        else if (a.kind === 'center') b!.level = 2
        else b!.extension = a.kind
        record(t, p.id, a.kind, a.city)
        log(
          t,
          p.name +
            ' errichtet ein Gebäude in ' +
            a.city +
            ' · ' +
            buildingNames[a.kind] +
            '.'
        )
      }
      if (a.type === 'project') resolveProject(t, a.index)
      if (a.type === 'special') {
        const x = specials[a.index]
        t.v4!.specials[a.index] = p.id
        t.v4!.points.specials[p.id] += x.points
        record(t, p.id, 'special', a.index)
        log(
          t,
          p.name + ' finanziert das Bauwerk ' + x.name + ' · +' + x.points + ' Europapunkte.'
        )
      }
      if (a.type === 'mission') {
        p.done.push(a.index)
        log(t, p.name + ' erfüllt „' + missions[a.index].title + '“.')
      }
      if (a.type === 'market') {
        p.stock[a.give] -= rate(t, a.take)
        p.stock[a.take]++
        if (t.v4?.modules.dynMarket) {
          const i = resources.indexOf(a.take)
          t.v4.market[i] = Math.min(2, t.v4.market[i] + 1)
        }
        log(t, p.name + ' tauscht am Markt gegen ' + labels[a.take] + '.')
      }
      if (a.type === 'offer') {
        const o: TradeOffer = {
          from: p.id,
          to: a.to,
          give: a.give,
          take: a.take,
          giveN: a.giveN,
          takeN: a.takeN,
          counter: false,
        }
        if (a.to === 0) t.offer = o
        else respond(t, o)
        if (freeOffer) t.retry = false
      }
      break
    }
  }
  if (autoMissions(t) && !['draft', 'missions', 'event'].includes(t.phase))
    for (const pl of t.players)
      for (const index of pl.missions) {
        const m = missionFor(t, index)
        if (!pl.done.includes(index) && m.test(t, pl)) {
          pl.done.push(index)
          log(t, pl.name + ' erreicht das Ziel „' + m.title + '“.')
        }
      }
  if (t.v4 && (a.type === 'build' || a.type === 'route')) checkRegions(t, p)
  if (t.v4) checkOrders(t)
  if (t.edition && t.phase === 'summary' && s.phase !== 'summary')
    t.series[t.series.length - 1] = t.players.map((pl) => score(t, pl))
  return t
}
export function getLegalActions(s: GameState): GameAction[] {
  if (s.phase !== 'turn' || s.offer) return []
  const p = s.players[s.active],
    net = network(p)
  if (s.table?.sector === null) return [{ type: 'spin' }]
  const list: GameAction[] = [{ type: 'end' }]
  if (s.table)
    for (const resource of resources) list.push({ type: 'procure', resource })
  for (const r of routesFor(s))
    if (net.has(r.a) || net.has(r.b)) list.push({ type: 'route', route: r.id })
  for (const city of net) {
    const own = p.buildings.some((b) => b.city === city)
    for (const kind of own
      ? (['center', 'research', 'culture'] as const)
      : (['office'] as const))
      list.push({ type: 'build', city, kind })
  }
  if (s.config.mode === 'strategy')
    technologiesFor(s).forEach((_, index) => list.push({ type: 'tech', index }))
  projects.forEach((_, index) => list.push({ type: 'project', index }))
  if (s.v4) for (const index of specialsOffered(s)) list.push({ type: 'special', index })
  if (!autoMissions(s))
    p.missions.forEach((index) => list.push({ type: 'mission', index }))
  for (const give of resources)
    for (const take of resources)
      if (give !== take) {
        list.push({ type: 'market', give, take })
        for (const other of s.players)
          if (other !== p)
            list.push({
              type: 'offer',
              to: other.id,
              give,
              take,
              giveN: 1,
              takeN: 1,
            })
      }
  return list.filter((a) => !validateAction(s, a))
}
const coreCache = new WeakMap<GameState, { key: string; value: boolean }>()
/** Gibt es ein bezahlbares Bau-, Verbindungs-, Projekt-, Bauwerks- oder Forschungsvorhaben? */
export function coreAvailable(s: GameState) {
  const p = s.players[s.active]
  const key = s.history.length + ':' + s.ap + ':' + JSON.stringify(p.stock)
  const hit = coreCache.get(s)
  if (hit && hit.key === key) return hit.value
  const net = network(p),
    list: GameAction[] = []
  for (const r of routesFor(s))
    if (net.has(r.a) || net.has(r.b)) list.push({ type: 'route', route: r.id })
  for (const city of net) {
    const own = p.buildings.some((b) => b.city === city)
    for (const kind of own
      ? (['center', 'research', 'culture'] as const)
      : (['office'] as const))
      list.push({ type: 'build', city, kind })
  }
  projects.forEach((_, index) => list.push({ type: 'project', index }))
  if (s.v4) for (const index of specialsOffered(s)) list.push({ type: 'special', index })
  if (s.config.mode === 'strategy')
    technologiesFor(s).forEach((_, index) => list.push({ type: 'tech', index }))
  const value = list.some((a) => !validateAction(s, a))
  coreCache.set(s, { key, value })
  return value
}
export function serializeGame(s: GameState) {
  return JSON.stringify({
    format: 'EUROPA',
    version: s.version,
    config: s.config,
    seed: s.seed,
    actions: s.history,
    state: s,
  })
}
function sameState(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(x).every((k) => Object.hasOwn(y, k) && sameState(x[k], y[k]))
  )
}
export function deserializeGame(text: string) {
  if (text.length > 2000000) throw Error('Datei ist zu groß.')
  const data = JSON.parse(text)
  if (
    !data ||
    data.format !== 'EUROPA' ||
    ![1, 2, 3, 4].includes(data.version) ||
    !Array.isArray(data.actions) ||
    data.actions.length > 1600
  )
    throw Error('Unbekannter oder beschädigter Spielstand.')
  let s = createGame(data.config, data.seed)
  if (data.version !== s.version)
    throw Error('Das Speicherformat passt nicht zur Regelversion.')
  for (const a of data.actions) s = applyAction(s, a)
  if (!sameState(s, data.state))
    throw Error('Der gespeicherte Zustand passt nicht zur Aktionshistorie.')
  return s
}
