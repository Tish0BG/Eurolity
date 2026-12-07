/**
 * EUROLITY 1.0 – Spielregeln (Regelversion 4, aufbauend auf Regelversion 3: exklusive Straßen, kein Gesamtzeitlimit,
 * Europapunkte aus Siedlungen, Spezialisierungen der Hauptstädte, Diplomatie als Handelswährung).
 * Die Engine ist rein und deterministisch: Gleicher Seed + gleiche Aktionen = gleiche Partie.
 * Die Oberfläche fragt hier nach, was erlaubt ist, und implementiert keine eigenen Regeln.
 */
import { BALANCE, RES, resName, stock, type Res, type SectorId, type Stock } from './balance'
import { capitalById, capitals, linkById, links, linksOf, otherEnd, type Link } from './map'
import { epochs } from '../content'
import { landmarkById, landmarks, type Landmark } from '../data/landmarks'
import { profileOf } from '../data/cityProfiles'
import {
  personalities,
  random,
  shuffle,
  type GameAction,
  type GameConfig,
  type GameState,
  type IncomeRow,
  type LogEntry,
  type PlayerState,
  type Settlement,
} from './model'

// ------------------------------------------------------------------ Ressourcen
export const total = (x: Stock) => x.K + x.I + x.W + x.D
export const canPay = (have: Stock, cost: Stock) => RES.every((r) => have[r] >= cost[r])
export function missing(have: Stock, cost: Stock): Stock {
  return stock({
    K: Math.max(0, cost.K - have.K),
    I: Math.max(0, cost.I - have.I),
    W: Math.max(0, cost.W - have.W),
    D: Math.max(0, cost.D - have.D),
  })
}
function pay(p: PlayerState, cost: Stock) {
  for (const r of RES) p.stock[r] -= cost[r]
}
function gain(p: PlayerState, g: Stock) {
  for (const r of RES) p.stock[r] += g[r]
}
/** „2 Industrie und 1 Diplomatie“ */
export function stockText(x: Stock, joiner = ' und ') {
  const parts = RES.filter((r) => x[r] > 0).map((r) => `${x[r]} ${resName[r]}`)
  if (parts.length <= 1) return parts.join('')
  return parts.slice(0, -1).join(', ') + joiner + parts[parts.length - 1]
}
export const missingText = (have: Stock, cost: Stock) => 'Dir fehlen ' + stockText(missing(have, cost)) + '.'
const validStock = (x: Stock) => RES.every((r) => Number.isInteger(x[r]) && x[r] >= 0)

// ------------------------------------------------------------------ Partie anlegen
const emptyStats = () => ({
  roads: 0,
  settlements: 0,
  upgrades: 0,
  correct: 0,
  answered: 0,
  trades: 0,
  robbed: 0,
  stolen: 0,
  sabotaged: 0,
  repaired: 0,
  lost: 0,
  skipped: 0,
  income: stock(),
})

export function createGame(config: GameConfig, seed: number): GameState {
  const n = config.players.length
  if (n < 4 || n > 6) throw new Error('EUROLITY wird mit vier bis sechs Delegationen gespielt.')
  const s: GameState = {
    format: 'EUROLITY',
    rules: 4,
    config,
    seed,
    rng: seed >>> 0 || 1,
    phase: 'setup',
    round: 1,
    pass: 1,
    turn: 0,
    order: [],
    slot: 0,
    active: 0,
    setupOrder: [],
    players: config.players.map((c, id) => ({
      id,
      name: c.name,
      color: c.color,
      avatar: c.avatar,
      ...(c.emblem !== undefined ? { emblem: c.emblem } : {}),
      bot: c.bot,
      personality: c.personality ?? personalities[id % personalities.length],
      stock: { ...BALANCE.start },
      points: 0,
      landmarks: [],
      start: null,
      stats: emptyStats(),
    })),
    settlements: {},
    roads: {},
    landmarks: {},
    question: null,
    usedQuestions: [],
    sector: null,
    spun: false,
    offer: null,
    clock: { played: 0, question: 0 },
    log: [],
    winners: [],
    series: [],
  }
  let first = Math.floor(random(s) * n)
  if (config.tutorial) {
    // Lernpartie: Der Mensch zieht zuerst und hat genug Vorrat, um jede Aktion einmal auszuprobieren.
    const human = s.players.findIndex((p) => !p.bot)
    if (human >= 0) {
      first = human
      s.players[human].stock = stock({ K: 9, I: 8, W: 8, D: 4 })
    }
  }
  s.order = Array.from({ length: n }, (_, i) => (first + i) % n)
  // Wer zuletzt zieht, wählt die Startstadt zuerst.
  s.setupOrder = [...s.order].reverse()
  s.active = s.setupOrder[0]
  return s
}

// ------------------------------------------------------------------ Abfragen
export const settlementsOf = (s: GameState, p: number) =>
  Object.entries(s.settlements)
    .filter(([, x]) => x.owner === p)
    .map(([city]) => city)
export const roadsOf = (s: GameState, p: number) =>
  Object.entries(s.roads)
    .filter(([, owner]) => owner === p)
    .map(([id]) => id)
/** Besitzer einer Verbindung oder null, wenn sie noch frei ist. */
export const roadOwner = (s: GameState, link: string): number | null => s.roads[link] ?? null

