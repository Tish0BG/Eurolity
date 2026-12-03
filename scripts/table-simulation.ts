/**
 * Reproduzierbare Botsimulation der Tischausgaben.
 *
 *   npm run simulate -- --games 600 --seed 30001 --rules 3 --out docs/SIMULATION-3.json
 *   npm run simulate -- --games 1200 --seed 40001 --rules 4 --out docs/SIMULATION-4.json
 *   npm run simulate -- --rules 4 --modules orders=0,specials=0 --out /tmp/ohne.json
 *   npm run simulate -- --rules 4 --variant centerPoints1 --out /tmp/zentren.json
 *
 * Die alte Form `npm run simulate -- 600 30001 datei.json [--neutral]` funktioniert weiterhin.
 */
import { performance } from 'node:perf_hooks'
import { writeFileSync } from 'node:fs'
import { applyAction, createGame, getLegalActions } from '../src/engine/rules'
import { botAction } from '../src/engine/bots'
import { results, cityById } from '../src/engine/missions'
import {
  botNames,
  resources,
  capacity,
  epoch,
  type GameConfig,
  type ModuleId,
} from '../src/engine/model'
import { sectors } from '../src/engine/tableRules'
import { BALANCE_V4, setExperiment, type TableBalance } from '../src/engine/balance'
import { roles } from '../src/data/roles'

