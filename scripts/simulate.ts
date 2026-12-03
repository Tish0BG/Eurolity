/**
 * Reproduzierbare Simulation von EUROLITY.
 *
 *   npm run simulate -- --games 1200 --seed 50001 --out docs/SIMULATION-EUROLITY.json
 *   npm run simulate -- --games 300 --human 15     (Sitz 0 als „Mensch“ mit 15 s Antwortzeit)
 *   npm run simulate -- --games 300 --no raub,sabotage   (Kompassfelder testweise abschalten)
 *   npm run simulate -- --games 1200 --random-start      (Startstädte zufällig: Fairness der Karte)
 *
 * Die Bots spielen mit denselben Regeln. Die Spieldauer wird aus dem Zeitmodell berechnet:
 * Bots handeln ohne Wartezeit, ein simulierter Mensch braucht feste Antwort- und Aktionszeiten.
 */
import { writeFileSync } from 'node:fs'
import { questionRemaining } from '../src/core/clock'
import { BALANCE, RES, type SectorId } from '../src/core/balance'
import { decide, systemAction } from '../src/core/bots'
import { actorOf, applyAction, buildableRoads, createGame, getLegalActions, network, total } from '../src/core/rules'
import { links } from '../src/core/map'
import { personalities, colorIds, random, type Difficulty, type GameAction, type GameState } from '../src/core/model'

const args = process.argv.slice(2)
const flag = (name: string) => {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : undefined
}
const games = Number(flag('games') ?? 600)
const seed0 = Number(flag('seed') ?? 50001)
const out = flag('out')
const humanAnswer = flag('human') ? Number(flag('human')) : null
const disabled = (flag('no') ?? '').split(',').filter(Boolean) as SectorId[]
const randomStart = args.includes('--random-start')
const difficulties = (flag('difficulty') ?? 'normal').split(',') as Difficulty[]

for (const item of (flag('set') ?? '').split(',').filter(Boolean)) {
  const [path, value] = item.split('=')
  const keys = path.split('.')
  let o: any = BALANCE
  for (const k of keys.slice(0, -1)) o = o[k]
  o[keys[keys.length - 1]] = Number(value)
}
if (disabled.length) for (const x of BALANCE.compass.sectors) if (disabled.includes(x.id)) x.weight = 0

const freq = () => ({}) as Record<string, number>
const inc = (m: Record<string, number>, k: string | number, v = 1) => (m[k] = (m[k] ?? 0) + v)
const stats = {
  games: 0,
  turns: 0,
  groups: freq(),
  settlements: 0,
  roads: 0,
  upgrades: 0,
  factories: 0,
  institutes: 0,
  diplomacy: 0,
  trades: 0,
  offers: 0,
  investments: 0,
  points: 0,
  pointsBySize: freq(),
  sabotage: 0,
  repaired: 0,
  lost: 0,
  stolen: 0,
  robs: 0,
  skipped: 0,
  idleTurns: 0,
  endStock: 0,
  zeroPointPlayers: 0,
  winsByStart: freq(),
  pointsByStart: freq(),
  citiesByStart: freq(),
  gamesByStart: freq(),
  winsByPersonality: freq(),
  gamesByPersonality: freq(),
  winsBySeat: freq(),
  gamesBySeat: freq(),
  winsByPlayers: freq(),
  pointsByPlayers: freq(),
  winnerPoints: 0,
  margin: 0,
  sabotagedLeader: 0,
  durationByPlayers: freq(),
  maxDuration: 0,
  blockedPlayers: 0,
  blockedTurns: 0,
  actionTurns: 0,
  foreignRoadBlocks: 0,
  cpuMs: 0,
  decisions: 0,
}

function humanChoice(s: GameState, p: number): GameAction | null {
  // Sitz 0 spielt wie ein Bot, antwortet aber als Mensch mit fester Antwortzeit.
  if (s.phase === 'question' && s.question && s.question.answers[p] === null) {
    const r = { rng: s.seed ^ (s.turn * 7919) }
    const right = random(r) < 0.6
    // Wie in der Oberfläche: Wer länger braucht als die Fragezeit, gilt als „keine Antwort“.
    const left = questionRemaining(s)
    if (humanAnswer! >= left) return { type: 'answer', player: p, option: -1, ms: left * 1000 }
    return { type: 'answer', player: p, option: right ? s.question.correct : (s.question.correct + 1) % 4, ms: humanAnswer! * 1000 }
  }
  return null
}

