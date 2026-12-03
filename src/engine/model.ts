import { balanceFor } from './balance'
export const resources = [
  'kapital',
  'industrie',
  'wissen',
  'diplomatie',
] as const
export type Resource = (typeof resources)[number]
export type ResourceInventory = Record<Resource, number>
export type Cost = Partial<ResourceInventory>
export type BuildingKind = 'office' | 'center' | 'research' | 'culture'
export type Building = {
  city: string
  level: 1 | 2
  extension: 'research' | 'culture' | null
  starting: boolean
}
export const botNames = [
  'Clara',
  'Emil',
  'Sofia',
  'Alexander',
  'Helena',
] as const
export type BotPersonality = (typeof botNames)[number]
export type ModuleId =
  | 'orders'
  | 'specials'
  | 'roles'
  | 'decisions'
  | 'dynMarket'
  | 'regions'
  | 'catchup'
export type GameConfig = {
  rules?: 3 | 4
  /** Nur Regelversion 4: zuschaltbare Module. Fehlende Einträge verwenden die Voreinstellung des Modus. */
  modules?: Partial<Record<ModuleId, boolean>>
  /** Nur Regelversion 4: Spezialisierung der menschlichen Delegation (Index in roles.ts). */
  role?: number
  mode: 'classic' | 'strategy' | 'learn' | 'quick' | 'standard' | 'tutorial'
  name: string
  color: number
  avatar: number
  bots: BotPersonality[]
  difficulty: 'Einfach' | 'Normal' | 'Schwer'
  autoStart: boolean
  demo?: boolean
}
export type PlayerState = {
  id: number
  name: string
  color: number
  avatar: number
  bot: BotPersonality | null
  stock: ResourceInventory
  buildings: Building[]
  routes: string[]
  missions: number[]
  done: number[]
  routeDiscount: boolean
  projectTurn: number[]
}
export type GamePhase =
  | 'draft'
  | 'missions'
  | 'event'
  | 'income'
  | 'turn'
  | 'decision'
  | 'quiz'
  | 'choice'
  | 'summary'
  | 'end'
export type Project = { name: string; unlock: number; cost: Cost }
export type TradeOffer = {
  from: number
  to: number
  give: Resource
  take: Resource
  giveN: number
  takeN: number
  counter: boolean
}
export type GameAction =
  | { type: 'draft'; city: string }
  | { type: 'keep'; discard: number }
  | { type: 'tech'; index: number }
  | { type: 'next' }
  | { type: 'spin' }
  | { type: 'procure'; resource: Resource }
  | { type: 'build'; kind: BuildingKind; city: string }
  | { type: 'route'; route: string }
  | { type: 'project' | 'mission'; index: number }
  | { type: 'market'; give: Resource; take: Resource }
  | {
      type: 'offer'
      to: number
      give: Resource
      take: Resource
      giveN: number
      takeN: number
    }
  | { type: 'reply'; accept: boolean }
  | { type: 'end' }
  | { type: 'vote'; pay: 'kapital' | 'diplomatie' | null }
  | { type: 'answer'; choice: number }
  | { type: 'special'; index: number }
  | { type: 'decide'; option: number }