const args = process.argv.slice(2)
const flag = (name: string) => {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : undefined
}
const positional = args.filter(
  (a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--neutral')
)
const count = Number(flag('games') ?? positional[0] ?? 600),
  first = Number(flag('seed') ?? positional[1] ?? 30001),
  rules = Number(flag('rules') ?? 3) as 3 | 4,
  out = flag('out') ?? positional[2] ?? 'docs/SIMULATION-' + rules + '.json',
  onlyMode = flag('mode'),
  neutral = args.includes('--neutral')
if (!Number.isInteger(count) || count < 1 || !Number.isInteger(first))
  throw Error('Ungültige Anzahl oder Startwert.')
const modules: Partial<Record<ModuleId, boolean>> = {}
for (const part of (flag('modules') ?? '').split(',').filter(Boolean)) {
  const [k, v] = part.split('=')
  modules[k as ModuleId] = v !== '0' && v !== 'false'
}
const variants: Record<string, Partial<TableBalance>> = {
  centerPoints1: { points: { ...BALANCE_V4.points, center: 1 } },
  bureaucracyMarket: { compass: { ...BALANCE_V4.compass, bureaucracy: 'market' } },
  procureFree: { procure: { onlyWhenBlocked: false } },
  noDiscountCap: { maxDiscount: { classic: 0, strategy: 0 } },
  projectStabilityFree: { project: { ...BALANCE_V4.project, stabilityPerRound: 99 } },
  fundSoft: { fund: { ...BALANCE_V4.fund, failure: 0 } },
  noTension: { stability: { ...BALANCE_V4.stability, tension: 0 } },
}
const variant = flag('variant')
if (variant) {
  if (!variants[variant]) throw Error('Unbekannte Variante: ' + variant)
  setExperiment(variants[variant])
}

const frequencies = () => ({}) as Record<string, number>
const report = {
  compass: neutral ? 'Neutraler Kontrolllauf' : 'Aktiv',
  games: count,
  firstSeed: first,
  groups: frequencies(),
  actions: frequencies(),
  turns: 0,
  rounds: 0,
  spin: frequencies(),
  tradeAccepted: 0,
  tradedPlayers: 0,
  participants: 0,
  repeatTraders: 0,
  points: 0,
  projects: 0,
  goals: 0,
  commonLosses: 0,
  crisisEntries: 0,
  blockedTurns: 0,
  inactiveTurns: 0,
  stabilityAtRoundEnd: frequencies(),
  techBrought: frequencies(),
  stockSum: 0,
  emptyBins: 0,
  capacityBins: 0,
  overflow: 0,
  turnsWithChoices: 0,
  regionGames: frequencies(),
  regionWins: frequencies(),
  personGames: frequencies(),
  personWins: frequencies(),
  cpuMs: 0,
  decisions: 0,
  bySector: Object.fromEntries(
    sectors.map((s) => [
      s.name,
      {
        turns: 0,
        offers: 0,
        builds: 0,
        projects: 0,
        procure: 0,
        market: 0,
        stock: 0,
      },
    ])
  ),
}
// Zusätzliche Kennzahlen ab EUROPA 4.0. Sie verändern die Messung der älteren Felder nicht.
const extra = {
  rules,
  variant: variant ?? null,
  modules,
  mode: onlyMode ?? 'beide',
  offersMade: 0,
  offersAnswered: 0,
  counterOffers: 0,
  rejected: 0,
  overflowByEpoch: frequencies(),
  overflowBySource: frequencies(),
  incomeBySource: frequencies(),
  distinctActionTypes: 0,
  turnsMeasured: 0,
  procureEnabledBuild: 0,
  ordersClaimed: 0,
  specialsBuilt: 0,
  decisionPicks: frequencies(),
  roleGames: frequencies(),
  roleWins: frequencies(),
  seatGames: frequencies(),
  seatWins: frequencies(),
  pointsBySource: frequencies(),
  lowestStability: frequencies(),
  winnerMargin: 0,
}
const inc = (table: Record<string, number>, key: string, n = 1) =>
  (table[key] = (table[key] ?? 0) + n)
const core = ['build', 'route', 'project', 'special', 'tech', 'mission']
for (let n = 0; n < count; n++) {
  const seed = first + n,
    k = n,
    seats = 4 + (k % 3),
    mode = (onlyMode as GameConfig['mode']) ??
      (Math.floor(k / 3) % 2 ? 'strategy' : 'classic')
  const names = Array.from({ length: seats }, (_, i) => botNames[(i + k) % 5])
  const c: GameConfig = {
    rules,
    mode,
    name: 'Rat',
    color: k % 6,
    avatar: 0,
    bots: names.slice(1),
    difficulty: (['Einfach', 'Normal', 'Schwer'] as const)[
      Math.floor(k / 6) % 3
    ],
    autoStart: true,
  }
  if (rules === 4) {
    c.modules = modules
    c.role = k % roles.length
  }
  let s = createGame(c, seed)
  const starts = s.players.map(
      (p) => cityById.get(p.buildings[0].city)!.region
    ),
    tradeCounts = s.players.map(() => 0)
  let drawn = 0,
    progressed = false,
    lowest = s.stability,
    turnTypes = new Set<string>()
  inc(report.groups, mode + '-' + seats)
  for (let limit = 0; s.phase !== 'end'; limit++) {
    if (limit > 1600) throw Error('Partie läuft nicht aus: ' + seed)
    const view = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, bot: names[0] } : p)),
    }
    const ms = performance.now()
    const a = botAction(view)
    report.cpuMs += performance.now() - ms
    report.decisions++
    const t = applyAction(s, a)
    inc(report.actions, a.type === 'build' ? a.kind : a.type)
    if (a.type === 'tech') inc(report.techBrought, String(a.index))
    if (a.type === 'offer') extra.offersMade++
    if (a.type === 'reply') extra.offersAnswered++
    if (t.offer?.counter && !s.offer) extra.counterOffers++
    if (t.table!.trades > s.table!.trades) {
      progressed = true
      report.tradeAccepted++
      const o =
        s.offer ?? (a.type === 'offer' ? { from: s.active, to: a.to } : null)
      if (o) {
        tradeCounts[o.from]++
        tradeCounts[o.to]++
      }
    } else if (
      (a.type === 'offer' && !t.offer) ||
      (a.type === 'reply' && !a.accept)
    )
      extra.rejected++
    if (a.type === 'decide') inc(extra.decisionPicks, t.v4 ? String(s.v4!.choice!.event) + ':' + a.option : '?')
    if (a.type === 'procure') {
      const enabled = getLegalActions(t).some((x) => core.includes(x.type))
      if (enabled) extra.procureEnabledBuild++
    }
    if (s.phase === 'turn' && s.table!.sector !== null && core.includes(a.type))
      turnTypes.add(a.type === 'build' ? a.kind : a.type)
    if (a.type === 'spin') {
      progressed = false
      drawn = t.table!.sector!
      if (neutral) {
        // Drehung, Zufallsfolge und Zugzahl bleiben erhalten. Feld null hat keinen weiteren Preiseffekt.
        t.players[t.active].stock = { ...s.players[s.active].stock }
        t.table!.sector = 0
      }
      const key = sectors[drawn].name
      inc(report.spin, key)
      report.bySector[key].turns++
      const p = t.players[t.active],
        sum = resources.reduce((v, r) => v + p.stock[r], 0)
      report.bySector[key].stock += sum
      report.stockSum += sum
      report.emptyBins += resources.filter((r) => !p.stock[r]).length
      report.capacityBins += resources.filter(
        (r) => p.stock[r] === capacity(t)
      ).length
      const meaningful = getLegalActions(t).filter(
        (a) => !['end', 'procure', 'offer', 'market'].includes(a.type)
      )
      if (!meaningful.length) report.blockedTurns++
      if (meaningful.length >= 2) report.turnsWithChoices++
      extra.distinctActionTypes += new Set(
        meaningful.map((x) => (x.type === 'build' ? x.kind : x.type))
      ).size
      extra.turnsMeasured++
    }
    if (s.phase === 'turn' && s.table!.sector !== null) {
      const x = report.bySector[sectors[drawn].name]
      if (a.type === 'offer') x.offers++
      if (a.type === 'build' || a.type === 'route') x.builds++
      if (a.type === 'project') x.projects++
      if (a.type === 'procure') x.procure++
      if (a.type === 'market') x.market++
    }
    if (
      (s.phase === 'turn' && s.ap > t.ap && a.type !== 'end') ||
      a.type === 'market'
    )
      progressed = true
    if (a.type === 'end') {
      report.turns++
      if (!progressed) report.inactiveTurns++
      turnTypes = new Set()
    }
    if (s.phase === 'income' && t.phase !== 'income')
      for (const p of t.players)
        for (const r of resources) {
          const rows = t.edition!.sources[p.id]
          const gross = rows.reduce((v, x) => v + (x.values[r] ?? 0), 0)
          const lost = Math.max(0, gross - t.edition!.received[p.id][r])
          report.overflow += lost
          inc(extra.overflowByEpoch, String(epoch(t)), lost)
          for (const row of rows) {
            const source = row.label
              .replace(/ in .*$/, '')
              .replace(/^(Erasmus|Stadtfähigkeit).*/, '$1')
            const amount = row.values[r] ?? 0
            if (amount > 0) {
              inc(extra.incomeBySource, source, amount)
              if (lost && gross) inc(extra.overflowBySource, source, (lost * amount) / gross)
            }
          }
        }
    if (s.phase === 'summary') {
      report.rounds++
      inc(report.stabilityAtRoundEnd, String(s.stability))
    }
    lowest = Math.min(lowest, t.stability)
    if (s.stability > 2 && t.stability <= 2) report.crisisEntries++
    if (
      t.players.some((p) =>
        resources.some((r) => p.stock[r] < 0 || p.stock[r] > capacity(t))
      )
    )
      throw Error('Inventarfehler')
    s = t
  }
  const result = results(s)
  inc(extra.lowestStability, String(lowest))
  if (!result.winners.length) report.commonLosses++
  report.projects += s.contributions.filter((c) => c.length === seats).length
  if (s.v4) {
    extra.ordersClaimed += s.v4.orders.claimed.length
    extra.specialsBuilt += s.v4.specials.filter((x) => x !== null).length
  }
  if (result.rows.length > 1)
    extra.winnerMargin += result.rows[0].points - result.rows[1].points
  for (const { p, points, parts, awards } of result.rows) {
    const win = result.winners.includes(p.id) ? 1 / result.winners.length : 0
    report.participants++
    report.goals += p.done.length
    report.points += points
    report.tradedPlayers += Number(tradeCounts[p.id] > 0)
    report.repeatTraders += Number(tradeCounts[p.id] > 1)
    inc(report.regionGames, starts[p.id])
    inc(report.regionWins, starts[p.id], win)
    inc(report.personGames, names[p.id])
    inc(report.personWins, names[p.id], win)
    inc(extra.seatGames, String(p.id))
    inc(extra.seatWins, String(p.id), win)
    for (const [key, v] of Object.entries(parts)) inc(extra.pointsBySource, key, v)
    inc(extra.pointsBySource, 'Preise', awards.reduce((a, b) => a + b, 0))
    if (s.v4) {
      const role = roles[s.v4.roles[p.id]]?.short ?? 'ohne'
      inc(extra.roleGames, role)
      inc(extra.roleWins, role, win)
    }
  }
}
const output = rules === 3 && !variant ? report : { ...report, extra }
writeFileSync(out, JSON.stringify(output, null, 2) + '\n')
const rate = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + ' %' : '–')
console.log(
  [
    count + ' Partien (Regelversion ' + rules + (variant ? ', ' + variant : '') + ')',
    report.turns + ' Züge',
    report.tradeAccepted + ' Geschäfte',
    'Angebote ' + extra.offersMade + ', Annahme ' + rate(report.tradeAccepted, extra.offersMade),
    'Beschaffung je Zug ' + ((report.actions.procure ?? 0) / report.turns).toFixed(3),
    'Überlauf ' + report.overflow,
    'Ø Lager ' + (report.stockSum / report.turns).toFixed(2),
    'Krisen ' + report.crisisEntries + ', Niederlagen ' + report.commonLosses,
    'Ø Aktionsarten ' + (extra.distinctActionTypes / Math.max(1, extra.turnsMeasured)).toFixed(2),
    'Siegquoten ' +
      Object.keys(report.personGames)
        .sort()
        .map((k) => k + ' ' + rate(report.personWins[k] ?? 0, report.personGames[k]))
        .join(', '),
    'ms/Entscheidung ' + (report.cpuMs / report.decisions).toFixed(3),
    '→ ' + out,
  ].join('\n')
)