/**
 * Erreichbares Netz einer Delegation (Regelversion 2).
 * Ausgangspunkt sind die eigenen Siedlungen. Weiter geht es nur über eigene Straßen.
 * Freie Hauptstädte am Ende eigener Straßen gehören zum Netz; von dort darf weitergebaut werden.
 * Fremd besetzte Hauptstädte sind kein Durchgang: Das Netz endet dort.
 * Eigene Straßen ohne Verbindung zu einer eigenen Siedlung bleiben Eigentum, erweitern das Netz aber nicht.
 */
export function network(s: GameState, p: number) {
  const own = new Set(settlementsOf(s, p))
  const out = new Set(own)
  const queue = [...own]
  const mine = roadsOf(s, p).map((id) => linkById.get(id)!)
  while (queue.length) {
    const city = queue.shift()!
    for (const l of mine) {
      if (l.a !== city && l.b !== city) continue
      const next = otherEnd(l, city)
      if (out.has(next)) continue
      const x = s.settlements[next]
      if (x && x.owner !== p) continue // fremde Hauptstadt: kein Durchgang
      out.add(next)
      queue.push(next)
    }
  }
  return out
}
/** Freie Hauptstädte, die die Delegation über ihr eigenes Netz erreicht (dort darf sie siedeln). */
export const reachableFree = (s: GameState, p: number) => [...network(s, p)].filter((c) => !s.settlements[c])
/** Straßen, die die Delegation jetzt bauen dürfte (ohne Kostenprüfung). */
export function buildableRoads(s: GameState, p: number) {
  const net = network(s, p)
  return links.filter((l) => s.roads[l.id] === undefined && (net.has(l.a) || net.has(l.b)))
}
export const roadCost = (l: Link) => (l.kind === 'hard' ? BALANCE.cost.roadHard : BALANCE.cost.road)
export const upgradeCost = (_level?: number) => BALANCE.cost.upgrade
export const landmarkCost = (l: Landmark) => BALANCE.landmark[l.size].cost
export const landmarkPoints = (l: Landmark) => BALANCE.landmark[l.size].points
export const landmarkMinLevel = (l: Landmark) => BALANCE.landmark[l.size].minLevel
export const currentEpoch = (s: GameState) => epochs[Math.min(4, Math.max(0, s.round - 1))]
/** Ist das Bauwerk in der laufenden Epoche schon vorhanden? */
export const landmarkUnlocked = (s: GameState, l: Landmark) => l.year <= currentEpoch(s).period.to
export function unlockEpoch(l: Landmark) {
  const i = epochs.findIndex((e) => l.year <= e.period.to)
  return i < 0 ? 5 : i + 1
}

export function incomeRows(s: GameState, p: number, pass = s.pass): IncomeRow[] {
  const P = BALANCE.production
  return settlementsOf(s, p).map((city) => {
    const x = s.settlements[city]
    const prof = profileOf(city)
    // In der zweiten Runde einer Epoche zahlt jede Siedlung nur ihre Spezialisierung
    const base = pass === 1 || P.secondPassBase ? P.base : 0
    const row: IncomeRow = { city, K: base, I: base, W: base, notes: [] }
    const bonus = prof.bonus + (x.level >= 2 ? P.levelBonus : 0)
    row[prof.spec] += bonus
    row.notes.push(`${prof.reason}: +${bonus} ${resName[prof.spec]}`)
    return row
  })
}
/** Europapunkte einer Siedlung: Stufe 1 = 1, Stufe 2 = 2; die Startstadt zählt einen Punkt weniger. */
export function settlementPoints(s: GameState, city: string) {
  const x = s.settlements[city]
  if (!x) return 0
  const B = BALANCE.settlementPoints
  return Math.max(0, x.level * B.perLevel - (s.players[x.owner].start === city ? B.startMalus : 0))
}
/** Europapunkte aus Sehenswürdigkeiten */
export const landmarkPointsOf = (s: GameState, p: number) =>
  s.players[p].landmarks.reduce((a, id) => { const l = landmarkById(id); return a + (l ? landmarkPoints(l) : 0) }, 0)
/** Gesamte Europapunkte: Sehenswürdigkeiten plus Siedlungen. */
export const pointsOf = (s: GameState, p: number) =>
  landmarkPointsOf(s, p) + settlementsOf(s, p).reduce((a, c) => a + settlementPoints(s, c), 0)
function updatePoints(s: GameState) {
  for (const pl of s.players) pl.points = pointsOf(s, pl.id)
}
/** Kurs der Bank für eine Ressource oder null, wenn sie dort nicht getauscht werden kann. */
export function marketRate(s: GameState, p: number, give: Res): number | null {
  if (give === 'D') return BALANCE.market.diplomacyRate
  return settlementsOf(s, p).length >= BALANCE.market.minSettlements ? BALANCE.market.rate : null
}
/** Diplomatie-Gebühr eines Handelsangebots: 1 je Ressource, die die anbietende Delegation erhält. */
export const tradeFee = (get: Stock) => total(get) * BALANCE.tradeFee
export function incomeOf(s: GameState, p: number, pass = s.pass): Stock {
  const out = stock()
  for (const r of incomeRows(s, p, pass)) {
    out.K += r.K
    out.I += r.I
    out.W += r.W
  }
  return out
}
/** Einnahmen im nächsten eigenen Zug (in der zweiten Runde einer Epoche nur die Spezialisierung). */
export function nextIncome(s: GameState, p: number): Stock {
  const done = s.phase !== 'epoch' && s.phase !== 'setup' && s.order.indexOf(p) <= s.slot
  const pass = !done ? s.pass : s.pass < BALANCE.passes ? s.pass + 1 : 1
  return incomeOf(s, p, pass)
}

