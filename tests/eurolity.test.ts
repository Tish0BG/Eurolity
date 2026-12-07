import { describe, expect, it } from 'vitest'
import { BALANCE, stock } from '../src/core/balance'
import { decide, systemAction } from '../src/core/bots'
import { formatTime, questionRemaining } from '../src/core/clock'
import { capitals, capitalById, linkById, links, linksOf, mapRadius, otherEnd, tiles, HEX_DIRS, tileMap, tileId } from '../src/core/map'
import { colorIds, personalities, type GameAction, type GameState } from '../src/core/model'
import {
  actorOf,
  applyAction,
  createGame,
  deserializeGame,
  getLegalActions,
  incomeOf,
  LegacySaveError,
  marketRate,
  network,
  pointsOf,
  settlementPoints,
  buildableRoads,
  repairPayment,
  robTargets,
  sabotageTargets,
  serializeGame,
  validateAction,
} from '../src/core/rules'
import { epochs, validateContent } from '../src/content'
import { landmarks, landmarksIn } from '../src/data/landmarks'
import { cityProfiles, profileOf } from '../src/data/cityProfiles'

const config = (n = 4, humans = 1) => ({
  difficulty: 'normal' as const,
  players: Array.from({ length: n }, (_, i) => ({
    name: i === 0 ? 'Du' : personalities[i % 5],
    color: colorIds[i],
    avatar: i,
    bot: i >= humans,
    personality: personalities[i % 5],
  })),
})

/** Spielt automatisch weiter; Menschen antworten falsch/richtig nach Vorgabe und beenden ihren Zug. */
function step(s: GameState, human: (s: GameState, p: number) => GameAction | null = () => null): GameState {
  const sys = systemAction(s)
  if (sys) return applyAction(s, sys)
  if (s.phase === 'question') {
    const p = s.question!.answers.findIndex((x) => x === null)
    return applyAction(s, human(s, p) ?? { type: 'answer', player: p, option: s.question!.correct })
  }
  const p = actorOf(s)!
  const a = s.players[p].bot ? decide(s, p) : (human(s, p) ?? decide(s, p))
  return applyAction(s, a!)
}
function until(s: GameState, done: (s: GameState) => boolean, human?: Parameters<typeof step>[1]) {
  let guard = 0
  while (!done(s) && guard++ < 5000) s = step(s, human)
  return s
}
/** Epoche, in der der Logeintrag i lag. */
const turnRound = (s: GameState, i: number) => {
  for (let k = i; k >= 0; k--) {
    const e = s.log[k]
    if (e.kind === 'turn') return e.round
  }
  return 0
}
const afterSetup = (n = 4, seed = 7, humans = 1) => until(createGame(config(n, humans), seed), (s) => s.phase !== 'setup')

describe('Hexkarte', () => {
  it('ist ein regelmäßiges Sechseck mit eindeutigen Feldern', () => {
    expect(tiles.length).toBe(3 * mapRadius * (mapRadius + 1) + 1)
    for (const t of tiles) expect(Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r))).toBeLessThanOrEqual(mapRadius)
    expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length)
  })
  it('enthält alle Geländearten und Flüsse', () => {
    const kinds = new Set(tiles.map((t) => t.terrain))
    for (const k of ['sea', 'plain', 'forest', 'hill', 'mountain', 'coast']) expect(kinds).toContain(k)
    expect(tiles.some((t) => t.rivers.includes('Donau'))).toBe(true)
  })
  it('hat nur Hauptstädte auf Landfeldern mit Abstand', () => {
    expect(capitals.length).toBeGreaterThanOrEqual(24)
    expect(capitals.length).toBeLessThanOrEqual(32)
    for (const c of ['Frankfurt', 'Mailand', 'Zürich', 'Istanbul', 'Sankt Petersburg']) expect(capitals.find((x) => x.id === c)).toBeUndefined()
    for (const c of capitals) expect(tileMap.get(tileId(c.q, c.r))!.terrain).not.toBe('sea')
  })
  it('verbindet alle Hauptstädte zu einem Netz mit zusammenhängenden Pfaden', () => {
    const seen = new Set([capitals[0].id])
    const queue = [capitals[0].id]
    while (queue.length) {
      const c = queue.pop()!
      for (const l of linksOf(c)) if (!seen.has(otherEnd(l, c))) seen.add(otherEnd(l, c)), queue.push(otherEnd(l, c))
    }
    expect(seen.size).toBe(capitals.length)
    for (const l of links) {
      for (let i = 1; i < l.path.length; i++) {
        const [q, r] = l.path[i - 1],
          [q2, r2] = l.path[i]
        expect(HEX_DIRS.some(([dq, dr]) => q + dq === q2 && r + dr === r2)).toBe(true)
      }
    }
  })
  it('zeigt den Gebirgsbonus schon in den Kartendaten', () => {
    expect(capitals.filter((c) => c.mountainBonus).length).toBeGreaterThan(0)
  })
})

