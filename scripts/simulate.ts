import { writeFileSync } from 'node:fs'
import {
  createGame,
  applyAction,
  actionPrice,
  validateAction,
} from '../src/engine/rules'
import { botAction } from '../src/engine/bots'
import { results, cityById } from '../src/engine/missions'
import {
  botNames,
  resources,
  rate,
  balance,
  type BotPersonality,
  type GameConfig,
} from '../src/engine/model'
import { assembly, incomeRows } from '../src/engine/economy'
import { technologies, dynamics } from '../src/data/strategy'
import { questions } from '../src/data/history'
const games = Number(process.argv[2] ?? 320)
if (!Number.isInteger(games) || games < 1 || games > 10000)
  throw Error('Anzahl muss zwischen 1 und 10 000 liegen.')
const metrics = {
  games,
  modes: {
    classic: { games: 0, turns: 0, actions: 0, points: 0, players: 0 },
    strategy: { games: 0, turns: 0, actions: 0, points: 0, players: 0 },
  },
  technology: {} as Record<string, number>,
  dynamic: {} as Record<string, number>,
  effects: {} as Record<string, number>,
  roundsByStability: {} as Record<string, number>,
  emptyTurns: 0,
  crisisEntries: 0,
  rounds: 0,
  crisisRounds: 0,
  collectiveLosses: 0,
  completedProjects: 0,
  completedMissions: 0,
  earnedPoints: 0,
  participants: 0,
  minStability: 10,
  byAction: {} as Record<string, number>,
  spent: { kapital: 0, industrie: 0, wissen: 0, diplomatie: 0 },
  personalities: {} as Record<
    string,
    { games: number; wins: number; points: number }
  >,
  seats: Array.from({ length: 4 }, () => ({ games: 0, wins: 0 })),
  startingRegions: {} as Record<string, { games: number; wins: number }>,
}
for (let n = 0; n < games; n++) {
  const seed = 1001 + n,
    standard = n % 2 === 0,
    count = 2 + (Math.floor(n / 2) % 3)
  const personalities = Array.from(
    { length: count },
    (_, i) => botNames[(n + i) % 5]
  )
  const c: GameConfig = {
    name: personalities[0],
    mode: standard ? 'strategy' : 'classic',
    avatar: 0,
    color: 0,
    bots: personalities.slice(1),
    difficulty: ['Einfach', 'Normal', 'Schwer'][
      Math.floor(n / 3) % 3
    ] as GameConfig['difficulty'],
    autoStart: true,
  }
  let s = createGame(c, seed)
  const mode = metrics.modes[standard ? 'strategy' : 'classic']
  mode.games++
  const starts = s.players.map((p) => cityById.get(p.buildings[0].city)!.region)
  for (let limit = 0; s.phase !== 'end'; limit++) {
    if (limit >= 1200) throw Error('Simulation läuft nicht aus.')
    const decisionView = {
      ...s,
      players: s.players.map((p, i) =>
        i === 0 ? { ...p, bot: personalities[0] } : p
      ),
    }
    let a = botAction(decisionView)
    if (s.phase === 'quiz') {
      const q = questions[s.quizIndex]
      a = {
        type: 'answer',
        choice:
          (Math.imul(s.rng, 16807) >>> 0) / 4294967296 <
          balance.quizChance[c.difficulty]
            ? q.correct
            : -1,
      }
    }
    const err = validateAction(s, a)
    if (err) throw Error(err)
    if (a.type === 'next' && s.phase === 'summary') {
      metrics.rounds++
      if (s.stability <= 2) metrics.crisisRounds++
    }
    if (a.type === 'end') {
      mode.turns++
      if (s.ap === 2) metrics.emptyTurns++
    }
    if (a.type === 'tech') {
      const k = technologies[a.index].name
      metrics.technology[k] = (metrics.technology[k] ?? 0) + 1
    }
    if (s.phase === 'income') {
      const d = s.edition!.dynamic
      if (d !== null) {
        const k = dynamics[d].name
        metrics.dynamic[k] = (metrics.dynamic[k] ?? 0) + 1
      }
      for (const player of s.players)
        for (const row of incomeRows(s, player)) {
          if ([...technologies, ...dynamics].some((e) => e.name === row.label))
            metrics.effects[row.label] =
              (metrics.effects[row.label] ?? 0) +
              Object.values(row.values).reduce((a, b) => a + b, 0)
        }
    }
    if (a.type === 'next' && s.phase === 'summary')
      metrics.roundsByStability[s.stability] =
        (metrics.roundsByStability[s.stability] ?? 0) + 1
    const code = a.type === 'build' ? a.kind : a.type
    metrics.byAction[code] = (metrics.byAction[code] ?? 0) + 1
    const { cost, modifiers } = actionPrice(s, a)
    for (const m of modifiers)
      metrics.effects[m.name] = (metrics.effects[m.name] ?? 0) + m.n
    for (const r of resources) metrics.spent[r] += cost[r] ?? 0
    if (a.type === 'market') metrics.spent[a.give] += rate(s)
    if (a.type === 'vote' && a.pay && !assembly(s)) metrics.spent[a.pay] += 2
    const previous = s
    s = applyAction(s, a)
    if (previous.phase === 'turn' && s.ap < previous.ap && a.type !== 'end')
      mode.actions++
    if (previous.stability > 2 && s.stability <= 2) metrics.crisisEntries++
    if (
      previous.phase === 'decision' &&
      assembly(previous) &&
      s.phase !== 'decision'
    )
      for (const pl of s.players)
        metrics.spent.kapital +=
          previous.players[pl.id].stock.kapital - pl.stock.kapital
    if (
      s.players.some((p) =>
        resources.some((r) => p.stock[r] < 0 || p.stock[r] > 20)
      )
    )
      throw Error('Inventar außerhalb der Grenzen.')
    metrics.minStability = Math.min(metrics.minStability, s.stability)
  }
  const out = results(s)
  if (!out.winners.length) metrics.collectiveLosses++
  metrics.completedProjects += s.contributions.filter(
    (x) => x.length === s.players.length
  ).length
  for (const { p, points } of out.rows) {
    const person: BotPersonality = personalities[p.id],
      win = out.winners.includes(p.id) ? 1 / out.winners.length : 0
    const v = (metrics.personalities[person] ??= {
      games: 0,
      wins: 0,
      points: 0,
    })
    v.games++
    v.wins += win
    v.points += points
    metrics.seats[p.id].games++
    metrics.seats[p.id].wins += win
    mode.points += points
    mode.players++
    metrics.earnedPoints += points
    metrics.participants++
    metrics.completedMissions += p.done.length
    const g = (metrics.startingRegions[starts[p.id]] ??= { games: 0, wins: 0 })
    g.games++
    g.wins += win
  }
}
console.log(JSON.stringify(metrics, null, 2))
if (process.argv.includes('--report'))
  writeFileSync('docs/SIMULATION.json', JSON.stringify(metrics, null, 2) + '\n')