for (let g = 0; g < games; g++) {
  const n = 4 + (g % 3)
  const seed = seed0 + g
  const difficulty = difficulties[g % difficulties.length]
  const players = Array.from({ length: n }, (_, i) => ({
    name: personalities[(i + g) % 5] + (i >= 5 ? ' II' : ''),
    color: colorIds[i],
    avatar: i,
    bot: !(humanAnswer !== null && i === 0),
    personality: personalities[(i + g) % 5],
  }))
  let s = createGame({ players, difficulty }, seed)
  stats.games++
  inc(stats.groups, `${n}-${difficulty}`)
  let guard = 0
  let turnActions = 0
  while (s.phase !== 'end' && guard++ < 20000) {
    let a: GameAction | null = humanAnswer !== null ? humanChoice(s, 0) : null
    if (!a) a = systemAction(s)
    if (a) a = { ...a, ms: a.ms ?? (a.type === 'showQuestion' ? 2500 : s.phase === 'epoch' ? 6000 : 4000) }
    if (!a) {
      const p = actorOf(s)
      if (p === null) throw new Error('Kein Akteur in Phase ' + s.phase)
      const t0 = performance.now()
      a = decide(s, p)
      if (randomStart && s.phase === 'setup') {
        const allowed = getLegalActions(s)
        const r = { rng: (Math.imul(s.seed ^ Math.imul(s.slot + 1, 0x9e3779b9), 2654435761) ^ (s.seed >>> 7)) >>> 0 }
        random(r)
        random(r)
        a = allowed[Math.floor(random(r) * allowed.length)]
      }
      stats.cpuMs += performance.now() - t0
      stats.decisions++
      if (!a) throw new Error('Keine Entscheidung für ' + p + ' in ' + s.phase)
      const human = !s.players[p].bot
      const ms =
        a.type === 'spin'
          ? 3000
          : s.phase === 'actions'
            ? human
              ? 6000
              : 400
            : 800
      a = { ...a, ms }
    }
    if (a.type === 'end' && s.phase === 'actions') {
      if (turnActions === 0) stats.idleTurns++
      turnActions = 0
    } else if (s.phase === 'actions' && a.type !== 'tick') turnActions++
    // Blockade: Delegation im Aktionsteil ab Runde 2 ohne erreichbare freie Hauptstadt und ohne baubare Straße
    if (a.type === 'spin' && s.round >= 2) {
      const me = s.active
      stats.actionTurns++
      const free = [...network(s, me)].some((c) => !s.settlements[c])
      const roads = buildableRoads(s, me).length
      if (!free && roads === 0) stats.blockedTurns++
      if (links.some((l) => (l.a === s.players[me].start || l.b === s.players[me].start) && s.roads[l.id] !== undefined && s.roads[l.id] !== me))
        stats.foreignRoadBlocks++
    }
    if (a.type === 'sabotage') {
      const owner = s.settlements[a.city].owner
      const best = Math.max(...s.players.map((x) => x.points))
      if (s.players[owner].points === best && best > 0) stats.sabotagedLeader++
    }
    s = applyAction(s, a!)
  }
  if (s.phase !== 'end') throw new Error('Partie ' + g + ' endet nicht')
  stats.turns += s.turn
  inc(stats.durationByPlayers, n, s.clock.played)
  stats.maxDuration = Math.max(stats.maxDuration, s.clock.played)
  for (const p of s.players) if (![...network(s, p.id)].some((c) => !s.settlements[c]) && buildableRoads(s, p.id).length === 0) stats.blockedPlayers++
  const best = Math.max(...s.players.map((p) => p.points))
  const sorted = s.players.map((p) => p.points).sort((a, b) => b - a)
  stats.winnerPoints += best
  stats.margin += sorted[0] - sorted[1]
  for (const p of s.players) {
    const share = s.winners.includes(p.id) ? 1 / s.winners.length : 0
    stats.settlements += p.stats.settlements
    stats.roads += p.stats.roads
    stats.upgrades += p.stats.upgrades
    stats.factories += p.stats.factories
    stats.institutes += p.stats.institutes
    stats.diplomacy += p.stats.correct
    stats.trades += p.stats.trades / 2
    stats.investments += p.landmarks.length
    stats.points += p.points
    stats.sabotage += p.stats.sabotaged
    stats.repaired += p.stats.repaired
    stats.lost += p.stats.lost
    stats.stolen += p.stats.stolen
    stats.skipped += p.stats.skipped
    stats.endStock += total(p.stock)
    if (p.points === 0) stats.zeroPointPlayers++
    inc(stats.gamesByStart, p.start!)
    inc(stats.winsByStart, p.start!, share)
    inc(stats.pointsByStart, p.start!, p.points)
    inc(stats.citiesByStart, p.start!, p.stats.settlements - p.stats.lost)
    inc(stats.gamesByPersonality, p.personality)
    inc(stats.winsByPersonality, p.personality, share)
    const seatInOrder = s.order.indexOf(p.id)
    inc(stats.gamesBySeat, `${n}:${seatInOrder}`)
    inc(stats.winsBySeat, `${n}:${seatInOrder}`, share)
    inc(stats.pointsByPlayers, n, p.points)
  }
  inc(stats.winsByPlayers, n, best)
  stats.offers += s.log.filter((e) => e.kind === 'offer').length
  stats.robs += s.log.filter((e) => e.kind === 'rob').length
  for (const e of s.log) if (e.kind === 'invest') inc(stats.pointsBySize, e.points)
}