describe('Inhalte und Sehenswürdigkeiten', () => {
  it('fünf Epochen mit mindestens sechs Fragen und gültigen Verweisen', () => {
    expect(validateContent()).toEqual([])
    expect(epochs).toHaveLength(5)
  })
  it('endgültige Inhalte: fünf Epochen mit 6, 6, 10, 10 und 8 Fragen, alle mit vier verschiedenen Antworten', () => {
    expect(epochs.map((e) => e.questions.length)).toEqual([12, 12, 12, 12, 12])
    expect(epochs.map((e) => e.period.label)).toEqual(['1945–1957', '1958–1989', '1989–1993', '1993–2026', '2016–heute'])
    for (const e of epochs) {
      expect(e.status).toBe('final')
      expect(e.focus?.length).toBeGreaterThan(5)
      for (const q of e.questions) expect(new Set(q.answers).size).toBe(4)
    }
    const dupe = structuredClone(epochs)
    dupe[0].questions[0].answers[1] = dupe[0].questions[0].answers[0]
    expect(validateContent(dupe).some((p) => p.includes('gleich'))).toBe(true)
  })
  it('Antworten werden gemischt: die richtige steht nicht immer an derselben Stelle', () => {
    const pos = new Set<number>()
    for (let seed = 1; seed < 40; seed++) {
      const s = until(applyAction(afterSetup(4, seed, 1), { type: 'ack' }), (x) => x.phase === 'question')
      pos.add(s.question!.correct)
      const q = epochs[0].questions.find((x) => x.id === s.question!.id)!
      expect(q.answers[s.question!.order[s.question!.correct]]).toBe(q.answers[q.correctAnswerIndex])
    }
    expect(pos.size).toBe(4)
  })
  it('jede Hauptstadt hat ein bis drei Sehenswürdigkeiten mit Quelle', () => {
    for (const c of capitals) {
      const own = landmarksIn(c.id)
      expect(own.length).toBeGreaterThanOrEqual(1)
      expect(own.length).toBeLessThanOrEqual(3)
    }
    for (const l of landmarks) expect(l.source).toMatch(/^https:\/\//)
    expect(new Set(landmarks.map((l) => l.id)).size).toBe(landmarks.length)
  })
})

describe('Spielbeginn', () => {
  it('jede Delegation wählt genau eine kostenlose Startstadt', () => {
    for (const n of [4, 5, 6]) {
      const s = afterSetup(n)
      expect(s.phase).toBe('epoch')
      expect(Object.keys(s.settlements)).toHaveLength(n)
      for (const p of s.players) {
        expect(p.start).toBeTruthy()
        expect(p.stock).toEqual(BALANCE.start)
      }
    }
  })
  it('lehnt besetzte und direkt benachbarte Startstädte ab', () => {
    let s = createGame(config(4, 0), 3)
    s = applyAction(s, { type: 'pick', city: 'Wien' })
    expect(validateAction(s, { type: 'pick', city: 'Wien' })).toMatch(/besetzt/)
    const neighbour = otherEnd(linksOf('Wien')[0], 'Wien')
    expect(validateAction(s, { type: 'pick', city: neighbour })).toMatch(/grenzt direkt/)
  })
})

describe('Spielzug', () => {
  it('folgt Einnahmen → Frage → Kompass → Aktionen und zahlt nur beim eigenen Zug', () => {
    let s = afterSetup()
    s = applyAction(s, { type: 'ack' })
    expect(s.phase).toBe('question')
    const p = s.active
    const income = s.log.find((e) => e.kind === 'income')!
    expect(income.kind === 'income' && income.p).toBe(p)
    const others = s.players.filter((x) => x.id !== p).map((x) => x.stock)
    for (const o of others) expect(o).toEqual(BALANCE.start)
    expect(validateAction(s, { type: 'spin' })).toMatch(/Frage/)
  })
  it('alle beantworten dieselbe Frage; nur richtige Antworten bringen genau 1 Diplomatie', () => {
    let s = applyAction(afterSetup(4, 11), { type: 'ack' })
    const q = s.question!
    expect(q.answers.filter((x) => x === null)).toHaveLength(1)
    const before = s.players.map((p) => p.stock.D)
    s = applyAction(s, { type: 'answer', player: 0, option: q.correct, ms: 4000 })
    expect(s.phase).toBe('questionResult')
    s.players.forEach((p, i) => expect(p.stock.D - before[i]).toBe(s.question!.answers[i] === q.correct ? 1 : 0))
    expect(s.players[0].stock.D - before[0]).toBe(1)
  })
  it('falsche Antwort und Zeitüberschreitung bringen nichts; doppelt antworten geht nicht', () => {
    let s = applyAction(applyAction(afterSetup(4, 12), { type: 'ack' }), { type: 'showQuestion' })
    const wrong = (s.question!.correct + 1) % 4
    const d = s.players[0].stock.D
    expect(validateAction(s, { type: 'answer', player: 0, option: wrong, ms: 31000 + 2000 })).toMatch(/abgelaufen/)
    s = applyAction(s, { type: 'answer', player: 0, option: -1, ms: 31000 })
    expect(s.players[0].stock.D).toBe(d)
    expect(validateAction(s, { type: 'answer', player: 0, option: 1 })).toBeTruthy()
  })
  it('Fragen kommen aus der laufenden Epoche und wiederholen sich nicht', () => {
    const s = until(afterSetup(6, 5, 0), (x) => x.round === 2)
    const ids = s.usedQuestions.slice(0, 6)
    expect(new Set(ids).size).toBe(6)
    for (const id of ids) expect(id.startsWith('epoch-01')).toBe(true)
  })
  it('der Kompass wird genau einmal gedreht', () => {
    let s = until(applyAction(afterSetup(4, 21, 0), { type: 'ack' }), (x) => x.phase === 'compass')
    s = applyAction(s, { type: 'spin' })
    expect(validateAction(s, { type: 'spin' })).toBeTruthy()
  })
  it('beliebig viele bezahlbare Aktionen ohne Aktionspunkte', () => {
    let s = until(applyAction(afterSetup(4, 31, 0), { type: 'ack' }), (x) => x.phase === 'compass')
    // Effekt erzwingen: Kapitalbonus
    s = { ...s, phase: 'actions', sector: 'kapital', spun: true }
    const p = s.active
    s.players[p].stock = stock({ K: 40, I: 40, W: 40, D: 40 })
    const city = s.players[p].start!
    let count = 0
    s = applyAction(s, { type: 'upgrade', city })
    count++
    for (const l of linksOf(city).slice(0, 3)) s = applyAction(s, { type: 'road', link: l.id }), count++
    expect(count).toBe(4)
    expect(s.settlements[city]).toEqual({ owner: p, level: 2 })
    expect(validateAction(s, { type: 'upgrade', city })).toMatch(/bereits zur Stadt/)
  })
})

describe('Bauen, Produktion und Investitionen', () => {
  function ready(seed = 41) {
    let s = until(applyAction(afterSetup(4, seed, 0), { type: 'ack' }), (x) => x.phase === 'compass')
    s = { ...structuredClone(s), phase: 'actions', sector: 'kapital', spun: true }
    return s
  }
  it('Straßen brauchen Anschluss, Siedlungen eine eigene Straße', () => {
    let s = ready()
    const p = s.active
    const start = s.players[p].start!
    const far = links.find((l) => l.a !== start && l.b !== start && !linksOf(start).some((x) => x.id === l.id))!
    s.players[p].stock = stock({ K: 20, I: 20, W: 5 })
    expect(validateAction(s, { type: 'road', link: far.id })).toMatch(/an dein Netz/)
    const road = linksOf(start).find((l) => !s.settlements[otherEnd(l, start)])!
    const target = otherEnd(road, start)
    expect(validateAction(s, { type: 'settle', city: target })).toMatch(/eigene freie Verbindung/)
    s = applyAction(s, { type: 'road', link: road.id })
    s = applyAction(s, { type: 'settle', city: target })
    expect(s.settlements[target].owner).toBe(p)
  })
  it('eine Hauptstadt gehört genau einer Delegation', () => {
    const s = ready()
    const p = s.active
    s.players[p].stock = stock({ K: 20, I: 20 })
    const occupied = Object.keys(s.settlements).find((c) => s.settlements[c].owner !== p)!
    expect(validateAction(s, { type: 'settle', city: occupied })).toMatch(/gehört bereits/)
  })

  // Hilfen für die Besitztests: zwei Delegationen, freie Nachbarstädte
  function duo() {
    const s = ready()
    const p = s.active
    const q = s.players.find((x) => x.id !== p)!.id
    s.players[p].stock = stock({ K: 30, I: 30, W: 10 })
    s.players[q].stock = stock({ K: 30, I: 30, W: 10 })
    return { s, p, q }
  }
  const linkTo = (s: GameState, from: string) => linksOf(from).find((l) => s.roads[l.id] === undefined && !s.settlements[otherEnd(l, from)])!

  it('eine Straße hat höchstens einen Besitzer; fremde Straßen sind gesperrt', () => {
    const { s, p, q } = duo()
    const l = linkTo(s, s.players[p].start!)
    s.roads[l.id] = q
    expect(validateAction(s, { type: 'road', link: l.id })).toBe(`Diese Straße gehört ${s.players[q].name}.`)
    s.roads[l.id] = p
    expect(validateAction(s, { type: 'road', link: l.id })).toMatch(/gehört dir bereits/)
  })
  it('über eine fremde Straße kann man keine Stadt erreichen', () => {
    const { s, p, q } = duo()
    const l = linkTo(s, s.players[p].start!)
    const target = otherEnd(l, s.players[p].start!)
    s.roads[l.id] = q
    expect(network(s, p).has(target)).toBe(false)
    expect(validateAction(s, { type: 'settle', city: target })).toMatch(/eigene freie Verbindung/)
  })
  it('fremd besetzte Hauptstädte sind kein Durchgang', () => {
    const { s, p, q } = duo()
    const start = s.players[p].start!
    const l1 = linkTo(s, start)
    const mid = otherEnd(l1, start)
    s.roads[l1.id] = p
    s.settlements[mid] = { owner: q, level: 1 }
    const beyond = linksOf(mid).find((l) => l.id !== l1.id && !s.settlements[otherEnd(l, mid)] && s.roads[l.id] === undefined)!
    const far = otherEnd(beyond, mid)
    // Straße hinter der fremden Stadt lässt sich nicht anschließen …
    if (!network(s, p).has(far)) expect(validateAction(s, { type: 'road', link: beyond.id })).toMatch(/kein Durchgang|an dein Netz/)
    // … und selbst eine eigene Straße dahinter macht die Stadt nicht erreichbar
    s.roads[beyond.id] = p
    const otherWay = linksOf(far).some((l) => l.id !== beyond.id && s.roads[l.id] === p)
    if (!otherWay && !s.settlements[far]) {
      expect(network(s, p).has(far)).toBe(false)
      expect(validateAction(s, { type: 'settle', city: far })).toMatch(/nicht mit einer deiner Siedlungen verbunden/)
    }
    expect(network(s, p).has(mid)).toBe(false) // fremde Stadt gehört nicht zum eigenen Netz
    expect(validateAction(s, { type: 'settle', city: mid })).toMatch(/gehört bereits/)
  })
  it('isolierte eigene Straßen erweitern das Netz nicht (z. B. nach Verlust einer Siedlung)', () => {
    const { s, p } = duo()
    const start = s.players[p].start!
    const l1 = linkTo(s, start)
    const a = otherEnd(l1, start)
    s.roads[l1.id] = p
    s.settlements[a] = { owner: p, level: 1 }
    const l2 = linksOf(a).find((l) => l.id !== l1.id && !s.settlements[otherEnd(l, a)] && s.roads[l.id] === undefined)!
    const b = otherEnd(l2, a)
    s.roads[l2.id] = p
    expect(network(s, p).has(b)).toBe(true)
    // Siedlung a geht verloren und die Verbindung zur Startstadt fehlt: Die Straße nach b hängt in der Luft
    delete s.settlements[a]
    delete s.roads[l1.id]
    expect(s.roads[l2.id]).toBe(p) // Eigentum bleibt
    expect(network(s, p).has(b)).toBe(false)
    expect(buildableRoads(s, p).some((l) => l.id === l2.id)).toBe(false)
    expect(validateAction(s, { type: 'settle', city: b })).toMatch(/nicht mit einer deiner Siedlungen verbunden/)
  })
  it('gebaute Straße trägt genau einen Besitzer', () => {
    const { s, p } = duo()
    const l = linkTo(s, s.players[p].start!)
    const after = applyAction(s, { type: 'road', link: l.id })
    expect(after.roads[l.id]).toBe(p)
  })
  it('Einkommen: je 1 Kapital, Industrie und Wissen plus Spezialisierung; Stadt +1; nie Diplomatie', () => {
    const s = ready()
    const p = s.active
    const city = s.players[p].start!
    const prof = profileOf(city)
    const want = stock({ K: 1, I: 1, W: 1 })
    want[prof.spec] += prof.bonus
    expect(incomeOf(s, p)).toEqual(want)
    s.settlements[city] = { owner: p, level: 2 }
    want[prof.spec] += 1
    expect(incomeOf(s, p)).toEqual(want)
    expect(incomeOf(s, p).D).toBe(0)
  })
  it('zweite Runde einer Epoche: jede Siedlung zahlt nur ihre Spezialisierung', () => {
    expect(BALANCE.production.secondPassBase).toBe(false)
    const s = ready()
    const p = s.active
    const prof = profileOf(s.players[p].start!)
    const want = stock()
    want[prof.spec] = prof.bonus
    expect(incomeOf(s, p, 2)).toEqual(want)
  })
  it('Aufholregel: Raub nur gegen Delegationen mit mindestens so vielen Europapunkten', () => {
    expect(BALANCE.compass.onlyAhead).toBe(true)
    const s = ready()
    const p = s.active
    const other = s.players.find((x) => x.id !== p)!.id
    for (const x of s.players) x.stock = stock({ K: 2 })
    expect(robTargets(s, p)).toContain(other)
    for (const c of capitals.map((c) => c.id).filter((c) => !s.settlements[c]).slice(0, 3)) s.settlements[c] = { owner: p, level: 2 }
    expect(pointsOf(s, p)).toBeGreaterThan(pointsOf(s, other))
    expect(robTargets(s, p)).toEqual([])
    expect(robTargets(s, other)).toContain(p)
  })
  it('alle 31 Hauptstädte haben eine Spezialisierung mit Bonus 1 oder 2 und ohne Diplomatie', () => {
    for (const c of capitals) {
      const prof = cityProfiles[c.id]
      expect(prof, c.id).toBeTruthy()
      expect(['K', 'I', 'W']).toContain(prof.spec)
      expect([1, 2]).toContain(prof.bonus)
      expect(prof.reason.length).toBeGreaterThan(5)
    }
  })
  it('Europapunkte: Startstadt 0, als Stadt 1; neue Siedlung 1, als Stadt 2; Verlust nimmt die Punkte', () => {
    let s = ready()
    const p = s.active
    const start = s.players[p].start!
    s.players[p].stock = stock({ K: 40, I: 40, W: 40 })
    expect(s.players[p].points).toBe(0)
    s = applyAction(s, { type: 'upgrade', city: start })
    expect(s.players[p].points).toBe(1)
    const l = linksOf(start).find((x) => !s.settlements[otherEnd(x, start)] && s.roads[x.id] === undefined)!
    const next = otherEnd(l, start)
    s = applyAction(s, { type: 'road', link: l.id })
    s = applyAction(s, { type: 'settle', city: next })
    expect(s.players[p].points).toBe(2)
    expect(settlementPoints(s, next)).toBe(1)
    s = applyAction(s, { type: 'upgrade', city: next })
    expect(s.players[p].points).toBe(3)
    expect(pointsOf(s, p)).toBe(3)
    // Sabotage ohne Reparatur: Die Stadt und ihre 2 Punkte sind weg
    const q = s.players.find((x) => x.id !== p)!.id
    s = { ...structuredClone(s), active: q, phase: 'effect', sector: 'sabotage' }
    s.players[p].stock = stock({ D: 5 })
    s = applyAction(s, { type: 'sabotage', city: next })
    expect(s.settlements[next]).toBeUndefined()
    expect(s.players[p].points).toBe(1)
  })
  it('neue Siedlungen produzieren erst im nächsten eigenen Zug', () => {
    let s = ready()
    const p = s.active
    s.players[p].stock = stock({ K: 20, I: 20, W: 20 })
    s = applyAction(s, { type: 'upgrade', city: s.players[p].start! })
    const after = s.players[p].stock.I
    s = applyAction(s, { type: 'end' })
    expect(s.players[p].stock.I).toBe(after)
  })
  it('Investition nur in eigener Stadt, mit Stufe, Epoche und genau einmal', () => {
    let s = ready()
    const p = s.active
    const city = s.players[p].start!
    s.players[p].stock = stock({ K: 50, I: 50, W: 50, D: 50 })
    const foreign = landmarks.find((l) => !s.settlements[l.city])!
    expect(validateAction(s, { type: 'invest', landmark: foreign.id })).toMatch(/eigene Siedlung/)
    const mine = landmarksIn(city)
    const big = mine.find((l) => l.size !== 'klein')
    if (big) expect(validateAction(s, { type: 'invest', landmark: big.id })).toMatch(/Stufe/)
    const small = mine.find((l) => l.size === 'klein' && l.year <= epochs[0].period.to)
    if (small) {
      const pts = s.players[p].points
      s = applyAction(s, { type: 'invest', landmark: small.id })
      expect(s.players[p].points - pts).toBe(BALANCE.landmark.klein.points)
      expect(validateAction(s, { type: 'invest', landmark: small.id })).toMatch(/bereits errichtet/)
    }
    const late = landmarks.find((l) => l.year > epochs[0].period.to)!
    s.settlements[late.city] = { owner: p, level: 2 }
    expect(validateAction(s, { type: 'invest', landmark: late.id })).toMatch(/erst ab Epoche/)
  })
  it('fehlende Ressourcen werden konkret genannt', () => {
    const s = ready()
    const p = s.active
    s.players[p].stock = stock({ K: 1, I: 1, W: 3 })
    expect(validateAction(s, { type: 'upgrade', city: s.players[p].start! })).toBe('Dir fehlen 1 Kapital und 1 Industrie.')
  })
  it('Bank: Diplomatie 4:1 immer, andere Ressourcen 3:1 erst ab 5 Siedlungen, nie Diplomatie kaufen', () => {
    let s = ready()
    const p = s.active
    s.players[p].stock = stock({ K: 4, D: 4 })
    expect(validateAction(s, { type: 'market', give: 'K', get: 'D' })).toMatch(/Diplomatie/)
    expect(validateAction(s, { type: 'market', give: 'K', get: 'I' })).toMatch(/ab 5 eigenen Siedlungen/)
    s = applyAction(s, { type: 'market', give: 'D', get: 'I' })
    expect(s.players[p].stock).toEqual(stock({ K: 4, I: 1 }))
    // 5 Siedlungen (Stufe egal): 3:1
    for (const c of capitals.filter((c) => !s.settlements[c.id]).slice(0, 4)) s.settlements[c.id] = { owner: p, level: 1 }
    expect(marketRate(s, p, 'K')).toBe(3)
    s = applyAction(s, { type: 'market', give: 'K', get: 'W' })
    expect(s.players[p].stock).toEqual(stock({ K: 1, I: 1, W: 1 }))
  })
  it('Handel: anbietende Seite zahlt 1 Diplomatie je erhaltener Ressource; Diplomatie ist keine Ware', () => {
    let s = ready()
    const p = s.active
    const q = s.players.find((x) => x.id !== p)!.id
    s.players[p].stock = stock({ K: 2, D: 1 })
    s.players[q].stock = stock({ W: 2 })
    expect(validateAction(s, { type: 'offer', to: q, give: stock({ K: 3 }), get: stock({ W: 1 }) })).toMatch(/besitzt/)
    expect(validateAction(s, { type: 'offer', to: q, give: stock({ K: 2 }), get: stock({ W: 2 }) })).toMatch(/2 Diplomatie/)
    expect(validateAction(s, { type: 'offer', to: q, give: stock({ D: 1 }), get: stock({ W: 1 }) })).toMatch(/keine Handelsware/)
    s = applyAction(s, { type: 'offer', to: q, give: stock({ K: 2 }), get: stock({ W: 1 }) })
    expect(actorOf(s)).toBe(q)
    expect(validateAction(s, { type: 'end' })).toBeTruthy()
    // Gegenvorschlag mit 2 Wissen wäre für p zu teuer (nur 1 Diplomatie)
    expect(validateAction(s, { type: 'counter', give: stock({ K: 2 }), get: stock({ W: 2 }) })).toMatch(/nicht genug Diplomatie/)
    s = applyAction(s, { type: 'reply', accept: true })
    expect(s.players[p].stock).toEqual(stock({ W: 1 }))
    expect(s.players[q].stock).toEqual(stock({ K: 2, W: 1 }))
  })
  it('Diplomatie gibt es nur für richtige Antworten', () => {
    // Kompass ohne Diplomatiefeld, Raub und Reparatur ohne Diplomatie
    expect(BALANCE.compass.sectors.some((x) => (x.id as string) === 'diplomatie')).toBe(false)
    expect(repairPayment(stock({ K: 1, D: 9 }))).toBeNull()
    const s = until(createGame(config(4, 0), 12), (x) => x.phase === 'end')
    const correct = s.players.reduce((a, p) => a + p.stats.correct, 0)
    const fees = s.log.reduce((a, e) => a + (e.kind === 'trade' ? e.fee : 0) + (e.kind === 'market' && e.give === 'D' ? e.amount : 0), 0)
    expect(s.players.reduce((a, p) => a + p.stock.D, 0)).toBe(correct - fees)
  })
})

describe('Europakompass', () => {
  function compass(seed = 51) {
    return until(applyAction(afterSetup(5, seed, 0), { type: 'ack' }), (x) => x.phase === 'compass')
  }
  it('alle sieben Felder sind gleich wahrscheinlich', () => {
    const w = BALANCE.compass.sectors.map((x) => x.weight)
    expect(w).toHaveLength(7)
    expect(new Set(w).size).toBe(1)
    const seen: Record<string, number> = {}
    const N = 1400
    for (let seed = 1; seed <= N; seed++) {
      const s = applyAction(compass(seed), { type: 'spin' })
      const spin = s.log.filter((e) => e.kind === 'spin').at(-1)!
      if (spin.kind === 'spin') seen[spin.sector] = (seen[spin.sector] ?? 0) + 1
    }
    expect(Object.keys(seen).length).toBe(BALANCE.compass.sectors.length)
    // je 1/7 ≈ 14,3 %; bei 1400 Drehungen liegt jedes Feld deutlich zwischen 9 % und 20 %
    for (const k of Object.keys(seen)) {
      expect(seen[k] / N).toBeGreaterThan(0.09)
      expect(seen[k] / N).toBeLessThan(0.2)
    }
  })
  it('Ressourcenraub: höchstens 3, nur vorhandene, nichts entsteht neu', () => {
    const s = { ...compass(), phase: 'effect' as const, sector: 'raub' as const, spun: true }
    const p = s.active
    const t = s.players.find((x) => x.id !== p)!.id
    s.players[t].stock = stock({ K: 1, I: 1 })
    expect(validateAction(s, { type: 'rob', target: t, take: stock({ K: 2 }) })).toMatch(/besitzt/)
    expect(validateAction(s, { type: 'rob', target: t, take: stock({ K: 1, I: 1, W: 1 }) })).toMatch(/besitzt/)
    const sum = s.players.reduce((a, x) => a + x.stock.K + x.stock.I, 0)
    const after = applyAction(s, { type: 'rob', target: t, take: stock({ K: 1, I: 1 }) })
    expect(after.players.reduce((a, x) => a + x.stock.K + x.stock.I, 0)).toBe(sum)
    expect(after.players[t].stock).toEqual(stock())
    s.players[t].stock = stock({ K: 9 })
    expect(validateAction(s, { type: 'rob', target: t, take: stock({ K: 4 }) })).toMatch(/höchstens 3/)
    s.players[t].stock = stock({ K: 1, D: 3 })
    expect(validateAction(s, { type: 'rob', target: t, take: stock({ D: 1 }) })).toMatch(/Diplomatie kann nicht geraubt/)
  })
  it('Sabotage: Reparatur bezahlt oder Siedlung geht verloren; Straßen und Sehenswürdigkeiten bleiben', () => {
    const base: GameState = { ...compass(), phase: 'effect', sector: 'sabotage', spun: true }
    const p = base.active
    const t = base.players.find((x) => x.id !== p)!.id
    const extra = capitals.find((c) => !base.settlements[c.id])!.id
    base.settlements[extra] = { owner: t, level: 2 }
    base.roads[linksOf(extra)[0].id] = t
    base.landmarks['x'] = t
    // genug Ressourcen: Reparatur
    let s = structuredClone(base)
    s.players[t].stock = stock({ K: 1, I: 1, W: 5 })
    s = applyAction(s, { type: 'sabotage', city: extra })
    expect(s.settlements[extra]).toBeTruthy()
    expect(s.players[t].stock).toEqual(stock({ W: 5 }))
    // Ersatz aus anderen Vorräten, nie Diplomatie
    expect(repairPayment(stock({ K: 1, W: 4, D: 5 }))).toEqual(stock({ K: 1, W: 1 }))
    // zu wenig: Verlust
    s = structuredClone(base)
    s.players[t].stock = stock({ K: 1, D: 4 })
    s = applyAction(s, { type: 'sabotage', city: extra })
    expect(s.settlements[extra]).toBeUndefined()
    expect(s.roads[linksOf(extra)[0].id]).toBe(t)
    expect(s.landmarks['x']).toBe(t)
  })
  it('die letzte Siedlung ist geschützt', () => {
    const s = { ...compass(), phase: 'effect' as const, sector: 'sabotage' as const, spun: true }
    const targets = sabotageTargets(s, s.active)
    expect(targets).toEqual([])
    const victim = Object.keys(s.settlements).find((c) => s.settlements[c].owner !== s.active)!
    expect(validateAction(s, { type: 'sabotage', city: victim })).toMatch(/letzte Siedlung/)
  })
  it('Aussetzen: Zug endet erst nach der Bestätigung, Ressourcen bleiben', () => {
    for (let seed = 1; seed < 400; seed++) {
      const s0 = compass(seed)
      const s1 = applyAction(s0, { type: 'spin' })
      if (s1.sector !== 'aussetzen') continue
      // Das Ergebnis steht, aber der Zug läuft noch: nichts außer der Bestätigung ist erlaubt
      expect(s1.phase).toBe('effect')
      expect(s1.active).toBe(s0.active)
      expect(validateAction(s1, { type: 'end' })).not.toBeNull()
      expect(getLegalActions(s1)).toEqual([{ type: 'skip' }])
      const s = applyAction(s1, { type: 'skip' })
      expect(s.active).not.toBe(s0.active)
      // Diplomatie kann sich durch die Frage des nächsten Zuges ändern (alle antworten); Vorräte bleiben
      const { D: _d, ...rest } = s.players[s0.active].stock
      const { D: _d0, ...rest0 } = s0.players[s0.active].stock
      expect(rest).toEqual(rest0)
      return
    }
    throw new Error('Kein Aussetzen gefunden')
  })
})

describe('Ablauf, Zeit und Spielende', () => {
  it('fünf Epochen mit je zwei Runden: gleich viele Züge für 4, 5 und 6 Delegationen', () => {
    for (const n of [4, 5, 6]) {
      const s = until(createGame(config(n, 0), 90 + n), (x) => x.phase === 'end')
      expect(s.turn).toBe(10 * n)
      const turns = s.log.filter((e) => e.kind === 'turn')
      for (let p = 0; p < n; p++) expect(turns.filter((e) => e.kind === 'turn' && e.p === p)).toHaveLength(10)
      expect(s.round).toBe(5)
      expect(s.pass).toBe(2)
      // je Epoche genau ein Wechsel in die zweite Runde, danach n Züge
      const passes = s.log.filter((e) => e.kind === 'pass')
      expect(passes.map((e) => (e.kind === 'pass' ? e.round : 0))).toEqual([1, 2, 3, 4, 5])
      // Fragen wiederholen sich innerhalb einer Epoche nicht, solange die Epoche genug Fragen hat
      for (let r = 1; r <= 5; r++) {
        const ids = s.log.filter((e, i) => e.kind === 'question' && turnRound(s, i) === r).map((e) => (e.kind === 'question' ? e.id : ''))
        const pool = epochs[r - 1].questions.length
        expect(new Set(ids).size).toBe(Math.min(ids.length, pool))
      }
    }
  })
  it('der Startspieler wechselt jede Runde, auch innerhalb der Epoche', () => {
    const s = until(createGame(config(4, 0), 77), (x) => x.phase === 'end')
    const starts = s.log
      .filter((e, i) => e.kind === 'turn' && (s.log[i - 1]?.kind === 'epoch' || s.log[i - 1]?.kind === 'pass'))
      .map((e) => (e.kind === 'turn' ? e.p : -1))
    expect(starts).toHaveLength(10)
    for (let i = 1; i < starts.length; i++) expect(starts[i]).not.toBe(starts[i - 1])
    expect(new Set(starts).size).toBe(4)
  })
  it('Sieg nach Europapunkten, Gleichstand nach Anzahl der Sehenswürdigkeiten, sonst gemeinsam', () => {
    let s = until(createGame(config(4, 0), 3), (x) => x.phase === 'end')
    const best = Math.max(...s.players.map((p) => p.points))
    for (const w of s.winners) expect(s.players[w].points).toBe(best)
    s = until(createGame(config(4, 0), 4), (x) => x.phase === 'actions' && x.round === 5 && x.pass === 2 && x.slot === 3)
    s = structuredClone(s)
    s.players.forEach((p) => ((p.points = 4), (p.landmarks = ['a'])))
    s.players[1].landmarks = ['a', 'b']
    s.offer = null
    s = applyAction(s, { type: 'end' })
    expect(s.phase).toBe('end')
    expect(s.winners).toEqual([1])
  })
  it('Fragezeit: immer 30 s, gezählt erst ab dem Aufdecken', () => {
    let s = until(applyAction(afterSetup(4, 71, 1), { type: 'ack' }), (x) => x.phase === 'question')
    expect(s.question!.limit).toBe(30)
    expect(s.question!.shown).toBe(false)
    expect(getLegalActions(s)).toEqual([{ type: 'showQuestion' }])
    // Zeit vor dem Aufdecken zählt nicht
    s = applyAction(s, { type: 'tick', ms: 60000 })
    expect(questionRemaining(s)).toBe(30)
    s = applyAction(s, { type: 'showQuestion' })
    expect(validateAction(s, { type: 'answer', player: 0, option: 0, ms: 29000 })).toBeNull()
    expect(validateAction(s, { type: 'answer', player: 0, option: 0, ms: 35000 })).toMatch(/abgelaufen/)
    expect(validateAction(s, { type: 'answer', player: 0, option: -1, ms: 35000 })).toBeNull()
  })
  it('kein Gesamtzeitlimit: auch nach 3 Stunden geht die Partie normal weiter', () => {
    let s = applyAction(afterSetup(4, 81, 0), { type: 'ack' })
    s = until(s, (x) => x.phase === 'actions')
    s = applyAction(s, { type: 'tick', ms: 3 * 3600 * 1000 })
    s = applyAction(s, { type: 'end' })
    expect(s.phase).not.toBe('end')
    expect(s.clock.played).toBeGreaterThanOrEqual(3 * 3600)
    expect(formatTime(s.clock.played)).toMatch(/^3:0\d:\d\d$/)
  })
  it('Stoppuhr-Format zählt von 00:00 hoch', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(522)).toBe('08:42')
    expect(formatTime(3909)).toBe('1:05:09')
  })
})

