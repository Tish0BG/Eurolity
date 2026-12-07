import type { Res, SectorId, Stock } from './balance'

export type Difficulty = 'einfach' | 'normal' | 'schwer'
export type Personality = 'Alexander' | 'Clara' | 'Emil' | 'Sofia' | 'Helena'
export const personalities: Personality[] = ['Alexander', 'Clara', 'Emil', 'Sofia', 'Helena']

export type ColorId = 'blau' | 'rot' | 'gruen' | 'gelb' | 'violett' | 'tuerkis'
export const colorIds: ColorId[] = ['blau', 'rot', 'gruen', 'gelb', 'violett', 'tuerkis']
export const colorHex: Record<ColorId, string> = {
  blau: '#2349b5', // Königsblau
  rot: '#b3202f', // Tiefrot
  gruen: '#0f9d6e', // Smaragd – deutlich heller und blauer als das Waldgrün der Karte
  gelb: '#e9b21b', // Goldgelb
  violett: '#7b3cb8', // Violett
  tuerkis: '#16a6d0', // Türkis
}
export const colorName: Record<ColorId, string> = {
  blau: 'Königsblau',
  rot: 'Tiefrot',
  gruen: 'Smaragd',
  gelb: 'Goldgelb',
  violett: 'Violett',
  tuerkis: 'Türkis',
}
/** Zusätzliches Symbol je Farbe, damit Besitz nicht nur über Farbe erkennbar ist. */
export const colorSymbol: Record<ColorId, string> = {
  blau: '◆',
  rot: '●',
  gruen: '▲',
  gelb: '■',
  violett: '✦',
  tuerkis: '⬢',
}

export interface PlayerConfig {
  name: string
  color: ColorId
  avatar: number
  /** Wappen 0–11 (rein kosmetisch) */
  emblem?: number
  bot: boolean
  personality?: Personality
}
export interface GameConfig {
  players: PlayerConfig[]
  difficulty: Difficulty
  /** Lernpartie: fester Ablauf, keine Fragezeit. */
  tutorial?: boolean
  /** Nur für Tests im Entwicklungsserver: Kompassergebnis des Menschen festlegen (?kompass=aussetzen). */
  testSector?: SectorId
  /** Fragezeit von 30 Sekunden durchsetzen (Standard: ja). Es gibt kein Gesamtzeitlimit. */
  timed?: boolean
  /** Online-Partie (mehrere Menschen, Gastgeber führt die Regeln aus) */
  online?: boolean
}

export type Phase =
  | 'setup' //       SETUP – Wahl der ersten Hauptstadt
  | 'epoch' //       EPOCH_INTRO
  | 'question' //    QUESTION (Einnahmen wurden beim Zugbeginn verbucht: TURN_START + INCOME)
  | 'questionResult' // QUESTION_RESULT
  | 'compass' //     COMPASS
  | 'effect' //      COMPASS_RESULT / SPECIAL_EFFECT (Freie Wahl, Raub, Sabotage)
  | 'actions' //     FREE_ACTIONS
  | 'end' //         GAME_END

/** Stufe 1 = Siedlung, Stufe 2 = Stadt (Regelversion 3: nur noch ein allgemeiner Ausbau). */
export interface Settlement {
  owner: number
  level: 1 | 2
}

export interface PlayerState {
  id: number
  name: string
  color: ColorId
  avatar: number
  /** Wappen 0–11 (rein kosmetisch; ältere Stände ohne Feld nutzen die Spielernummer) */
  emblem?: number
  bot: boolean
  personality: Personality
  stock: Stock
  points: number
  landmarks: string[]
  start: string | null
  stats: PlayerStats
}
export interface PlayerStats {
  roads: number
  settlements: number
  upgrades: number
  correct: number
  answered: number
  trades: number
  robbed: number
  stolen: number
  sabotaged: number
  repaired: number
  lost: number
  skipped: number
  income: Stock
}

export interface QuestionState {
  id: string
  epoch: number
  /** Antwort je Spieler: Index, -1 = keine Antwort in der Zeit, null = steht noch aus. */
  answers: (number | null)[]
  /** Anzeigezeit der Bot-Antworten in Millisekunden (nur Darstellung). */
  botDelay: number[]
  /** Reihenfolge der Antworten: Anzeigeposition i zeigt die Originalantwort order[i] (mit dem Spiel-Seed gemischt). */
  order: number[]
  /** Antwortzeit in Sekunden (fest 30). */
  limit: number
  /** Die Frage ist vollständig sichtbar; erst ab jetzt läuft die Antwortzeit. */
  shown: boolean
  /** Anzeigeposition der richtigen Antwort */
  correct: number
  closed: boolean
}

