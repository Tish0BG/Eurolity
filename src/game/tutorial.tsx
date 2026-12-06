/** Lernpartie in zehn Schritten. Jeder Schritt hat eine Anweisung und lässt sich überspringen. */
import { useEffect, useReducer } from 'react'
import type { GameState } from '../core/model'
import { BALANCE } from '../core/balance'
import { settlementsOf } from '../core/rules'

interface Step {
  title: string
  text: string
  /** erledigt, sobald diese Bedingung erfüllt ist */
  done?: (s: GameState, me: number) => boolean
}
const me0 = (s: GameState) => s.players.findIndex((p) => !p.bot)
export const tutorialSteps: Step[] = [
  {
    title: '1 · Willkommen bei EUROLITY',
    text: `Ihr spielt ${BALANCE.rounds} Runden – eine pro Epoche. Europapunkte gibt es für neue Siedlungen, Städte und Sehenswürdigkeiten in deinen eigenen Hauptstädten. Ziehe die Karte mit der Maus, drehe mit Rechtsklick, zoome mit dem Mausrad.`,
  },
  { title: '2 · Starthauptstadt', text: 'Klicke eine hervorgehobene Hauptstadt an. Die Infokarte zeigt Grundertrag, freie Ausbauwege und Sehenswürdigkeiten. Mit „Hier starten“ steht dort deine erste Siedlung – kostenlos.', done: (s, me) => !!s.players[me].start },
  {
    title: '3 · Geschichtsfrage',
    text: 'Zu Beginn jedes Zuges beantworten alle dieselbe Frage. Eine richtige Antwort bringt +1 Diplomatie – nur so bekommst du Diplomatie. In der Partie hast du 30 Sekunden ab dem Aufdecken der Karte, in der Lernpartie unbegrenzt Zeit.',
    done: (s) => s.log.some((e) => e.kind === 'question'),
  },
  { title: '4 · Europakompass', text: 'In deinem Zug drehst du den Europakompass. Große Felder sind wahrscheinlicher. Raub, Sabotage und Aussetzen sind selten.', done: (s, me) => s.log.some((e) => e.kind === 'spin' && e.p === me) },
  {
    title: '5 · Ressourcen',
    text: 'Unten siehst du Kapital, Industrie, Wissen und Diplomatie. Die kleinen Zahlen zeigen deine Einnahmen zu Beginn deines nächsten Zuges: Jede Siedlung bringt 1 Kapital, 1 Industrie, 1 Wissen und einen Bonus ihrer Spezialisierung.',
  },
  { title: '6 · Straße bauen', text: 'Klicke auf „Bauen“. Gültige Verbindungen leuchten. Jede Straße gehört nur einer Delegation – eine fremde Straße kannst du weder bauen noch benutzen, dann brauchst du einen anderen Weg. Klicke eine freie Verbindung an und bestätige „Straße bauen“. Die farbigen Konturen auf der Karte zeigen, welches Gebiet zu wem gehört.', done: (s, me) => s.players[me].stats.roads > 0 },
  { title: '7 · Siedlung gründen', text: 'Am Ende deiner Straße liegt eine freie Hauptstadt. Klicke sie an und gründe eine Siedlung. Jede neue Siedlung bringt 1 Europapunkt. Jede Hauptstadt gehört genau einer Delegation; fremde Hauptstädte sind für dein Netz eine Sackgasse.', done: (s, me) => settlementsOf(s, me).length > 1 },
  { title: '8 · Handeln', text: 'Unter „Handeln“ tauschst du mit anderen Delegationen („Du gibst“ / „Du bekommst“). Jede Ressource, die du bekommst, kostet 1 Diplomatie Gebühr. In der Bank tauschst du 4 Diplomatie gegen 1 Ressource.', done: (s, me) => s.log.some((e) => (e.kind === 'market' && e.p === me) || (e.kind === 'offer' && e.from === me)) },
  {
    title: '9 · Investieren',
    text: 'Unter „Investieren“ siehst du die Sehenswürdigkeiten deiner Städte mit Kosten und Europapunkten (klein 2, bedeutend 4, Wahrzeichen 6). Größere brauchen zur Stadt ausgebaute Siedlungen.',
    done: (s, me) => s.players[me].landmarks.length > 0,
  },
  { title: '10 · Zug beenden', text: 'Du kannst beliebig viele Aktionen machen, ohne Zeitdruck – dein Zug endet nie von selbst. Wenn du fertig bist, klicke „Zug beenden“. Viel Erfolg!', done: (s, me) => s.log.some((e) => e.kind === 'end' && e.p === me) },
]

export class Tutorial {
  step = 0
  private subs = new Set<() => void>()
  observe(s: GameState) {
    const st = tutorialSteps[this.step]
    if (st?.done?.(s, me0(s))) {
      // In einem Effekt weiterschalten, nicht während des Renderns
      queueMicrotask(() => this.next())
    }
  }
  next() {
    if (this.step < tutorialSteps.length) this.step++
    this.subs.forEach((f) => f())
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
      <div className="tutorial" role="status">
        <h4>Lernpartie abgeschlossen</h4>
        <p>Du kennst jetzt alle Grundlagen. Spiele die Partie zu Ende oder starte eine richtige Partie.</p>
        <button className="btn" onClick={onExit}>
          Zum Hauptmenü
        </button>
      </div>
    )
  return (
    <div className="tutorial" role="status" data-testid="tutorial">
      <small>Lernpartie · Schritt {t.step + 1} von {tutorialSteps.length}</small>
      <h4>{st.title}</h4>
      <p>{st.text}</p>
      <div className="row">
        <button className="btn small" onClick={() => t.next()}>
          {st.done ? 'Überspringen' : 'Weiter'}
        </button>
        <button className="btn small ghost" onClick={() => (t.step = tutorialSteps.length, t.next())}>
          Anleitung beenden
        </button>
      </div>
    </div>
  )
}