/**
 * Reparatur nach Sabotage: 2 Ressourcen, bevorzugt 1 Kapital und 1 Industrie (nie Diplomatie).
 * Fehlt davon etwas, wird der Rest automatisch aus den größten Vorräten bezahlt.
 * null = die Delegation besitzt weniger als 2 Kapital, Industrie und Wissen und verliert die Siedlung.
 */
export function repairPayment(have: Stock): Stock | null {
  const want = BALANCE.compass.repair
  const amount = total(want)
  const usable: Res[] = ['K', 'I', 'W']
  if (usable.reduce((a, r) => a + have[r], 0) < amount) return null
  const pay = stock()
  for (const r of usable) pay[r] = Math.min(have[r], want[r])
  let left = amount - total(pay)
  while (left > 0) {
    const r = [...usable].sort((a, b) => have[b] - pay[b] - (have[a] - pay[a]))[0]
    pay[r]++
    left--
  }
  return pay
}

/** Gültige Sabotageziele: fremde Siedlungen, aber nie die letzte Siedlung einer Delegation. */
export function sabotageTargets(s: GameState, p: number) {
  return Object.entries(s.settlements)
    .filter(([, x]) => x.owner !== p && settlementsOf(s, x.owner).length > 1 && notBehind(s, x.owner, p))
    .map(([city]) => city)
}
/** Raub und Sabotage treffen nur Delegationen mit mindestens so vielen Europapunkten (Aufholregel). */
function notBehind(s: GameState, target: number, p: number) {
  return !BALANCE.compass.onlyAhead || pointsOf(s, target) >= pointsOf(s, p)
}
/** Raubbare Ressourcen: Kapital, Industrie und Wissen (Diplomatie gibt es nur für richtige Antworten). */
const robbable = (x: Stock) => x.K + x.I + x.W
export const robTargets = (s: GameState, p: number) =>
  s.players.filter((x) => x.id !== p && robbable(x.stock) > 0 && notBehind(s, x.id, p)).map((x) => x.id)

/** Darf diese Hauptstadt als Startstadt gewählt werden? */
function startAllowed(s: GameState, city: string) {
  if (s.settlements[city]) return false
  const neighbourStart = linksOf(city).some((l) => s.settlements[otherEnd(l, city)])
  if (!neighbourStart) return true
  // Notfall: Wenn keine Stadt ohne Nachbarstart mehr frei ist, ist jede freie Stadt erlaubt.
  return !capitals.some((c) => !s.settlements[c.id] && !linksOf(c.id).some((l) => s.settlements[otherEnd(l, c.id)]))
}

/** Wer muss als Nächstes handeln? */
export function actorOf(s: GameState, a?: GameAction): number | null {
  if (a?.type === 'answer') return a.player
  if (a?.type === 'ack' || a?.type === 'tick' || a?.type === 'showQuestion') return null
  if (s.phase === 'setup') return s.setupOrder[s.slot]
  if (s.offer) return s.offer.counter ? s.offer.from : s.offer.to
  if (s.phase === 'end') return null
  return s.active
}