export interface Offer {
  from: number
  to: number
  give: Stock
  get: Stock
  /** Gegenvorschlag des Empfängers: Die ursprüngliche Seite muss antworten. */
  counter: boolean
}

export interface IncomeRow {
  city: string
  K: number
  I: number
  W: number
  notes: string[]
}

export type LogEntry =
  | { kind: 'pick'; p: number; city: string }
  | { kind: 'epoch'; round: number }
  | { kind: 'turn'; p: number; round: number; pass?: number }
  /** Zweite Runde einer Epoche beginnt. */
  | { kind: 'pass'; round: number; pass: number }
  | { kind: 'income'; p: number; rows: IncomeRow[]; total: Stock }
  | { kind: 'question'; id: string; correct: number[]; answers: number[] }
  | { kind: 'spin'; p: number; sector: SectorId; angle: number }
  | { kind: 'bonus'; p: number; gain: Stock }
  | { kind: 'rob'; p: number; target: number; take: Stock }
  | { kind: 'sabotage'; p: number; target: number; city: string; repaired: boolean; cost: Stock }
  | { kind: 'noTarget'; p: number; sector: SectorId }
  | { kind: 'skipTurn'; p: number }
  | { kind: 'road'; p: number; link: string }
  | { kind: 'settle'; p: number; city: string }
  | { kind: 'upgrade'; p: number; city: string; level: number }
  | { kind: 'invest'; p: number; landmark: string; points: number }
  | { kind: 'offer'; from: number; to: number; give: Stock; get: Stock; counter: boolean }
  | { kind: 'trade'; from: number; to: number; give: Stock; get: Stock; fee: number }
  | { kind: 'decline'; by: number }
  | { kind: 'market'; p: number; give: Res; get: Res; amount: number }
  | { kind: 'end'; p: number }
  | { kind: 'gameEnd'; winners: number[] }

export interface Clock {
  /** Gespielte Zeit der Partie in Sekunden (Stoppuhr, nur Information, ohne Grenze). */
  played: number
  /** Verbrauchte Antwortzeit der laufenden Frage (zählt erst, wenn die Frage sichtbar ist). */
  question: number
}

export interface GameState {
  format: 'EUROLITY'
  /** Regelversion 4 = EUROLITY 1.0: exklusive Straßen, zwei Runden je Epoche, gleich große Kompassfelder, zweite Runde nur Spezialisierung, Aufholregel. */
  rules: 4
  config: GameConfig
  seed: number
  rng: number
  phase: Phase
  /** Epoche (1–5); jede Epoche hat BALANCE.passes Runden. */
  round: number
  /** Runde innerhalb der Epoche (1 oder 2). */
  pass: number
  /** Laufende Nummer des Delegationszuges in der Partie (0 vor dem ersten Zug). */
  turn: number
  /** Reihenfolge der laufenden Runde und Position darin. */
  order: number[]
  slot: number
  active: number
  /** Reihenfolge der Startstadtwahl. */
  setupOrder: number[]
  players: PlayerState[]
  settlements: Record<string, Settlement>
  /** Besitzer je Verbindung. Jede Verbindung gehört höchstens einer Delegation. */
  roads: Record<string, number>
  /** Errichtete Sehenswürdigkeiten: Besitzer bei Fertigstellung. Bleibt für immer. */
  landmarks: Record<string, number>
  question: QuestionState | null
  usedQuestions: string[]
  sector: SectorId | null
  spun: boolean
  offer: Offer | null
  clock: Clock
  log: LogEntry[]
  winners: number[]
  /** Punktestände am Ende jeder Runde (für den Vergleich am Spielende). */
  series: number[][]
}

export interface Timed {
  /** Seit der letzten bestätigten Aktion verstrichene Zeit in Millisekunden. */
  ms?: number
}
export type GameAction = Timed &
  (
    | { type: 'pick'; city: string }
    | { type: 'ack' }
    | { type: 'answer'; player: number; option: number }
    | { type: 'spin' }
    | { type: 'choose'; res: Res }
    | { type: 'rob'; target: number; take: Stock }
    | { type: 'sabotage'; city: string }
    | { type: 'skip' }
    | { type: 'road'; link: string }
    | { type: 'settle'; city: string }
    | { type: 'upgrade'; city: string }
    | { type: 'invest'; landmark: string }
    | { type: 'offer'; to: number; give: Stock; get: Stock }
    | { type: 'reply'; accept: boolean }
    | { type: 'counter'; give: Stock; get: Stock }
    | { type: 'market'; give: Res; get: Res }
    | { type: 'end' }
    | { type: 'tick' }
    /** Die Oberfläche meldet: Die Frage ist vollständig sichtbar und bedienbar. */
    | { type: 'showQuestion' }
  )

/** Deterministischer Zufall (LCG) – Zustand liegt im Spielstand. */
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