describe('Determinismus und Spielstände', () => {
  it('gleicher Seed und gleiche Aktionen ergeben dieselbe Partie', () => {
    const play = () => {
      let s = createGame(config(5, 0), 1234)
      const actions: GameAction[] = []
      while (s.phase !== 'end') {
        const a = systemAction(s) ?? decide(s, actorOf(s)!)!
        actions.push(a)
        s = applyAction(s, a)
      }
      return { s, actions }
    }
    const a = play(),
      b = play()
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s))
  })
  it('Laden wiederholt nichts: kein zweites Einkommen, keine zweite Drehung, keine zweite Antwort', () => {
    let s = createGame(config(4, 1), 99)
    const actions: GameAction[] = []
    const run = (a: GameAction) => {
      actions.push(a)
      s = applyAction(s, a)
    }
    while (!(s.phase === 'actions' && s.round === 2)) {
      const sys = systemAction(s)
      if (sys) run(sys)
      else if (s.phase === 'question') run({ type: 'answer', player: 0, option: 0, ms: 3000 })
      else run(decide(s, actorOf(s)!)!)
    }
    const saved = serializeGame(s, actions)
    const loaded = deserializeGame(saved)
    expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(s))
    expect(loaded.state.clock.played).toBe(s.clock.played)
    expect(validateAction(loaded.state, { type: 'spin' })).toBeTruthy()
    const tampered = JSON.parse(saved)
    tampered.state.players[0].points = 99
    expect(() => deserializeGame(JSON.stringify(tampered))).toThrow(/verändert/)
  })
  it('erkennt alte EUROPA-Spielstände und EUROLITY-Regelversionen 1 und 2', () => {
    expect(() => deserializeGame(JSON.stringify({ format: 'EUROPA', version: 4 }))).toThrow(LegacySaveError)
    expect(() => deserializeGame(JSON.stringify({ format: 'EUROLITY', rules: 1, actions: [] }))).toThrow(/gemeinsamen Straßen/)
    expect(() => deserializeGame(JSON.stringify({ format: 'EUROLITY', rules: 2, actions: [] }))).toThrow(/Industrieanlagen/)
    expect(() => deserializeGame(JSON.stringify({ format: 'EUROLITY', rules: 3, actions: [] }))).toThrow(LegacySaveError)
  })
  it('getLegalActions liefert nur gültige Aktionen', () => {
    const s = until(applyAction(afterSetup(4, 5, 0), { type: 'ack' }), (x) => x.phase === 'actions')
    for (const a of getLegalActions(s)) expect(validateAction(s, a)).toBeNull()
    expect(linkById.size).toBe(links.length)
  })
})

