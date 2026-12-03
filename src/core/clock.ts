import { BALANCE } from './balance'
import type { GameState } from './model'

/**
 * Zeitplan für höchstens 20 Minuten Spielzeit.
 *
 * Zu Beginn jedes Zuges wird die restliche Zeit neu verteilt. Gerechnet wird vorsichtig:
 * Jede kommende Frage zählt mit ihrer vollen Zeit, auch wenn sie meist früher endet.
 * Eingesparte Zeit vergrößert dadurch automatisch die folgenden Zugzeiten.
 * Reicht die Zeit nicht, werden zuerst die Fragen kürzer (mindestens 15 s),
 * dann die Aktionsphasen (mindestens 20 s).
 */
export interface TurnPlan {
  questionLimit: number
  actionLimit: number
  remainingTurns: number
  remainingHumanTurns: number
}

export function remainingTurns(s: GameState) {
  const n = s.players.length
  const humans = s.players.filter((p) => !p.bot).length
  const rest = s.order.slice(s.slot)
  const futureRounds = BALANCE.rounds - s.round
  return {
    all: rest.length + futureRounds * n,
    human: rest.filter((p) => !s.players[p].bot).length + futureRounds * humans,
    epochs: futureRounds,
  }
}

export function planTurn(s: GameState): TurnPlan {
  const t = BALANCE.time
  const q = BALANCE.question
  const left = remainingTurns(s)
  const bots = left.all - left.human
  const avail =
    t.limit -
    s.clock.used -
    left.epochs * t.epochIntro -
    t.finale -
    left.human * t.compassHuman -
    bots * (t.compassBot + t.botActions)
  if (left.human === 0)
    return { questionLimit: q.maxSeconds, actionLimit: t.humanActionsMax, remainingTurns: left.all, remainingHumanTurns: 0 }
  const comfortable = 35
  let Q: number = q.maxSeconds
  let A = (avail - left.all * Q) / left.human
  if (A < comfortable) {
    Q = Math.max(q.minSeconds, Math.min(q.maxSeconds, (avail - left.human * comfortable) / left.all))
    A = (avail - left.all * Q) / left.human
  }
  A = Math.max(t.humanActionsMin, Math.min(t.humanActionsMax, A))
  return {
    questionLimit: Math.round(Q),
    actionLimit: Math.round(A),
    remainingTurns: left.all,
    remainingHumanTurns: left.human,
  }
}

/** Verbleibende Gesamtzeit in Sekunden (nie negativ). */
export const timeLeft = (s: GameState) => Math.max(0, BALANCE.time.limit - s.clock.used)
export const formatTime = (seconds: number) => {
  const v = Math.max(0, Math.ceil(seconds))
  return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0')
}