// ------------------------------------------------------------------ Validierung
const ok = null
export function validateAction(s: GameState, a: GameAction): string | null {
  if (a.ms !== undefined && !(a.ms >= 0 && Number.isFinite(a.ms))) return 'Ungültige Zeitangabe.'
  if (s.phase === 'end' && a.type !== 'tick') return 'Die Partie ist beendet.'
  const timed = s.config.timed !== false && !s.config.tutorial
  const secs = (a.ms ?? 0) / 1000
  const p = actorOf(s, a)
  const me = p === null ? null : s.players[p]

  switch (a.type) {
    case 'tick':
      return ok
    case 'ack':
      return s.phase === 'epoch' || s.phase === 'questionResult' ? ok : 'Gerade gibt es nichts zu bestätigen.'
    case 'pick': {
      if (s.phase !== 'setup') return 'Die Startstädte sind bereits gewählt.'
      const c = capitalById.get(a.city)
      if (!c) return 'Diese Hauptstadt gibt es nicht.'
      if (s.settlements[a.city]) return `${c.name} ist bereits besetzt.`
      if (!startAllowed(s, a.city)) return `${c.name} grenzt direkt an eine andere Startstadt. Wähle eine Stadt mit etwas Abstand.`
      return ok
    }
    case 'answer': {
      if (s.phase !== 'question' || !s.question) return 'Gerade läuft keine Frage.'
      if (!s.players[a.player] || s.players[a.player].bot) return 'Diese Delegation kann hier nicht antworten.'
      if (s.question.answers[a.player] !== null) return 'Du hast bereits geantwortet.'
      if (!Number.isInteger(a.option) || a.option < -1 || a.option > 3) return 'Ungültige Antwort.'
      if (timed && a.option >= 0 && s.question.shown && s.clock.question + secs > s.question.limit + BALANCE.time.grace)
        return 'Die Zeit für diese Frage ist abgelaufen.'
      return ok
    }
    case 'showQuestion':
      return s.phase === 'question' && s.question && !s.question.shown ? ok : 'Gerade wird keine neue Frage aufgedeckt.'
  }

  if (s.phase === 'setup' || s.phase === 'epoch' || s.phase === 'question' || s.phase === 'questionResult')
    return 'Warte, bis die Frage und ihre Auswertung abgeschlossen sind.'

  if (a.type === 'reply' || a.type === 'counter') {
    if (!s.offer) return 'Es liegt kein Handelsangebot vor.'
    if (a.type === 'counter') {
      if (s.offer.counter) return 'Auf einen Gegenvorschlag folgt kein weiterer Gegenvorschlag.'
      if (!validStock(a.give) || !validStock(a.get) || total(a.give) < 1 || total(a.get) < 1)
        return 'Ein Gegenvorschlag braucht auf beiden Seiten mindestens eine Ressource.'
      if (a.give.D > 0 || a.get.D > 0) return 'Diplomatie ist keine Handelsware. Sie bezahlt die Handelsgebühr.'
      if (!canPay(s.players[s.offer.from].stock, a.give)) return 'Die andere Seite besitzt diese Ressourcen nicht.'
      if (!canPay(s.players[s.offer.to].stock, a.get)) return 'Du besitzt diese Ressourcen nicht.'
      if (s.players[s.offer.from].stock.D < tradeFee(a.get))
        return `${s.players[s.offer.from].name} hat nicht genug Diplomatie für diesen Gegenvorschlag (${tradeFee(a.get)} nötig).`
    }
    if (a.type === 'reply' && a.accept) {
      if (!canPay(s.players[s.offer.from].stock, s.offer.give) || !canPay(s.players[s.offer.to].stock, s.offer.get))
        return 'Eine Seite besitzt die angebotenen Ressourcen nicht mehr.'
      if (s.players[s.offer.from].stock.D < tradeFee(s.offer.get)) return 'Die Diplomatie für die Handelsgebühr fehlt.'
    }
    return ok
  }
  if (s.offer) return 'Zuerst muss das offene Handelsangebot beantwortet werden.'
  if (!me) return 'Gerade ist niemand am Zug.'

  if (s.phase === 'compass') return a.type === 'spin' ? ok : 'Drehe zuerst den Europakompass.'
  if (a.type === 'spin') return 'Du hast den Europakompass in diesem Zug schon gedreht.'

  if (s.phase === 'effect') {
    switch (a.type) {
      case 'skip':
        return ok
      case 'choose':
        if (s.sector !== 'wahl') return 'Gerade ist keine freie Wahl offen.'
        return a.res === 'D' || !RES.includes(a.res) ? 'Wähle Kapital, Industrie oder Wissen.' : ok
      case 'rob': {
        if (s.sector !== 'raub') return 'Gerade ist kein Ressourcenraub offen.'
        const t = s.players[a.target]
        if (!t || t.id === me.id) return 'Wähle eine andere Delegation.'
        if (!validStock(a.take)) return 'Ungültige Auswahl.'
        if (a.take.D > 0) return 'Diplomatie kann nicht geraubt werden.'
        if (total(a.take) > BALANCE.compass.robMax) return `Du darfst höchstens ${BALANCE.compass.robMax} Ressourcen nehmen.`
        if (total(a.take) < Math.min(1, robbable(t.stock))) return 'Wähle mindestens eine Ressource.'
        if (!canPay(t.stock, a.take)) return `${t.name} besitzt diese Ressourcen nicht.`
        return ok
      }
      case 'sabotage': {
        if (s.sector !== 'sabotage') return 'Gerade ist keine Sabotage offen.'
        const x = s.settlements[a.city]
        if (!x || x.owner === me.id) return 'Wähle eine gegnerische Siedlung.'
        if (settlementsOf(s, x.owner).length <= 1) return 'Die letzte Siedlung einer Delegation ist geschützt.'
        return ok
      }
      default:
        return 'Führe zuerst den Effekt des Europakompasses aus.'
    }
  }
  if (s.phase !== 'actions') return 'Diese Aktion ist gerade nicht möglich.'

  switch (a.type) {
    case 'end':
      return ok
    case 'road': {
      const l = linkById.get(a.link)
      if (!l) return 'Diese Verbindung gibt es nicht.'
      const owner = s.roads[l.id]
      if (owner === me.id) return 'Diese Straße gehört dir bereits.'
      if (owner !== undefined) return `Diese Straße gehört ${s.players[owner].name}.`
      const net = network(s, me.id)
      if (!net.has(l.a) && !net.has(l.b)) {
        const foreignEnd = [l.a, l.b].find((c) => s.settlements[c] && s.settlements[c].owner !== me.id)
        return foreignEnd && roadsOf(s, me.id).some((id) => [linkById.get(id)!.a, linkById.get(id)!.b].includes(foreignEnd))
          ? `${capitalById.get(foreignEnd)!.name} gehört ${s.players[s.settlements[foreignEnd].owner].name}. Fremde Hauptstädte sind kein Durchgang für dein Netz.`
          : 'Die Straße muss an dein Netz anschließen: an eine eigene Siedlung oder eine eigene Straße, die mit einer eigenen Siedlung verbunden ist.'
      }
      const cost = roadCost(l)
      return canPay(me.stock, cost) ? ok : missingText(me.stock, cost)
    }
    case 'settle': {
      const c = capitalById.get(a.city)
      if (!c) return 'Diese Hauptstadt gibt es nicht.'
      if (s.settlements[a.city]) {
        const o = s.settlements[a.city].owner
        return o === me.id ? `${c.name} gehört dir bereits.` : `${c.name} gehört bereits ${s.players[o].name}.`
      }
      if (!network(s, me.id).has(a.city))
        return roadsOf(s, me.id).some((id) => [linkById.get(id)!.a, linkById.get(id)!.b].includes(a.city))
          ? `Deine Straße nach ${c.name} ist nicht mit einer deiner Siedlungen verbunden.`
          : `Du benötigst eine eigene freie Verbindung zu ${c.name}.`
      return canPay(me.stock, BALANCE.cost.settle) ? ok : missingText(me.stock, BALANCE.cost.settle)
    }
    case 'upgrade': {
      const x = s.settlements[a.city]
      if (!x || x.owner !== me.id) return 'Du kannst nur eigene Siedlungen entwickeln.'
      if (x.level >= 2) return 'Diese Siedlung ist bereits zur Stadt ausgebaut.'
      const cost = upgradeCost(x.level)
      return canPay(me.stock, cost) ? ok : missingText(me.stock, cost)
    }
    case 'invest': {
      const l = landmarkById(a.landmark)
      if (!l) return 'Diese Sehenswürdigkeit gibt es nicht.'
      if (s.landmarks[l.id] !== undefined) return `${l.name} wurde bereits errichtet.`
      const x = s.settlements[l.city]
      if (!x || x.owner !== me.id) return `Du brauchst eine eigene Siedlung in ${capitalById.get(l.city)?.name}.`
      if (!landmarkUnlocked(s, l)) return `${l.name} ist erst ab Epoche ${unlockEpoch(l)} verfügbar.`
      const need = landmarkMinLevel(l)
      if (x.level < need) return `Dafür muss ${capitalById.get(l.city)?.name} zur Stadt (Stufe 2) ausgebaut sein.`
      const cost = landmarkCost(l)
      return canPay(me.stock, cost) ? ok : missingText(me.stock, cost)
    }
    case 'offer': {
      const t = s.players[a.to]
      if (!t || t.id === me.id) return 'Wähle einen Handelspartner.'
      if (!validStock(a.give) || !validStock(a.get) || total(a.give) < 1 || total(a.get) < 1)
        return 'Ein Angebot braucht auf beiden Seiten mindestens eine Ressource.'
      if (a.give.D > 0 || a.get.D > 0) return 'Diplomatie ist keine Handelsware. Sie bezahlt die Handelsgebühr.'
      if (!canPay(me.stock, a.give)) return 'Du kannst nur Ressourcen anbieten, die du besitzt.'
      if (!canPay(t.stock, a.get)) return `${t.name} besitzt diese Ressourcen nicht.`
      if (me.stock.D < tradeFee(a.get))
        return `Für dieses Angebot brauchst du ${tradeFee(a.get)} Diplomatie (1 je Ressource, die du bekommst).`
      return ok
    }
    case 'market': {
      if (!RES.includes(a.give) || !RES.includes(a.get)) return 'Ungültige Ressource.'
      if (a.give === a.get) return 'Wähle zwei verschiedene Ressourcen.'
      if (a.get === 'D') return 'Diplomatie gibt es nicht in der Bank. Du erhältst sie nur für richtige Antworten.'
      const rate = marketRate(s, me.id, a.give)
      if (rate === null)
        return `${resName[a.give]} tauscht die Bank erst ab ${BALANCE.market.minSettlements} eigenen Siedlungen (${BALANCE.market.rate}:1). Diplomatie geht immer (${BALANCE.market.diplomacyRate}:1).`
      return me.stock[a.give] >= rate ? ok : `Du brauchst ${rate} ${resName[a.give]} für die Bank.`
    }
  }
  return 'Diese Aktion ist gerade nicht möglich.'
}