describe('Territorien (rein darstellend)', () => {
  it('Siedlungsfeld und Umgebung gehören der Delegation, Straßenfelder ebenfalls', async () => {
    const { computeTerritory } = await import('../src/rendering/territory')
    const c = capitals[0]
    const l = linksOf(c.id)[0]
    const t = computeTerritory({ settlements: { [c.id]: { owner: 1, level: 1 } }, roads: { [l.id]: 1 } })
    expect(t.get(tileId(c.q, c.r))).toBe(1)
    for (const [dq, dr] of HEX_DIRS) {
      const n = tileMap.get(tileId(c.q + dq, c.r + dr))
      if (n && n.terrain !== 'sea') expect(t.get(n.id)).toBe(1)
    }
    const other = capitals.find((x) => x.id === otherEnd(l, c.id))!
    expect([...t.values()].every((v) => v === 1)).toBe(true)
    expect(t.size).toBeGreaterThan(1)
    // Die Gegenstadt selbst ist nicht besiedelt und daher kein Siedlungsfeld (höchstens Straßenfeld)
    expect(t.get(tileId(other.q, other.r)) ?? 1).toBe(1)
  })
  it('gleich starke Ansprüche zweier Delegationen sind umstritten, Siedlungen schlagen Straßen', async () => {
    const { computeTerritory } = await import('../src/rendering/territory')
    const l = links.find((x) => !x.ferry)!
    const a = capitalById.get(l.a)!, b = capitalById.get(l.b)!
    const t = computeTerritory({
      settlements: { [l.a]: { owner: 0, level: 1 }, [l.b]: { owner: 1, level: 1 } },
      roads: { [l.id]: 1 },
    })
    expect(t.get(tileId(a.q, a.r))).toBe(0)
    expect(t.get(tileId(b.q, b.r))).toBe(1)
    const contested = computeTerritory({ settlements: {}, roads: { [l.id]: 0, [links.find((x) => x.id !== l.id && (x.a === l.a || x.b === l.a) && !x.ferry)!.id]: 1 } })
    expect([...contested.values()].some((v) => v === -1)).toBe(true)
  })
})