const playerGames = Object.values(stats.gamesByPersonality).reduce((a, b) => a + b, 0)
const pct = (a: number, b: number) => ((100 * a) / b).toFixed(1) + ' %'
const per = (x: number) => (x / playerGames).toFixed(2)
console.log(`${stats.games} Partien, ${stats.turns} Delegationszüge, Schwierigkeit ${difficulties.join('/')}`)
console.log(`je Delegation: Siedlungen ${per(stats.settlements)} · Straßen ${per(stats.roads)} · Ausbau ${per(stats.upgrades)} · Fabriken ${per(stats.factories)} · Institute ${per(stats.institutes)}`)
console.log(`je Delegation: Diplomatie ${per(stats.diplomacy)} · Handel ${per(stats.trades * 2)} · Sehenswürdigkeiten ${per(stats.investments)} · Europapunkte ${per(stats.points)} · Restvorrat ${per(stats.endStock)}`)
console.log(`ohne Punkte: ${pct(stats.zeroPointPlayers, playerGames)} · Züge ohne Aktion: ${pct(stats.idleTurns, stats.turns)}`)
console.log(`Sabotage ${stats.sabotage} (repariert ${stats.repaired}, verloren ${stats.lost}, davon gegen Führende ${stats.sabotagedLeader}) · Raub ${stats.robs} (${stats.stolen} Ressourcen) · Aussetzen ${stats.skipped}`)
console.log(`Sieger Ø ${(stats.winnerPoints / stats.games).toFixed(1)} EP, Abstand Ø ${(stats.margin / stats.games).toFixed(1)}`)
console.log('Siegquote Persönlichkeit', Object.keys(stats.gamesByPersonality).map((k) => `${k} ${pct(stats.winsByPersonality[k] ?? 0, stats.gamesByPersonality[k])}`).join(', '))
const starts = Object.keys(stats.gamesByStart)
  .map((k) => ({ k, rate: (stats.winsByStart[k] ?? 0) / stats.gamesByStart[k], n: stats.gamesByStart[k] }))
  .sort((a, b) => b.rate - a.rate)
{


  const rates = starts.filter((x) => x.n >= 30).map((x) => x.rate)
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length
  const sd = Math.sqrt(rates.reduce((a, b) => a + (b - mean) ** 2, 0) / rates.length)
  console.log(`Startstädte: Siegquote Ø ${(100 * mean).toFixed(1)} %, Streuung ${(100 * sd).toFixed(1)} Prozentpunkte, Spanne ${(100 * Math.min(...rates)).toFixed(0)}–${(100 * Math.max(...rates)).toFixed(0)} % (Städte mit ≥ 30 Starts)`)
}
console.log('Startstädte (beste)', starts.slice(0, 8).map((x) => `${x.k} ${(100 * x.rate).toFixed(0)} % (${x.n}, Ø ${(stats.pointsByStart[x.k] / x.n).toFixed(1)} EP, ${(stats.citiesByStart[x.k] / x.n).toFixed(1)} Städte)`).join(', '))
console.log('Startstädte (schwächste)', starts.slice(-8).map((x) => `${x.k} ${(100 * x.rate).toFixed(0)} % (${x.n}, Ø ${(stats.pointsByStart[x.k] / x.n).toFixed(1)} EP, ${(stats.citiesByStart[x.k] / x.n).toFixed(1)} Städte)`).join(', '))
console.log('Dauer Ø je Spielerzahl', Object.keys(stats.durationByPlayers).map((n) => `${n}: ${((stats.durationByPlayers[n] / (stats.games / 3)) / 60).toFixed(1)} min`).join(', '), `· max ${(stats.maxDuration / 60).toFixed(1)} min`)
console.log(`Blockaden: ${pct(stats.blockedTurns, stats.actionTurns)} der Züge ab Runde 2 ohne erreichbare freie Stadt und ohne baubare Straße · am Ende eingeschlossen ${pct(stats.blockedPlayers, playerGames)} der Delegationen · fremde Straße an der Startstadt in ${pct(stats.foreignRoadBlocks, stats.actionTurns)} der Züge`)
console.log(`Bot-Rechenzeit ${(stats.cpuMs / stats.decisions).toFixed(3)} ms je Entscheidung`)
if (out) {
  writeFileSync(out, JSON.stringify({ args, seed: seed0, balance: BALANCE, res: RES, ...stats }, null, 1))
  console.log('→', out)
}