export type LedgerEntry = {
  /** Runde */
  r: number
  /** Position in der Aktionshistorie */
  t: number
  /** Delegation */
  p: number
  /** Art: route, sea, office, center, research, culture, trade, contribute, project, special, tech, order, region, decision */
  k: string
  /** Zusatz, etwa Handelspartner oder Projektindex */
  x?: number | string
}
export type OpenOrder = { id: number; target: number; since: number }
export type V4State = {
  modules: Record<ModuleId, boolean>
  roles: number[]
  orders: { open: OpenOrder[]; deck: number[]; claimed: { id: number; p: number; r: number }[] }
  specials: (number | null)[]
  choice: { event: number; picks: (number | null)[] } | null
  decided: number[]
  market: number[]
  catchup: number[]
  projectStability: number
  points: { orders: number[]; specials: number[]; decisions: number[]; regions: number[] }
  ledger: LedgerEntry[]
}
export type GameLogEntry = { round: number; text: string }
export type GameState = {
  version: 1 | 2 | 3 | 4
  v4?: V4State
  table?: {
    sector: number | null
    last: number[]
    incoming: number[]
    trades: number
  }
  edition?: {
    tech: number[][]
    used: string[][]
    dynamic: number | null
    drawn: number[]
    program: number | null
    programRound: number
    baseline: {
      builds: number
      routes: number
      points: number
      goals: number
    }[]
    received: ResourceInventory[]
    before: ResourceInventory[]
    sources: { label: string; values: Cost; city?: string }[][]
  }
  config: GameConfig
  seed: number
  rng: number
  round: number
  phase: GamePhase
  active: number
  turn: number
  ap: number
  draft: number
  stability: number
  players: PlayerState[]
  contributions: number[][]
  offer: TradeOffer | null
  retry: boolean
  extraUsed: boolean
  votes: (boolean | null)[]
  quizIndex: number
  asked: number[]
  lastAnswer: string
  history: GameAction[]
  log: GameLogEntry[]
  series: number[][]
}
export const labels: Record<Resource, string> = {
  kapital: 'Kapital',
  industrie: 'Industrie',
  wissen: 'Wissen',
  diplomatie: 'Diplomatie',
}
export const buildingNames: Record<BuildingKind, string> = {
  office: 'Handelsvertretung',
  center: 'Handelszentrum',
  research: 'Forschungszentrum',
  culture: 'Kulturzentrum',
}
export const colors = [
  '#447cb1',
  '#a35056',
  '#54846b',
  '#bf923c',
  '#8767a4',
  '#298e92',
]
export const symbols = ['◆', '●', '▲', '■', '✦', '⬢']
export const roles: Record<BotPersonality, string> = {
  Clara: 'Diplomatin',
  Emil: 'Unternehmer',
  Sofia: 'Wissenschaftlerin',
  Alexander: 'Infrastrukturplaner',
  Helena: 'Strategin',
}
export const balance = {
  ap: { standard: 2, quick: 3, tutorial: 5 },
  market: { early: 3, customs: 2 },
  projectStability: 1,
  fundGain: 2,
  eastWestFee: 1,
  eventIncome: { rebuilding: 1, rome: 1, enlargement: 1, euro: 2 },
  start: { kapital: 5, industrie: 3, wissen: 2, diplomatie: 2 },
  base: { kapital: 2, industrie: 1, wissen: 0, diplomatie: 0 },
  cap: 20,
  stability: 7,
  quickBonus: { kapital: 1, industrie: 1, wissen: 0, diplomatie: 0 },
  costs: {
    office: { kapital: 2, industrie: 1 },
    center: { kapital: 3, industrie: 2 },
    research: { kapital: 2, wissen: 3 },
    culture: { kapital: 2, industrie: 1, diplomatie: 2 },
    route: { kapital: 1, industrie: 2 },
  } as Record<BuildingKind | 'route', Cost>,
  points: {
    office: 1,
    center: 1,
    research: 2,
    culture: 2,
    route: 1,
    marker: 2,
    prize: 3,
    tiedPrize: 2,
  },
  quizChance: { Einfach: 0.45, Normal: 0.68, Schwer: 0.86 },
  crisisCost: 2,
}
export const projects: Project[] = [
  {
    name: 'Europäische Industriegemeinschaft',
    unlock: 1,
    cost: { industrie: 2 },
  },
  { name: 'Europäisches Handelsnetz', unlock: 4, cost: { kapital: 2 } },
  { name: 'Europäischer Bildungsaustausch', unlock: 5, cost: { wissen: 2 } },
  {
    name: 'Grenzüberschreitendes Verkehrsnetz',
    unlock: 6,
    cost: { kapital: 1, industrie: 1 },
  },
  {
    name: 'Europäische Regionalentwicklung',
    unlock: 9,
    cost: { kapital: 1, diplomatie: 1 },
  },
  {
    name: 'Europäische Zukunftsinitiative',
    unlock: 11,
    cost: { wissen: 1, diplomatie: 1 },
  },
]
const classicCalendar = [[0, 1], [2], [3, 4], [5], [6, 7], [8], [9, 10], [11]]
export const totalRounds = (s: GameState) =>
  s.config.mode === 'standard' || s.config.mode === 'strategy'
    ? 12
    : s.version >= 3
      ? 8
      : 6
export const roundEvents = (s: GameState) =>
  totalRounds(s) === 12
    ? [s.round - 1]
    : s.version >= 3
      ? classicCalendar[s.round - 1]
      : [s.round * 2 - 2, s.round * 2 - 1]
export const eventIndex = (s: GameState) => roundEvents(s).at(-1)!
export const capacity = (s: GameState) =>
  s.version >= 3 ? balanceFor(s).cap : balance.cap
export const epoch = (s: GameState) => Math.floor(eventIndex(s) / 2)
/**
 * Marktkurs für den Erwerb von `take`. Reihenfolge der Modifikatoren:
 * Grundkurs der Epoche → dynamischer Markt (nur Strategie-Modul) → Rolle „Händler“ → Kompass.
 * Mindestens 2.
 */
export const rate = (s: GameState, take?: Resource) => {
  if (s.version < 3)
    return eventIndex(s) >= 3 ? balance.market.customs : balance.market.early
  const b = balanceFor(s)
  let n = eventIndex(s) >= 3 ? b.market.customs : b.market.early
  if (take && s.v4?.modules.dynMarket) n += s.v4.market[resources.indexOf(take)] - 1
  if (s.v4 && s.v4.roles[s.active] === 5) n -= 1
  if (s.table?.sector === 4) n -= 1
  if (s.table?.sector === 7 && b.compass.bureaucracy === 'market') n += 1
  return Math.max(2, n)
}
export function random(s: { rng: number }) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
  return s.rng / 4294967296
}
export function shuffle<T>(s: { rng: number }, list: readonly T[]) {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export const costText = (cost: Cost) =>
  resources
    .filter((r) => cost[r])
    .map((r) => cost[r] + ' ' + labels[r])
    .join(' · ')
export const totalStock = (p: PlayerState) =>
  resources.reduce((n, r) => n + p.stock[r], 0)

export const modern = (mode: GameConfig['mode']) =>
  ['classic', 'strategy', 'learn'].includes(mode)
export const classic = (s: GameState) =>
  s.config.mode === 'classic' || s.config.mode === 'learn'
export const modeName = (s: GameState) =>
  ({
    classic: 'Klassisches EUROPA',
    strategy: 'Strategiemodus',
    learn: 'Lernpartie',
    quick: 'Schnellspiel · Originalregeln',
    standard: 'Standardspiel · Originalregeln',
    tutorial: 'Tutorial · Originalregeln',
  })[s.config.mode]
export const emptyStock = (): ResourceInventory => ({
  kapital: 0,
  industrie: 0,
  wissen: 0,
  diplomatie: 0,
})
export const editionBalance = {
  centerCost: { kapital: 2, industrie: 1 },
  centerPoints: 2,
  techPoints: 1,
  classicAP: 2,
  classicBonus: { kapital: 1, industrie: 1 },
  fund: 2,
  assemblyCost: 1,
  pressureRounds: [5, 9, 11],
  pressure: 2,
}