// ------------------------------------------------------------------ Ablauf
function startTurn(s: GameState) {
  s.turn++
  const p = s.order[s.slot]
  s.active = p
  s.spun = false
  s.sector = null
  s.offer = null
  s.clock.question = 0
  s.log.push({ kind: 'turn', p, round: s.round, pass: s.pass })
  // Einnahmen nur zu Beginn des eigenen Zuges
  const rows = incomeRows(s, p)
  const got = incomeOf(s, p)
  gain(s.players[p], got)
  for (const r of RES) s.players[p].stats.income[r] += got[r]
  s.log.push({ kind: 'income', p, rows, total: got })
  openQuestion(s)
}

function openQuestion(s: GameState) {
  const epoch = currentEpoch(s)
  let pool = epoch.questions.filter((q) => !s.usedQuestions.includes(q.id))
  if (!pool.length) pool = epoch.questions
  const q = pool[Math.floor(random(s) * pool.length)]
  const rate = BALANCE.knowledge[s.config.difficulty]
  const order = shuffle(s, [0, 1, 2, 3])
  const correctPos = order.indexOf(q.correctAnswerIndex)
  const answers: (number | null)[] = []
  const botDelay: number[] = []
  for (const p of s.players) {
    if (!p.bot) {
      answers.push(null)
      botDelay.push(0)
      continue
    }
    const right = random(s) < rate
    const wrong = [0, 1, 2, 3].filter((i) => i !== correctPos)
    answers.push(right ? correctPos : wrong[Math.floor(random(s) * wrong.length)])
    botDelay.push(Math.round(1200 + random(s) * 4300))
  }
  s.question = {
    id: q.id,
    epoch: s.round - 1,
    answers,
    botDelay,
    order,
    limit: BALANCE.question.seconds,
    shown: false,
    correct: correctPos,
    closed: false,
  }
  s.usedQuestions.push(q.id)
  s.phase = 'question'
  if (answers.every((x) => x !== null)) closeQuestion(s)
}