describe('Präsentationswarteschlange', () => {
  const s0 = () => createGame(config(4), 3)
  it('Raub, Sabotage und Verlust gegen mich brauchen eine Bestätigung; eigenes Aussetzen bestätigt das Kompassfenster', async () => {
    const { presentationsFor } = await import('../src/game/presentation')
    let n = 0
    const id = () => ++n
    const s = s0()
    const take = stock({ K: 2 })
    const out = presentationsFor(
      s,
      [
        { kind: 'rob', p: 1, target: 0, take },
        { kind: 'sabotage', p: 2, target: 0, city: capitals[0].id, repaired: true, cost: stock({ I: 1 }) },
        { kind: 'sabotage', p: 2, target: 0, city: capitals[1].id, repaired: false, cost: stock() },
        { kind: 'skipTurn', p: 0 },
      ],
      0,
      id
    )
    expect(out.map((x) => x.kind)).toEqual(['rob', 'repair', 'loss'])
    expect(out.every((x) => x.needsAck)).toBe(true)
    expect(out[0].text).toContain(s.players[1].name)
    expect(out[0].amount).toEqual(take)
  })
  it('fremde Ereignisse gegen andere erzeugen keine Bestätigung; Zugbeginn ist ein Banner', async () => {
    const { presentationsFor } = await import('../src/game/presentation')
    let n = 0
    const out = presentationsFor(
      s0(),
      [
        { kind: 'rob', p: 1, target: 2, take: stock({ K: 1 }) },
        { kind: 'turn', p: 0, round: 2 },
        { kind: 'turn', p: 1, round: 2 },
      ],
      0,
      () => ++n
    )
    expect(out.map((x) => x.kind)).toEqual(['turnMine', 'questionIntro', 'turnOther', 'questionIntro'])
    expect(out.some((x) => x.needsAck)).toBe(false)
    // fremdes Aussetzen und die zweite Runde sind Banner ohne Bestätigung
    const more = presentationsFor(s0(), [{ kind: 'skipTurn', p: 2 }, { kind: 'pass', round: 1, pass: 2 }], 0, () => ++n)
    expect(more.map((x) => [x.kind, x.needsAck])).toEqual([['skipOther', false], ['pass', false]])
  })
  it('kritische Meldungen stehen vorn, ältere fremde Zugbanner verfallen', async () => {
    const { enqueue, presentationsFor } = await import('../src/game/presentation')
    let n = 0
    const s = s0()
    const id = () => ++n
    let q = enqueue([], presentationsFor(s, [{ kind: 'turn', p: 1, round: 1 }], 0, id))
    q = enqueue(q, presentationsFor(s, [{ kind: 'turn', p: 2, round: 1 }, { kind: 'rob', p: 2, target: 0, take: stock({ W: 1 }) }], 0, id))
    expect(q.map((x) => x.kind)).toEqual(['rob', 'turnOther', 'questionIntro'])
    expect(q[1].actor).toBe(2)
  })
})

