/**
 * Regeln eines Online-Raums (ohne Netzwerkzugriff, testbar).
 *
 * Gastgeber-Prinzip: Nur der Gastgeber führt die Spielregeln aus (dieselbe Engine wie offline).
 * Gäste senden Absichten (Aktionen); der Gastgeber prüft, ob der Absender diese Aktion ausführen darf,
 * wendet sie an und veröffentlicht den neuen Zustand. Was noch geheim ist (richtige Antwort,
 * fremde Antworten vor der Auflösung, Seed), wird vor dem Veröffentlichen entfernt.
 */
import { personalities, colorIds, type ColorId, type Difficulty, type GameAction, type GameConfig, type GameState } from '../core/model'
import { actorOf } from '../core/rules'

/** Zeichen ohne Verwechslungsgefahr (kein 0/O, 1/I/L) */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
export function newCode(rnd = Math.random) {
  let c = ''
  for (let i = 0; i < CODE_LENGTH; i++) c += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)]
  return c
}
export function normalizeCode(s: string) {
  return s
    .toUpperCase()
    .split('')
    .filter((ch) => CODE_CHARS.includes(ch))
    .join('')
    .slice(0, CODE_LENGTH)
}

export interface Member {
  name: string
  color: ColorId
  avatar: number
  emblem: number
  ready: boolean
  online: boolean
  /** Herzschlag: zählt alle paar Sekunden hoch, solange der Tab offen ist */
  beat: number
  /** Beitrittszeitpunkt (Reihenfolge der Plätze) */
  joined: number
}
export type RoomStatus = 'lobby' | 'playing' | 'ended' | 'closed'
export interface Meta {
  host: string
  status: RoomStatus
  seats: number
  difficulty: Difficulty
  created: number
  /** Platz je Teilnehmer (ab Spielbeginn) */
  seatOf?: Record<string, number>
  /** Die Partie wartet auf eine getrennte Delegation: Platz und verbleibende Sekunden */
  wait?: { seat: number; left: number } | null
  /** Plätze, die der Computer vorübergehend übernimmt */
  takeover?: number[]
  hostBeat?: number
}

export interface LobbySeat {
  kind: 'host' | 'guest' | 'bot'
  uid?: string
  name: string
  color: ColorId
  avatar: number
  emblem: number
  ready: boolean
  online: boolean
}

/** Plätze im Warteraum: Gastgeber zuerst, dann Gäste in Beitrittsreihenfolge, Rest Computer. Farben sind eindeutig. */
export function lobbySeats(meta: Meta, members: Record<string, Member>): LobbySeat[] {
  const host = members[meta.host]
  const guests = Object.entries(members)
    .filter(([u]) => u !== meta.host)
    .sort((a, b) => a[1].joined - b[1].joined)
    .slice(0, meta.seats - 1)
  const seats: LobbySeat[] = []
  const used = new Set<ColorId>()
  const take = (want: ColorId) => {
    const c = !used.has(want) ? want : colorIds.find((x) => !used.has(x))!
    used.add(c)
    return c
  }
  if (host) seats.push({ kind: 'host', uid: meta.host, name: host.name || 'Gastgeber', color: take(host.color), avatar: host.avatar, emblem: host.emblem, ready: true, online: host.online })
  for (const [uid, m] of guests) seats.push({ kind: 'guest', uid, name: m.name || 'Gast', color: take(m.color), avatar: m.avatar, emblem: m.emblem, ready: !!m.ready, online: m.online !== false })
  let k = 0
  while (seats.length < meta.seats) {
    const name = personalities[k] ?? `Computer ${k + 1}`
    seats.push({ kind: 'bot', name, color: take(colorIds[(seats.length * 2) % colorIds.length]), avatar: (7 + k * 5) % 30, emblem: (3 + k) % 12, ready: true, online: true })
    k++
  }
  return seats
}
export function canStart(seats: LobbySeat[]) {
  return seats.every((x) => x.kind !== 'guest' || (x.ready && x.online))
}

/** Spielkonfiguration aus dem Warteraum: Menschen mit `bot: false`, Computer mit Persönlichkeit. */
export function configFrom(meta: Meta, seats: LobbySeat[]): { config: GameConfig; seatOf: Record<string, number> } {
  const seatOf: Record<string, number> = {}
  let k = 0
  const players = seats.map((x, i) => {
    if (x.uid) seatOf[x.uid] = i
    if (x.kind === 'bot') {
      const personality = personalities[k++ % personalities.length]
      return { name: x.name, color: x.color, avatar: x.avatar, emblem: x.emblem, bot: true, personality }
    }
    return { name: x.name.trim() || 'Delegation', color: x.color, avatar: x.avatar, emblem: x.emblem, bot: false }
  })
  return { config: { difficulty: meta.difficulty, players, online: true }, seatOf }
}

/** Darf die Delegation auf `seat` diese Aktion senden? Systemaktionen (ack, tick, showQuestion) nie. */
export function actionAllowed(s: GameState, a: GameAction, seat: number): boolean {
  if (a.type === 'ack' || a.type === 'tick' || a.type === 'showQuestion') return false
  if (a.type === 'answer') return a.player === seat && s.phase === 'question' && !!s.question?.shown && s.question.answers[seat] === null
  return actorOf(s, a) === seat
}

/** Markierung „hat geantwortet, Antwort noch verdeckt“ */
export const HIDDEN = -2
/** Öffentliche Sicht: ohne Seed, ohne richtige Antwort und ohne fremde Antworten, solange die Frage offen ist. Das Protokoll wird getrennt verteilt. */
export function maskState(s: GameState): Omit<GameState, 'log'> & { logLen: number } {
  const { log, ...rest } = s
  const pub = { ...rest, seed: 0, rng: 0, logLen: log.length } as Omit<GameState, 'log'> & { logLen: number }
  if (s.question && !s.question.closed) pub.question = { ...s.question, correct: -1, answers: s.question.answers.map((x) => (x === null ? null : HIDDEN)) }
  return pub
}
/** Zustand aus öffentlicher Sicht und Protokoll; die eigene, schon abgegebene Antwort bleibt sichtbar. */
export function composeState(pub: Omit<GameState, 'log'> & { logLen: number }, log: GameState['log'], seat: number, myAnswer?: { id: string; option: number }): GameState | null {
  if (log.length < pub.logLen) return null
  const { logLen, ...rest } = pub
  const s = { ...rest, log: log.slice(0, logLen) } as GameState
  if (s.question && !s.question.closed && myAnswer && myAnswer.id === s.question.id && (s.question.answers[seat] === HIDDEN || s.question.answers[seat] === null)) {
    s.question = { ...s.question, answers: s.question.answers.map((x, i) => (i === seat ? myAnswer.option : x)) }
  }
  return s
}

/** Zeit bis ein getrennter Mensch vom Computer vertreten wird (Sekunden) */
export const WAIT_SECONDS = 60
/** Kein Herzschlag seit so vielen Millisekunden → gilt als getrennt */
export const BEAT_TIMEOUT = 10000
export const BEAT_EVERY = 3000
/** Fragen zur Auflösung / Epochenkarte bestätigen sich online nach dieser Zeit von selbst */
export const ONLINE_AUTO_ACK = 9000
/** Antwortzeit auf ein Handelsangebot (online), danach gilt es als abgelehnt */
export const OFFER_TIMEOUT = 30000
/** Nach so vielen Minuten ohne Gastgeber wird der Raum aufgegeben */
export const HOST_GONE_MINUTES = 5