function closeQuestion(s: GameState) {
  const q = s.question!
  q.closed = true
  const correct: number[] = []
  q.answers.forEach((ans, p) => {
    const pl = s.players[p]
    if (ans !== null && ans >= 0) pl.stats.answered++
    if (ans === q.correct) {
      pl.stock.D += BALANCE.question.reward
      pl.stats.correct++
      correct.push(p)
    }
  })
  s.log.push({ kind: 'question', id: q.id, correct, answers: q.answers.map((x) => x ?? -1) })
  s.phase = 'questionResult'
}

export function compassWeights() {
  return BALANCE.compass.sectors.map((x) => x.weight)
}
function rollSector(s: GameState): { sector: SectorId; angle: number } {
  if (s.config.testSector && !s.players[s.active].bot) {
    random(s)
    return { sector: s.config.testSector, angle: 0.5 }
  }
  // Lernpartie: nur Bonusfelder, damit niemand beraubt wird oder aussetzt; der Mensch erhält Kapital.
  if (s.config.tutorial) {
    const v = random(s)
    if (!s.players[s.active].bot) return { sector: 'kapital', angle: 0.3 + v * 0.4 }
    const ids: SectorId[] = ['kapital', 'industrie', 'wissen', 'wahl']
    return { sector: ids[Math.floor(v * ids.length)], angle: 0.5 }
  }
  const sectors = BALANCE.compass.sectors
  const sum = sectors.reduce((a, b) => a + b.weight, 0)
  let v = random(s) * sum
  for (const x of sectors) {
    if (v < x.weight) return { sector: x.id, angle: v / x.weight }
    v -= x.weight
  }
  return { sector: sectors[0].id, angle: 0.5 }
}

function spin(s: GameState) {
  const p = s.active
  const me = s.players[p]
  const { sector, angle } = rollSector(s)
  s.sector = sector
  s.spun = true
  s.log.push({ kind: 'spin', p, sector, angle })
  const b = BALANCE.compass.bonus
  switch (sector) {
    case 'kapital':
    case 'industrie':
    case 'wissen': {
      const res: Res = sector === 'kapital' ? 'K' : sector === 'industrie' ? 'I' : 'W'
      const g = stock({ [res]: b[sector] })
      gain(me, g)
      s.log.push({ kind: 'bonus', p, gain: g })
      s.phase = 'actions'
      return
    }
    case 'wahl':
      s.phase = 'effect'
      return
    case 'raub':
      if (robTargets(s, p).length) s.phase = 'effect'
      else {
        s.log.push({ kind: 'noTarget', p, sector })
        s.phase = 'actions'
      }
      return
    case 'sabotage':
      if (sabotageTargets(s, p).length) s.phase = 'effect'
      else {
        s.log.push({ kind: 'noTarget', p, sector })
        s.phase = 'actions'
      }
      return
    case 'aussetzen':
      // Der Zug endet erst, wenn das Ergebnis gezeigt und bestätigt ist (Aktion 'skip').
      me.stats.skipped++
      s.log.push({ kind: 'skipTurn', p })
      s.phase = 'effect'
      return
  }
}

function finishTurn(s: GameState) {
  s.log.push({ kind: 'end', p: s.active })
  s.offer = null
  s.sector = null
  s.slot++
  if (s.slot < s.order.length) return startTurn(s)
  // Der Startspieler wechselt jede Runde um einen Platz.
  const n = s.players.length
  s.order = s.order.map((p) => (p + 1) % n)
  s.slot = 0
  if (s.pass < BALANCE.passes) {
    // Zweite Runde derselben Epoche: gleiche Fragen-Epoche, jede Delegation ist noch einmal am Zug.
    s.pass++
    s.log.push({ kind: 'pass', round: s.round, pass: s.pass })
    return startTurn(s)
  }
  s.series.push(s.players.map((p) => p.points))
  if (s.round >= BALANCE.rounds) return endGame(s)
  s.round++
  s.pass = 1
  s.phase = 'epoch'
  s.log.push({ kind: 'epoch', round: s.round })
}

function endGame(s: GameState) {
  s.phase = 'end'
  s.offer = null
  const best = Math.max(...s.players.map((p) => p.points))
  let top = s.players.filter((p) => p.points === best)
  const most = Math.max(...top.map((p) => p.landmarks.length))
  top = top.filter((p) => p.landmarks.length === most)
  s.winners = top.map((p) => p.id)
  s.log.push({ kind: 'gameEnd', winners: s.winners })
}

