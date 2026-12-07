/**
 * Präsentationswarteschlange: macht aus neuen Logeinträgen große Meldungen in fester Reihenfolge.
 *
 * - Kritisch (needsAck): Raub gegen mich, Sabotage mit Reparatur, Verlust einer Siedlung, Aussetzen.
 *   Diese Fenster schließen sich nie von selbst; sie warten auf „Verstanden“.
 *   (Eingehende Handelsangebote haben bereits ein eigenes Fenster, das auf eine Antwort wartet.)
 * - Erfolg (schließt sich selbst): eigene Sehenswürdigkeit, neue Siedlung oder Stadt, eigener Raub, Kompassbonus.
 * - Zugbeginn: eigener Zug groß, fremder Zug kompakt, danach der Hinweis auf die Geschichtsfrage.
 * - Eigenes Aussetzen zeigt das Kompassfenster („Verstanden“ beendet den Zug); fremdes Aussetzen ist ein Banner.
 * Solange eine Meldung läuft, hält `useGame` Computerzüge und das Aufdecken der Frage zurück (`hold`).
 * Die Spielregeln ändern sich dadurch nicht; Zeitstempel der Aktionen bleiben gültig.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { capitalById } from '../core/map'
import { BALANCE } from '../core/balance'
import type { GameState, LogEntry } from '../core/model'
import type { Stock } from '../core/balance'
import { landmarkById } from '../data/landmarks'

export type PresKind = 'rob' | 'repair' | 'loss' | 'skip' | 'skipOther' | 'landmark' | 'city' | 'robbed' | 'bonus' | 'turnMine' | 'turnOther' | 'questionIntro' | 'pass'
export interface Presentation {
  id: number
  kind: PresKind
  /** Höher = früher gezeigt */
  priority: number
  needsAck: boolean
  /** Mindestdauer in ms (bei Meldungen ohne Bestätigung: Anzeigedauer) */
  minMs: number
  /** kleine Zeile über dem Titel (z. B. „Epoche 2 · Runde 1 von 2“) */
  kicker?: string
  title: string
  text: string
  tone: 'bad' | 'good' | 'turn'
  /** Verursacher (Spielerindex), falls vorhanden */
  actor?: number
  city?: string
  amount?: Stock
}

const cityName = (id: string) => capitalById.get(id)?.name ?? id

