/**
 * Spielsteuerung der Oberfläche.
 *
 * - Jede Aktion trägt die seit der letzten Aktion vergangene Zeit (ms). Die Engine
 *   summiert daraus die Spielzeit; ein Neuladen setzt deshalb keine Uhr zurück.
 * - Alle 5 Sekunden wird ein „tick“ gespeichert, damit auch Wartezeit erhalten bleibt.
 * - Es gibt kein Gesamtzeitlimit und keinen automatischen Zugabschluss. Nur die Wissensfrage
 *   läuft ab: 30 s ab dem Aufdecken der Karte (Aktion `showQuestion`), danach Antwort −1.
 * - Die Uhr steht still, solange das Menü offen oder der Tab verborgen ist.
 * - Bots entscheiden über dieselbe Engine wie im Simulator.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { decide } from '../core/bots'
import { actorOf, applyAction, validateAction } from '../core/rules'
import type { GameAction, GameState, LogEntry } from '../core/model'
import { autosave, type Session } from '../ui/saves'

export interface GameOptions {
  /** Grundverzögerung der Bots in Millisekunden */
  botDelay: number
  paused: boolean
  /** Automatische Bestätigung von Epoche und Auswertung (ms); null = nur per Klick („Weiter“) */
  autoAck: number | null
  /** Dauer der Zieh- und Dreh-Animation der Fragekarte (ms); erst danach läuft die Antwortzeit */
  revealDelay: number
  /** Hält Bots und das Aufdecken der Frage an, solange eine wichtige Meldung offen ist */
  hold?: boolean
  /** Zusätzliche Haltebedingung aus dem aktuellen Zustand (z. B. Kompass dreht noch) */
  holdIf?: (s: GameState) => boolean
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
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.visibilityState === 'hidden')
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  const paused = opts.paused || hidden
  const optsRef = useRef({ ...opts, paused })
  optsRef.current = { ...opts, paused }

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

  // Pause (Menü geöffnet oder Tab verborgen): Zeit läuft nicht weiter
  useEffect(() => {
    if (paused && pausedAt.current === null) pausedAt.current = performance.now()
    if (!paused && pausedAt.current !== null) {
      last.current += performance.now() - pausedAt.current
      step.current.at += performance.now() - pausedAt.current
      pausedAt.current = null
      rerender()
    }
  }, [paused])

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

  // Automatische Schritte: Bots, Aufdecken der Frage, Ablauf der Fragezeit.
  // Wartezeiten zählen ab Beginn des Spielschritts. Das Sichern der Uhr (tick) erzeugt zwar einen
  // neuen Zustand, beginnt aber keinen neuen Schritt – sonst liefen Wartezeiten über 5 s nie ab.
  const held = !!opts.hold || !!opts.holdIf?.(s)
  const stepKey = [s.phase, s.round, s.slot, s.log.length, s.offer ? 1 : 0, s.question?.shown ? 1 : 0, s.question?.answers.join(',') ?? '', held ? 1 : 0].join('|')
  if (step.current.key !== stepKey) step.current = { key: stepKey, at: performance.now() }
  const after = (ms: number) => Math.max(0, ms - (performance.now() - step.current.at))
  useEffect(() => {
    if (paused || s.phase === 'end' || held) return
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
    switch (s.phase) {
      case 'setup':
        timer = bot(s.setupOrder[s.slot], 1.2)
        break
      case 'epoch':
      case 'questionResult':
        if (opts.autoAck !== null && !s.config.tutorial) timer = setTimeout(() => apply({ type: 'ack' }), after(opts.autoAck))
        break
      case 'question':
        if (!s.question) break
        if (!s.question.shown) timer = setTimeout(() => apply({ type: 'showQuestion' }), after(opts.revealDelay))
        else if (timed) {
          const left = Math.max(0, (s.question.limit - s.clock.question) * 1000 - elapsed())
          timer = setTimeout(() => {
            const cur = session.current.state
            if (cur.phase !== 'question' || !cur.question) return
            cur.question.answers.forEach((a, p) => {
              if (a === null && !cur.players[p].bot) apply({ type: 'answer', player: p, option: -1 })
            })
          }, left + 200)
        }
        break
      case 'compass':
        timer = bot(s.active, 1.4)
        break
      case 'effect':
        timer = bot(s.active, 3.2)
        break
      case 'actions':
        if (s.offer) timer = bot(actorOf(s), 2.2)
        else if (s.players[s.active].bot) timer = bot(s.active, s.log[s.log.length - 1]?.kind === 'bonus' || s.log[s.log.length - 1]?.kind === 'spin' ? 3 : 1)
        break
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [s, paused, held, opts.botDelay, opts.autoAck, opts.revealDelay, apply, elapsed])

  return {
    s,
    me,
    session: session.current,
    /** Aktion der eigenen Delegation; liefert eine deutsche Fehlermeldung oder null. */
    act: (a: GameAction) => apply(a),
    check: (a: GameAction) => validateAction(s, { ...a, ms: 0 } as GameAction),
    elapsed,
    paused,
  }
}
export type Game = ReturnType<typeof useGame>