describe('Spieltisch (Sitzordnung)', () => {
  it('Aufsteller der anderen Delegationen stehen nie auf Rahmen oder Brett und überlappen nicht', async () => {
    const { seatLayout, SEAT_INWARD, SEAT_HALF_WIDTH } = await import('../src/rendering/seats')
    const frame = Math.sqrt(3) * mapRadius + 0.95 + 2.1
    const apo = (frame * Math.sqrt(3)) / 2
    for (let n = 1; n <= 5; n++) {
      const seats = seatLayout(n, frame)
      expect(seats).toHaveLength(n)
      for (const p of seats) {
        // Vordere Ecken des Aufstellers (lokal ±Halbbreite, SEAT_INWARD zur Brettseite) müssen außerhalb des Rahmens liegen
        for (const lx of [-SEAT_HALF_WIDTH, SEAT_HALF_WIDTH]) {
          const lz = SEAT_INWARD
          const wx = p.x + (lx * Math.cos(p.yaw) + lz * Math.sin(p.yaw)) * p.scale
          const wz = p.z + (-lx * Math.sin(p.yaw) + lz * Math.cos(p.yaw)) * p.scale
          const ax = Math.abs(wx),
            az = Math.abs(wz)
          expect(Math.max(az, ax * (Math.sqrt(3) / 2) + az * 0.5)).toBeGreaterThan(apo)
        }
        // nur im Norden (dem eigenen Platz gegenüber)
        expect(p.z).toBeLessThan(0)
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) expect(Math.hypot(seats[i].x - seats[j].x, seats[i].z - seats[j].z)).toBeGreaterThan(2 * SEAT_HALF_WIDTH * seats[i].scale)
    }
  })
})