// ------------------------------------------------------------------ Aktionen anwenden
export function applyAction(state: GameState, a: GameAction): GameState {
  const problem = validateAction(state, a)
  if (problem) throw new Error(problem)
  const s: GameState = structuredClone(state)
  const secs = (a.ms ?? 0) / 1000
  s.clock.played += secs
  if (s.phase === 'question' && s.question?.shown) s.clock.question += secs
  const p = actorOf(s, a)
  const me = p === null ? null : s.players[p]

  switch (a.type) {
    case 'tick':
      break
    case 'showQuestion':
      s.question!.shown = true
      s.clock.question = 0
      break
    case 'pick': {
      const pl = s.players[s.setupOrder[s.slot]]
      s.settlements[a.city] = { owner: pl.id, level: 1 }
      pl.start = a.city
      pl.stats.settlements++
      s.log.push({ kind: 'pick', p: pl.id, city: a.city })
      s.slot++
      if (s.slot < s.setupOrder.length) s.active = s.setupOrder[s.slot]
      else {
        s.slot = 0
        s.phase = 'epoch'
        s.log.push({ kind: 'epoch', round: 1 })
      }
      break
    }
    case 'ack':
      if (s.phase === 'epoch') startTurn(s)
      else s.phase = 'compass'
      break
    case 'answer':
      s.question!.answers[a.player] = a.option
      if (s.question!.answers.every((x) => x !== null)) closeQuestion(s)
      break
    case 'spin':
      spin(s)
      break
    case 'skip':
      if (s.sector === 'aussetzen') finishTurn(s)
      else s.phase = 'actions'
      break
    case 'choose': {
      const g = stock({ [a.res]: BALANCE.compass.bonus.wahl })
      gain(me!, g)
      s.log.push({ kind: 'bonus', p: me!.id, gain: g })
      s.phase = 'actions'
      break
    }
    case 'rob': {
      const t = s.players[a.target]
      pay(t, a.take)
      gain(me!, a.take)
      me!.stats.robbed += total(a.take)
      t.stats.stolen += total(a.take)
      s.log.push({ kind: 'rob', p: me!.id, target: t.id, take: a.take })
      s.phase = 'actions'
      break
    }
    case 'sabotage': {
      const x = s.settlements[a.city]
      const owner = s.players[x.owner]
      const cost = repairPayment(owner.stock) ?? stock()
      const repaired = total(cost) > 0
      me!.stats.sabotaged++
      if (repaired) {
        pay(owner, cost)
        owner.stats.repaired++
      } else {
        delete s.settlements[a.city]
        owner.stats.lost++
        updatePoints(s)
      }
      s.log.push({ kind: 'sabotage', p: me!.id, target: owner.id, city: a.city, repaired, cost })
      s.phase = 'actions'
      break
    }
    case 'road': {
      const l = linkById.get(a.link)!
      pay(me!, roadCost(l))
      s.roads[l.id] = me!.id
      me!.stats.roads++
      s.log.push({ kind: 'road', p: me!.id, link: l.id })
      break
    }
    case 'settle':
      pay(me!, BALANCE.cost.settle)
      s.settlements[a.city] = { owner: me!.id, level: 1 } satisfies Settlement
      me!.stats.settlements++
      updatePoints(s)
      s.log.push({ kind: 'settle', p: me!.id, city: a.city })
      break
    case 'upgrade': {
      const x = s.settlements[a.city]
      pay(me!, upgradeCost(x.level))
      x.level = 2
      me!.stats.upgrades++
      updatePoints(s)
      s.log.push({ kind: 'upgrade', p: me!.id, city: a.city, level: x.level })
      break
    }
    case 'invest': {
      const l = landmarkById(a.landmark)!
      pay(me!, landmarkCost(l))
      s.landmarks[l.id] = me!.id
      me!.landmarks.push(l.id)
      updatePoints(s)
      s.log.push({ kind: 'invest', p: me!.id, landmark: l.id, points: landmarkPoints(l) })
      break
    }
    case 'offer':
      s.offer = { from: me!.id, to: a.to, give: a.give, get: a.get, counter: false }
      s.log.push({ kind: 'offer', from: me!.id, to: a.to, give: a.give, get: a.get, counter: false })
      break
    case 'counter': {
      const o = s.offer!
      s.offer = { ...o, give: a.give, get: a.get, counter: true }
      s.log.push({ kind: 'offer', from: o.from, to: o.to, give: a.give, get: a.get, counter: true })
      break
    }
    case 'reply': {
      const o = s.offer!
      if (a.accept) {
        const from = s.players[o.from],
          to = s.players[o.to]
        pay(from, o.give)
        gain(to, o.give)
        pay(to, o.get)
        gain(from, o.get)
        const fee = tradeFee(o.get)
        from.stock.D -= fee
        from.stats.trades++
        to.stats.trades++
        s.log.push({ kind: 'trade', from: o.from, to: o.to, give: o.give, get: o.get, fee })
      } else s.log.push({ kind: 'decline', by: p! })
      s.offer = null
      break
    }
    case 'market': {
      const rate = marketRate(s, me!.id, a.give)!
      me!.stock[a.give] -= rate
      me!.stock[a.get] += 1
      s.log.push({ kind: 'market', p: me!.id, give: a.give, get: a.get, amount: rate })
      break
    }
    case 'end':
      finishTurn(s)
      break
  }
  return s
}

