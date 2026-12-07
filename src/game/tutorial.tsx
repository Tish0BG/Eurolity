/**
 * Lernpartie in zehn Schritten. Schritte mit Aufgabe lassen sich nicht überspringen: Sie gehen erst weiter,
 * wenn die Aufgabe im Spiel erledigt ist. Währenddessen ist im Dock nur der passende Knopf frei und leuchtet.
 * Die Lernpartie sorgt dafür, dass alles machbar ist (src/core/rules.ts, config.tutorial):
 * du ziehst zuerst, hast genug Ressourcen, und der Kompass zeigt dir ein Bonusfeld.
 */
import { useEffect, useReducer } from 'react'
import type { GameState } from '../core/model'
import { BALANCE } from '../core/balance'
import { settlementsOf } from '../core/rules'

export type TutAction = 'build' | 'trade' | 'invest' | 'end'
interface Step {
  title: string
  text: string
  /** Was jetzt zu tun ist (fett über dem Text) */
  task?: string
  /** erledigt, sobald diese Bedingung erfüllt ist (busy: Kompass dreht oder sein Ergebnis ist noch offen) */
  done?: (s: GameState, me: number, busy: boolean) => boolean
  /** freie Knöpfe im Dock während dieses Schritts */
  allow?: TutAction[]
}
const me0 = (s: GameState) => s.players.findIndex((p) => !p.bot)
export const tutorialSteps: Step[] = [
  {
    title: 'Willkommen bei EUROLITY',
    text: `Ihr spielt ${BALANCE.rounds} Epochen mit je ${BALANCE.passes} Runden. In jeder Runde ist jede Delegation einmal am Zug. Punkte gibt es für Siedlungen, Städte und Sehenswürdigkeiten.`,
  },
  {
    title: 'Starthauptstadt wählen',
    task: 'Klicke eine leuchtende Hauptstadt an und dann „Hier starten“.',
    text: 'Dort steht deine erste Siedlung – kostenlos.',
    done: (s, me) => !!s.players[me].start,
  },
  {
    title: 'Geschichtsfrage',
    task: 'Beantworte die Frage.',
    text: `Jeder Zug beginnt mit einer Frage für alle. Richtig = +${BALANCE.question.reward} Diplomatie. In der Lernpartie hast du unbegrenzt Zeit.`,
    done: (s) => s.log.some((e) => e.kind === 'question'),
  },
  {
    title: 'Europakompass',
    task: 'Klicke „Kompass drehen“ und warte auf das Ergebnis.',
    text: 'Alle sieben Felder sind gleich wahrscheinlich: drei Boni, freie Wahl, Raub, Sabotage und Aussetzen. Erst danach kannst du handeln.',
    done: (s, me, busy) => !busy && s.phase === 'actions' && s.log.some((e) => e.kind === 'spin' && e.p === me),
  },
  {
    title: 'Deine Ressourcen',
    text: 'Vor dir liegen deine Karten: Kapital, Industrie, Wissen und Diplomatie. Jede Siedlung bringt zu Beginn deines Zuges 1 Kapital, 1 Industrie, 1 Wissen und ihren Spezialbonus.',
  },
  {
    title: 'Straße bauen',
    task: 'Klicke „Bauen“, dann eine leuchtende Verbindung und „Straße bauen“.',
    text: 'Jede Straße gehört nur einer Delegation.',
    done: (s, me) => s.players[me].stats.roads > 0,
    allow: ['build'],
  },
  {
    title: 'Siedlung gründen',
    task: 'Klicke die freie Hauptstadt am Ende deiner Straße an und gründe eine Siedlung.',
    text: 'Jede neue Siedlung bringt 1 Europapunkt.',
    done: (s, me) => settlementsOf(s, me).length > 1,
    allow: ['build'],
  },
  {
    title: 'Handeln',
    task: 'Öffne „Handeln“ und tausche einmal – in der Bank oder mit einer Delegation.',
    text: `Bank: ${BALANCE.market.diplomacyRate} Diplomatie gegen 1 Ressource. Mit Delegationen kostet jede erhaltene Ressource ${BALANCE.tradeFee} Diplomatie Gebühr.`,
    done: (s, me) => s.log.some((e) => (e.kind === 'market' && e.p === me) || (e.kind === 'offer' && e.from === me)),
    allow: ['trade'],
  },
  {
    title: 'Investieren',
    task: 'Öffne „Investieren“ und fördere eine kleine Sehenswürdigkeit.',
    text: `Sehenswürdigkeiten bringen ${BALANCE.landmark.klein.points}, ${BALANCE.landmark.bedeutend.points} oder ${BALANCE.landmark.wahrzeichen.points} Europapunkte. Größere brauchen eine Stadt.`,
    done: (s, me) => s.players[me].landmarks.length > 0,
    allow: ['invest'],
  },
  {
    title: 'Zug beenden',
    task: 'Klicke „Zug beenden“.',
    text: 'Dein Zug endet nie von selbst. Danach sind die anderen Delegationen am Zug.',
    done: (s, me) => s.log.some((e) => e.kind === 'end' && e.p === me),
    allow: ['end'],
  },
]