/** Leitet Präsentationen aus neuen Logeinträgen ab (rein, testbar). */
export function presentationsFor(s: GameState, entries: LogEntry[], me: number, nextId: () => number): Presentation[] {
  const out: Presentation[] = []
  const name = (p: number) => s.players[p]?.name ?? '?'
  for (const e of entries) {
    switch (e.kind) {
      case 'rob':
        if (e.target === me)
          out.push({ id: nextId(), kind: 'rob', priority: 9, needsAck: true, minMs: 600, title: 'Du wurdest beraubt', text: `${name(e.p)} nimmt dir Ressourcen ab.`, tone: 'bad', actor: e.p, amount: e.take })
        else if (e.p === me)
          out.push({ id: nextId(), kind: 'robbed', priority: 4, needsAck: false, minMs: 2200, title: 'Raub erfolgreich', text: `Du nimmst ${name(e.target)} Ressourcen ab.`, tone: 'good', actor: e.target, amount: e.take })
        break
      case 'sabotage':
        if (e.target !== me) break
        if (e.repaired)
          out.push({
            id: nextId(),
            kind: 'repair',
            priority: 9,
            needsAck: true,
            minMs: 600,
            title: 'Sabotage – Reparatur',
            text: `${name(e.p)} hat deine Siedlung in ${cityName(e.city)} sabotiert. Die Reparatur wurde automatisch bezahlt.`,
            tone: 'bad',
            actor: e.p,
            city: e.city,
            amount: e.cost,
          })
        else
          out.push({
            id: nextId(),
            kind: 'loss',
            priority: 10,
            needsAck: true,
            minMs: 600,
            title: 'Siedlung verloren',
            text: `${name(e.p)} hat deine Siedlung in ${cityName(e.city)} sabotiert. Du konntest die Reparatur nicht bezahlen, die Siedlung ist verloren.`,
            tone: 'bad',
            actor: e.p,
            city: e.city,
          })
        break
      case 'skipTurn':
        // Eigenes Aussetzen bestätigt das Kompassfenster; fremdes kurz als Banner
        if (e.p !== me) out.push({ id: nextId(), kind: 'skipOther', priority: 4, needsAck: false, minMs: 1800, kicker: 'Europakompass', title: `${name(e.p)} setzt aus`, text: '', tone: 'bad', actor: e.p })
        break
      case 'pass':
        out.push({ id: nextId(), kind: 'pass', priority: 7, needsAck: false, minMs: 2200, kicker: `Epoche ${e.round}`, title: 'Zweite Runde', text: 'Jede Delegation ist noch einmal am Zug.', tone: 'turn' })
        break
      case 'invest':
        if (e.p === me) {
          const l = landmarkById(e.landmark)
          out.push({ id: nextId(), kind: 'landmark', priority: 5, needsAck: false, minMs: 2600, kicker: 'Sehenswürdigkeit gefördert', title: l?.name ?? 'Sehenswürdigkeit', text: `+${e.points} Europapunkte`, tone: 'good', city: l?.city })
        }
        break
      case 'upgrade':
        if (e.p === me) out.push({ id: nextId(), kind: 'city', priority: 5, needsAck: false, minMs: 2200, kicker: 'Neue Stadt', title: cityName(e.city), text: `+${BALANCE.settlementPoints.perLevel} Europapunkt`, tone: 'good', city: e.city })
        break
      case 'settle':
        if (e.p === me) out.push({ id: nextId(), kind: 'city', priority: 5, needsAck: false, minMs: 2000, kicker: 'Neue Siedlung', title: cityName(e.city), text: `+${BALANCE.settlementPoints.perLevel} Europapunkt`, tone: 'good', city: e.city })
        break
      case 'bonus':
        if (e.p === me) out.push({ id: nextId(), kind: 'bonus', priority: 3, needsAck: false, minMs: 1800, kicker: 'Europakompass', title: 'Kompassbonus', text: '', tone: 'good', amount: e.gain })
        break
      case 'turn': {
        const kicker = `Epoche ${e.round}` + (e.pass ? ` · Runde ${e.pass} von ${BALANCE.passes}` : '')
        if (e.p === me) out.push({ id: nextId(), kind: 'turnMine', priority: 2, needsAck: false, minMs: 1700, kicker, title: 'Du bist am Zug', text: '', tone: 'turn', actor: e.p })
        else out.push({ id: nextId(), kind: 'turnOther', priority: 2, needsAck: false, minMs: 1500, kicker, title: `${name(e.p)} ist am Zug`, text: '', tone: 'turn', actor: e.p })
        // Danach kündigt sich die Frage an; sie erscheint erst, wenn beide Meldungen gelaufen sind.
        out.push({ id: nextId(), kind: 'questionIntro', priority: 2, needsAck: false, minMs: 1400, kicker: `Epoche ${e.round}`, title: 'Geschichtsfrage', text: 'Alle antworten gleichzeitig', tone: 'turn' })
        break
      }
    }
  }
  return out
}

/** Reihenfolge: kritische zuerst, sonst nach Priorität, bei Gleichstand in Eingangsreihenfolge. */
export function enqueue(queue: Presentation[], items: Presentation[]): Presentation[] {
  // Ältere Zugbanner und Fragehinweise verfallen, wenn schon der nächste Zug beginnt
  const next = items.some((i) => i.kind.startsWith('turn'))
  const q = [...queue.filter((x) => !(next && (x.kind === 'turnOther' || x.kind === 'questionIntro'))), ...items]
  return q.sort((a, b) => Number(b.needsAck) - Number(a.needsAck) || b.priority - a.priority || a.id - b.id)
}

/**
 * React-Anbindung. `speed` 0 = sofort (Schnellmodus): Meldungen ohne Bestätigung entfallen,
 * kritische Meldungen warten trotzdem auf „Verstanden“.
 */
export function usePresentation(speed: number) {
  const [queue, setQueue] = useState<Presentation[]>([])
  const counter = useRef(0)
  const nextId = useCallback(() => ++counter.current, [])
  const push = useCallback(
    (items: Presentation[]) => {
      const keep = speed > 0 ? items : items.filter((x) => x.needsAck)
      if (keep.length) setQueue((q) => enqueue(q, keep))
    },
    [speed]
  )
  const current = queue[0] ?? null
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    if (!current) return
    const t = setTimeout(() => {
      if (current.needsAck) setReady(true)
      else setQueue((q) => q.filter((x) => x.id !== current.id))
    }, current.minMs * (current.needsAck ? 1 : speed))
    return () => clearTimeout(t)
  }, [current, speed])
  const ack = useCallback(() => {
    if (current) setQueue((q) => q.filter((x) => x.id !== current.id))
  }, [current])
  return { current, push, nextId, ack, ready, blocking: !!current }
}
