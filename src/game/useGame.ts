/**
 * Spielsteuerung der Oberfläche.
 *
 * - Jede Aktion trägt die seit der letzten Aktion vergangene Zeit (ms). Die Engine
 *   summiert daraus die Spielzeit; ein Neuladen setzt deshalb keine Uhr zurück.
 * - Alle 5 Sekunden wird ein „tick“ gespeichert, damit auch Wartezeit erhalten bleibt.
 * - Zeitüberschreitungen werden als eigene Aktionen gemeldet (Antwort −1, Zugende).
 * - Bots entscheiden über dieselbe Engine wie im Simulator.
 */
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { BALANCE } from '../core/balance'
import { decide } from '../core/bots'
import { actorOf, applyAction, validateAction } from '../core/rules'
import type { GameAction, GameState, LogEntry } from '../core/model'
import { autosave, type Session } from '../ui/saves'

export interface GameOptions {
  /** Grundverzögerung der Bots in Millisekunden */
  botDelay: number
  paused: boolean
  /** Darstellung von Ergebnissen, bevor es weitergeht (ms) */
  resultDelay: number
  onLog: (entries: LogEntry[], s: GameState) => void
}

export function humanOf(s: GameState) {
  const i = s.players.findIndex((p) => !p.bot)
  return i < 0 ? 0 : i
}

export function useGame(initial: Session, opts: GameOptions) {
  const session = useRef<Session>(initial)
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  const last = useRef(performance.now())
  const pausedAt = useRef<number | null>(null)
  const step = useRef({ key: "", at: performance.now() })
  const optsRef = useRef(opts)
  optsRef.current = opts

  const elapsed = useCallback(() => {
    const now = pausedAt.current ?? performance.now()
    return Math.max(0, now - last.current)
  }, [])

  const apply = useCallback(
    (a: GameAction, silent = false) => {
      const ms = Math.round(elapsed())
      const full = { ...a, ms } as GameAction
      const before = session.current.state
      const problem = validateAction(before, full)
      if (problem) return problem
      const after = applyAction(before, full)
      session.current = { state: after, actions: [...session.current.actions, full] }
      last.current = pausedAt.current ?? performance.now()
      autosave(session.current)
      if (!silent) {
        const fresh = after.log.slice(before.log.length)
        if (fresh.length) optsRef.current.onLog(fresh, after)
      }
      rerender()
      return null
    },
    [elapsed]
  )

  // Pause (Menü geöffnet): Zeit läuft nicht weiter
  useEffect(() => {
    if (opts.paused && pausedAt.current === null) pausedAt.current = performance.now()
    if (!opts.paused && pausedAt.current !== null) {
      last.current += performance.now() - pausedAt.current
      step.current.at += performance.now() - pausedAt.current
      pausedAt.current = null
      rerender()
    }
  }, [opts.paused])

  // Zwischenstände der Uhr sichern
  useEffect(() => {
    const t = setInterval(() => {
      const s = session.current.state
      if (!optsRef.current.paused && s.phase !== 'end' && !s.config.tutorial) apply({ type: 'tick' }, true)
    }, 5000)
    return () => clearInterval(t)
  }, [apply])

  const s = session.current.state
  const me = humanOf(s)

  // Automatische Schritte: Bots, Zeitüberschreitungen.
  // Wartezeiten zählen ab Beginn des Spielschritts. Das Sichern der Uhr (tick) erzeugt zwar einen
  // neuen Zustand, beginnt aber keinen neuen Schritt – sonst liefen Wartezeiten über 5 s nie ab.
  const stepKey = [s.phase, s.round, s.slot, s.log.length, s.offer ? 1 : 0, s.question?.answers.join(',') ?? ''].join('|')
  if (step.current.key !== stepKey) step.current = { key: stepKey, at: performance.now() }
  const after = (ms: number) => Math.max(0, ms - (performance.now() - step.current.at))
  useEffect(() => {
    if (opts.paused || s.phase === 'end') return
    const timed = s.config.timed !== false && !s.config.tutorial
    const bot = (p: number | null, factor = 1) => {
      if (p === null || !s.players[p].bot) return null
      return setTimeout(() => {
        const cur = session.current.state
        const actor = actorOf(cur)
        if (actor === null || !cur.players[actor].bot) return
        const a = decide(cur, actor)
        if (a && apply(a)) {
          // Ungültige Bot-Entscheidung: Zug sicher beenden statt hängenzubleiben
          if (cur.phase === 'actions' && !cur.offer) apply({ type: 'end' })
          else if (cur.phase === 'effect') apply({ type: 'skip' })
        }
      }, after(opts.botDelay * factor))
    }
    let timer: ReturnType<typeof setTimeout> | null = null
    const remaining = (limitS: number, usedS: number) => Math.max(0, (limitS - usedS) * 1000 - elapsed())
    switch (s.phase) {
      case 'setup':
        timer = bot(s.setupOrder[s.slot], 1.2)
        break
      case 'epoch':
        timer = setTimeout(() => apply({ type: 'ack' }), after(s.config.tutorial ? 600000 : BALANCE.time.epochIntro * 1000))
        break
      case 'questionResult':
        timer = setTimeout(() => apply({ type: 'ack' }), after(opts.resultDelay))
        break
      case 'question':
        if (timed && s.question) {
          timer = setTimeout(() => {
            const cur = session.current.state
            if (cur.phase !== 'question' || !cur.question) return
            cur.question.answers.forEach((a, p) => {
              if (a === null && !cur.players[p].bot) apply({ type: 'answer', player: p, option: -1 })
            })
          }, remaining(s.clock.questionLimit, s.clock.question) + 200)
        }
        break
      case 'compass':
        timer = s.players[s.active].bot ? bot(s.active, 1.4) : timed ? setTimeout(() => apply({ type: 'spin' }), after(20000)) : null
        break
      case 'effect':
        timer = bot(s.active, 3.2)
        break
      case 'actions':
        if (s.offer) timer = bot(actorOf(s), 2.2)
        else if (s.players[s.active].bot) timer = bot(s.active, s.log[s.log.length - 1]?.kind === 'bonus' || s.log[s.log.length - 1]?.kind === 'spin' ? 3 : 1)
        else if (timed) timer = setTimeout(() => apply({ type: 'end', timeout: true }), remaining(s.clock.actionLimit, s.clock.actions) + 300)
        break
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [s, opts.paused, opts.botDelay, apply, elapsed])

  return {
    s,
    me,
    session: session.current,
    /** Aktion der eigenen Delegation; liefert eine deutsche Fehlermeldung oder null. */
    act: (a: GameAction) => apply(a),
    check: (a: GameAction) => validateAction(s, { ...a, ms: 0 } as GameAction),
    elapsed,
    budget: BALANCE.time,
  }
}
export type Game = ReturnType<typeof useGame>