export class Tutorial {
  step = 0
  private subs = new Set<() => void>()
  observe(s: GameState, busy = false) {
    const at = this.step
    const st = tutorialSteps[at]
    // In einem Mikrotask weiterschalten, nicht während des Renderns; doppelte Aufrufe zählen nur einmal
    if (st?.done?.(s, me0(s), busy)) queueMicrotask(() => this.next(at))
  }
  /** Geht einen Schritt weiter – nur, wenn `from` noch der aktuelle Schritt ist. */
  next(from = this.step) {
    if (from !== this.step) return
    if (this.step < tutorialSteps.length) this.step++
    this.subs.forEach((f) => f())
  }
  finish() {
    this.step = tutorialSteps.length
    this.subs.forEach((f) => f())
  }
  /** Freie Dock-Knöpfe; null = keine Einschränkung (Lernpartie beendet). */
  allowed(): TutAction[] | null {
    const st = tutorialSteps[this.step]
    return st ? (st.allow ?? []) : null
  }
  subscribe(f: () => void) {
    this.subs.add(f)
    return () => void this.subs.delete(f)
  }
}

export function TutorialGuide({ t, onExit }: { t: Tutorial; s: GameState; onExit: () => void }) {
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  useEffect(() => t.subscribe(rerender), [t])
  const st = tutorialSteps[t.step]
  if (!st)
    return (
      <div className="tutorial done" role="status">
        <h4>Lernpartie abgeschlossen</h4>
        <p>Du kennst jetzt alle Grundlagen. Spiele die Partie zu Ende oder starte eine richtige Partie.</p>
        <button className="btn small" onClick={onExit}>
          Zum Hauptmenü
        </button>
      </div>
    )
  const n = tutorialSteps.length
  return (
    <div className="tutorial" role="status" data-testid="tutorial">
      <div className="tut-progress" aria-hidden="true">
        <i style={{ width: `${(t.step / n) * 100}%` }} />
      </div>
      <small>
        Lernpartie · Schritt {t.step + 1} von {n}
      </small>
      <h4>{st.title}</h4>
      {st.task && (
        <p className="tut-task">
          <b>Aufgabe:</b> {st.task}
        </p>
      )}
      <p>{st.text}</p>
      <div className="row">
        {!st.done && (
          <button className="btn small primary" autoFocus onClick={() => t.next()}>
            Weiter
          </button>
        )}
        {st.done && <span className="tut-wait">Geht weiter, sobald du es erledigt hast.</span>}
        <button className="btn small ghost" onClick={() => t.finish()}>
          Anleitung beenden
        </button>
      </div>
    </div>
  )
}
