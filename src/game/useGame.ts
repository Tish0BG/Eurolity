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
 *
 * Online (src/net): Der Gastgeber nutzt diese Steuerung unverändert und wendet zusätzlich die Aktionen
 * der Gäste an (`applyFrom`). Getrennte Menschen vertritt nach einer Wartezeit der Computer (`takeover`).
 * Gäste führen keine Regeln aus: Sie zeigen den Zustand des Gastgebers und senden ihre Aktionen.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { decide } from '../core/bots'
import { actorOf, applyAction, validateAction } from '../core/rules'
import type { GameAction, GameState, LogEntry } from '../core/model'
import { autosave, type Session } from '../ui/saves'
import { actionAllowed, OFFER_TIMEOUT } from '../net/room'

export interface NetOptions {
  role: 'host' | 'guest'
  /** eigener Platz */
  seat: number
  /** Gast: aktueller Zustand vom Gastgeber */
  remote?: GameState | null
  /** Gast: Aktion an den Gastgeber senden */
  send?: (a: GameAction) => void
  /** Gastgeber: Plätze getrennter Menschen, die der Computer vertritt */
  takeover?: number[]
  /** Gastgeber: Partie wartet auf eine getrennte Delegation */
  waiting?: boolean
  /** Gastgeber: nach jeder angewandten Aktion (Veröffentlichen, Sichern) */
  onApplied?: (session: Session, a: GameAction) => void
}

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
  net?: NetOptions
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
  const step = useRef({ key: "", at: performance.now(), jitter: 1 })
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.visibilityState === 'hidden')
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  const net = opts.net
  const guest = net?.role === 'guest'
  // Online läuft die Partie für alle weiter, auch wenn der Gastgeber das Menü öffnet oder den Tab wechselt
  const paused = net ? !!net.waiting : opts.paused || hidden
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
      if (optsRef.current.net) optsRef.current.net.onApplied?.(session.current, full)
      else autosave(session.current)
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

  // Zwischenstände der Uhr sichern (nicht bei Gästen – deren Uhr kommt vom Gastgeber)
  useEffect(() => {
    if (guest) return
    const t = setInterval(() => {
      const s = session.current.state
      if (!optsRef.current.paused && s.phase !== 'end' && !s.config.tutorial) apply({ type: 'tick' }, true)
    }, 5000)
    return () => clearInterval(t)
  }, [apply, guest])

  // Gast: Zustand des Gastgebers übernehmen, neue Protokolleinträge melden
  const remote = guest ? net?.remote : null
  useEffect(() => {
    if (!remote) return
    const before = session.current.state
    if (remote === before) return
    session.current = { state: remote, actions: [] }
    last.current = performance.now()
    const fresh = remote.log.length > before.log.length ? remote.log.slice(before.log.length) : []
    if (fresh.length) optsRef.current.onLog(fresh, remote)
    rerender()
  }, [remote])

  /** Gastgeber: Aktion eines Gastes prüfen und anwenden; liefert eine Fehlermeldung oder null. */
  const applyFrom = useCallback(
    (seat: number, a: GameAction) => {
      const cur = session.current.state
      if (!actionAllowed(cur, a, seat)) return 'Diese Aktion ist gerade nicht deine.'
      return apply(a)
    },
    [apply]
  )

  /**
   * Online: Epoche und Auswertung gehen weiter, sobald alle anwesenden Menschen „Weiter“ gedrückt haben
   * (oder nach `autoAck`). Der Gastgeber sammelt die Bestätigungen.
   */
  const acks = useRef<{ key: string; seats: Set<number> }>({ key: '', seats: new Set() })
  const [ackedKey, setAckedKey] = useState('')
  const ackFrom = useCallback(
    (seat: number) => {
      const cur = session.current.state
      if (cur.phase !== 'epoch' && cur.phase !== 'questionResult') return
      const key = `${cur.phase}|${cur.round}|${cur.turn}|${cur.log.length}`
      if (acks.current.key !== key) acks.current = { key, seats: new Set() }
      acks.current.seats.add(seat)
      const tk = optsRef.current.net?.takeover ?? []
      const humans = cur.players.map((_, i) => i).filter((i) => !cur.players[i].bot && !tk.includes(i))
      if (humans.every((i) => acks.current.seats.has(i))) apply({ type: 'ack' })
      else rerender()
    },
    [apply]
  )

  const s = session.current.state
  const ackKey = `${s.phase}|${s.round}|${s.turn}|${s.log.length}`
  const me = net ? net.seat : humanOf(s)
  const takeover = net?.takeover ?? []
  /** Spielt der Computer diesen Platz? (Bot oder vertretener Mensch) */
  const isBot = (p: number) => s.players[p].bot || takeover.includes(p)

  // Automatische Schritte: Bots, Aufdecken der Frage, Ablauf der Fragezeit.
  // Wartezeiten zählen ab Beginn des Spielschritts. Das Sichern der Uhr (tick) erzeugt zwar einen
  // neuen Zustand, beginnt aber keinen neuen Schritt – sonst liefen Wartezeiten über 5 s nie ab.
  const held = !!opts.hold || !!opts.holdIf?.(s)
  const stepKey = [s.phase, s.round, s.slot, s.log.length, s.offer ? 1 : 0, s.question?.shown ? 1 : 0, s.question?.answers.join(',') ?? '', held ? 1 : 0].join('|')
  // Computer handeln wie Menschen nicht im Takt: jede Wartezeit schwankt etwas (0,85- bis 1,3-fach)
  if (step.current.key !== stepKey) step.current = { key: stepKey, at: performance.now(), jitter: 0.85 + Math.random() * 0.45 }
  const after = (ms: number) => Math.max(0, ms - (performance.now() - step.current.at))
  useEffect(() => {
    if (guest || paused || s.phase === 'end' || held) return
    const timed = s.config.timed !== false && !s.config.tutorial
    const bot = (p: number | null, factor = 1) => {
      if (p === null || !isBot(p)) return null
      return setTimeout(() => {
        const cur = session.current.state
        const actor = actorOf(cur)
        if (actor === null || !(cur.players[actor].bot || takeover.includes(actor))) return
        const a = decide(cur, actor)
        if (a && apply(a)) {
          // Ungültige Bot-Entscheidung: Zug sicher beenden statt hängenzubleiben
          if (cur.phase === 'actions' && !cur.offer) apply({ type: 'end' })
          else if (cur.phase === 'effect') apply({ type: 'skip' })
        }
      }, after(opts.botDelay * factor * step.current.jitter))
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
        else if (takeover.some((p) => s.question!.answers[p] === null)) {
          // vertretene Menschen antworten nicht
          timer = setTimeout(() => takeover.forEach((p) => session.current.state.question?.answers[p] === null && apply({ type: 'answer', player: p, option: -1 })), after(1500))
        } else if (timed) {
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
        if (s.sector === 'aussetzen' && !isBot(s.active)) {
          // Online: Wer „Aussetzen“ nicht bestätigt, setzt nach der Bestätigungsfrist automatisch aus
          if (net && s.active !== me) timer = setTimeout(() => apply({ type: 'skip' }), after(opts.autoAck ?? 9000))
        } else timer = bot(s.active, s.sector === 'aussetzen' ? 1.2 : 2.4)
        break
      case 'actions':
        if (s.offer && net && !isBot(actorOf(s)!) && actorOf(s) !== me)
          // Online: Ein Mensch, der nicht antwortet, lehnt nach 30 s ab
          timer = setTimeout(() => apply({ type: 'reply', accept: false }), after(OFFER_TIMEOUT))
        else if (s.offer) timer = bot(actorOf(s), 2.2)
        else if (isBot(s.active)) timer = bot(s.active, s.log[s.log.length - 1]?.kind === 'bonus' || s.log[s.log.length - 1]?.kind === 'spin' ? 2 : 1)
        break
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, paused, held, opts.botDelay, opts.autoAck, opts.revealDelay, apply, elapsed, guest, takeover.join(',')])

  return {
    s,
    me,
    session: session.current,
    /** Aktion der eigenen Delegation; liefert eine deutsche Fehlermeldung oder null. */
    act: (a: GameAction) => {
      if (net && a.type === 'ack') {
        setAckedKey(ackKey)
        if (guest) net.send?.(a)
        else ackFrom(me)
        return null
      }
      // Nur die eigene Delegation handelt (wie online beim Gastgeber geprüft): kein Handeln oder Bauen im fremden Zug
      const cur = session.current.state
      if (a.type !== 'ack' && a.type !== 'tick' && a.type !== 'showQuestion' && (a.type === 'answer' ? a.player !== me : actorOf(cur, a) !== me))
        return 'Du bist gerade nicht am Zug.'
      if (!guest) return apply(a)
      // Gast: vorab prüfen (für sofortige Rückmeldung), dann an den Gastgeber senden
      const problem = validateAction(session.current.state, { ...a, ms: 0 } as GameAction)
      if (problem) return problem
      net?.send?.(a)
      return null
    },
    applyFrom,
    ackFrom,
    /** Online: eigene Bestätigung gesendet, warte auf die anderen */
    ackWaiting: !!net && ackedKey === ackKey,
    check: (a: GameAction) => validateAction(s, { ...a, ms: 0 } as GameAction),
    elapsed,
    paused,
  }
}
export type Game = ReturnType<typeof useGame>
