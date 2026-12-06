import { BALANCE } from './balance'
import type { GameState } from './model'

/**
 * Zeit in EUROLITY (seit Regelversion 2):
 * - Es gibt kein Gesamtzeitlimit. `clock.played` ist eine reine Stoppuhr.
 * - Nur die Wissensfrage hat eine Grenze: genau 30 Sekunden ab dem Moment, in dem sie sichtbar ist.
 */
export const QUESTION_SECONDS = BALANCE.question.seconds

/** Verbleibende Antwortzeit der laufenden Frage in Sekunden (ohne die seit der letzten Aktion vergangene Zeit). */
export function questionRemaining(s: GameState) {
  if (!s.question || !s.question.shown) return s.question?.limit ?? QUESTION_SECONDS
  return Math.max(0, s.question.limit - s.clock.question)
}

/** Stoppuhr-Anzeige: 00:00, 08:42, 24:17, 1:05:09 */
export const formatTime = (seconds: number) => {
  const v = Math.max(0, Math.floor(seconds))
  const h = Math.floor(v / 3600)
  const m = Math.floor((v % 3600) / 60)
  const sec = String(v % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${String(m).padStart(2, '0')}:${sec}`
}