// ------------------------------------------------------------------ Erlaubte Aktionen
/** Alle konkreten erlaubten Aktionen (ohne frei zusammengestellte Handelsangebote und Raubkombinationen). */
export function getLegalActions(s: GameState): GameAction[] {
  const out: GameAction[] = []
  const add = (a: GameAction) => {
    if (!validateAction(s, a)) out.push(a)
  }
  const p = actorOf(s)
  switch (s.phase) {
    case 'setup':
      capitals.forEach((c) => add({ type: 'pick', city: c.id }))
      return out
    case 'epoch':
    case 'questionResult':
      return [{ type: 'ack' }]
    case 'question':
      if (!s.question!.shown) return [{ type: 'showQuestion' }]
      s.players.forEach((pl, i) => {
        if (!pl.bot && s.question!.answers[i] === null) for (let o = -1; o < 4; o++) add({ type: 'answer', player: i, option: o })
      })
      return out
    case 'compass':
      return [{ type: 'spin' }]
    case 'effect':
      add({ type: 'skip' })
      if (s.sector === 'wahl') (['K', 'I', 'W'] as Res[]).forEach((res) => add({ type: 'choose', res }))
      if (s.sector === 'sabotage') sabotageTargets(s, s.active).forEach((city) => add({ type: 'sabotage', city }))
      return out
    case 'actions':
      if (s.offer) {
        add({ type: 'reply', accept: true })
        add({ type: 'reply', accept: false })
        return out
      }
      add({ type: 'end' })
      if (p === null) return out
      links.forEach((l) => add({ type: 'road', link: l.id }))
      capitals.forEach((c) => {
        add({ type: 'settle', city: c.id })
        add({ type: 'upgrade', city: c.id })
      })
      landmarks.forEach((l) => add({ type: 'invest', landmark: l.id }))
      for (const g of RES) for (const t of ['K', 'I', 'W'] as Res[]) add({ type: 'market', give: g, get: t })
      return out
  }
  return out
}

// ------------------------------------------------------------------ Speichern und Laden
export interface SaveFile {
  format: 'EUROLITY'
  rules: 4
  config: GameConfig
  seed: number
  actions: GameAction[]
  state: GameState
}
export function serializeGame(state: GameState, actions: GameAction[]) {
  const save: SaveFile = { format: 'EUROLITY', rules: 4, config: state.config, seed: state.seed, actions, state }
  return JSON.stringify(save)
}
/** Lädt einen Spielstand und prüft ihn durch Wiederholung aller Aktionen. */
export function deserializeGame(json: string): { state: GameState; actions: GameAction[] } {
  let data: Omit<SaveFile, "format"> & { format?: string }
  try {
    data = JSON.parse(json)
  } catch {
    throw new Error('Die Datei ist kein gültiger Spielstand.')
  }
  if (data.format === 'EUROPA') throw new LegacySaveError()
  if (data.format === 'EUROLITY' && (data.rules as number) === 1) throw new LegacySaveError('rules1')
  if (data.format === 'EUROLITY' && (data.rules as number) === 2) throw new LegacySaveError('rules2')
  if (data.format === 'EUROLITY' && (data.rules as number) === 3) throw new LegacySaveError('rules3')
  if (data.format !== 'EUROLITY' || data.rules !== 4) throw new Error('Diese Regelversion kennt EUROLITY nicht.')
  let s = createGame(data.config, data.seed)
  for (const a of data.actions) s = applyAction(s, a)
  if (JSON.stringify(s) !== JSON.stringify(data.state)) throw new Error('Der Spielstand wurde verändert und kann nicht geladen werden.')
  return { state: s, actions: data.actions }
}
export class LegacySaveError extends Error {
  constructor(readonly kind: 'europa' | 'rules1' | 'rules2' | 'rules3' = 'europa') {
    super(
      kind === 'europa'
        ? 'Dies ist ein Spielstand des früheren Spiels EUROPA. Er kann exportiert, aber nicht in EUROLITY gespielt werden.'
        : kind === 'rules1'
          ? 'Dieser Spielstand stammt aus einer Vorabversion (Entwicklungsstand 1) mit gemeinsamen Straßen und Zeitlimit. Er kann exportiert, aber in EUROLITY 1.0 nicht fortgesetzt werden.'
          : kind === 'rules3'
            ? 'Dieser Spielstand stammt aus einer Vorabversion (Entwicklungsstand 3.x). Er kann exportiert, aber mit den Regeln von EUROLITY 1.0 (neue Einnahmen in der zweiten Runde, Aufholregel) nicht fortgesetzt werden.'
            : 'Dieser Spielstand stammt aus einer Vorabversion (Entwicklungsstand 2) mit Industrieanlagen, Instituten und Metropolen. Er kann exportiert, aber in EUROLITY 1.0 nicht fortgesetzt werden.'
    )
  }
}

export const winnerText = (s: GameState) =>
  s.winners.length > 1 ? 'Gemeinsamer Sieg: ' + s.winners.map((w) => s.players[w].name).join(' und ') : s.players[s.winners[0]]?.name
export const findLog = <K extends LogEntry['kind']>(s: GameState, kind: K) =>
  s.log.filter((e): e is Extract<LogEntry, { kind: K }> => e.kind === kind)
export { shuffle }
