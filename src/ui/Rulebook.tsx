import {
  editionBalance,
  balance,
  buildingNames,
  costText,
  projects,
} from '../engine/model'
import { missions } from '../engine/missions'
const chapters = [
  [
    'Spielziel und Dauer',
    'Führe eine fiktive europäische Delegation von 1945 bis 2020. Deine Gebäude, Routen, vollendeten Gemeinschaftsprojekte und Missionen bringen Europapunkte (EP). Alle verlieren gemeinsam, wenn die europäische Stabilität am Rundenende bei null liegt. Im Standardspiel spielen zwei bis vier Delegationen zwölf Runden mit je zwei Aktionspunkten. Das Schnellspiel umfasst drei Delegationen, sechs Runden und je drei Aktionspunkte.',
  ],
  [
    'Startaufstellung',
    'Jede Delegation beginnt mit 5 Kapital, 3 Industrie, 2 Wissen und 2 Diplomatie. Wähle zwei verschiedene freie Startstädte. Die erste Auswahl folgt der Sitzreihenfolge, die zweite verläuft rückwärts. Bei der automatischen Verteilung erhält jede Delegation zwei Standorte mit unterschiedlichen Spezialisierungen. Die beiden Startvertretungen kosten nichts und geben keine Punkte. Behalte zwei von drei geheimen Missionen.',
  ],
  [
    'Eine Runde spielen',
    'Decke das Ereignis auf, wende seine Wirkung an und verteile anschließend alle Einnahmen. Im Schnellspiel werden zwei benachbarte Ereignisse in zeitlicher Reihenfolge wirksam. Alle Delegationen handeln nacheinander. Beende deinen Zug, sobald du fertig bist. Übrige Aktionspunkte verfallen. Der Startspieler rückt in jeder Runde um einen Platz weiter. Nach allen Zügen folgen gegebenenfalls eine gemeinsame Entscheidung, eine freiwillige Wissensfrage und die Rundenbilanz.',
  ],
  [
    'Einkommen und Lager',
    'Die Grundproduktion beträgt 2 Kapital und 1 Industrie. Im Schnellspiel kommen 1 Kapital und 1 Industrie hinzu. Eine Vertretung produziert eine Einheit der Stadtspezialität. Ein Handelszentrum produziert zwei. Forschung und Kultur liefern zusätzlich ein Wissen beziehungsweise eine Diplomatie. Pro Ressource kannst du 20 Einheiten lagern. Überschüsse aus Produktion und Boni verfallen.',
  ],
  [
    'Bauen und Netzwerke',
    'Jeder Bau kostet einen Aktionspunkt. Eigene Routen müssen an eine eigene Niederlassung oder eine eigene Route anschließen. Fremde Gebäude blockieren den Weg nicht. Eine neue Vertretung setzt eine eigene Route zur Stadt voraus. Pro Stadt und Route gibt es zwei Plätze für verschiedene Delegationen. Pro eigener Niederlassung ist eine Erweiterung für Forschung oder Kultur möglich. Vor 1989 kosten markierte Ost-West-Routen eine Industrie mehr. Handelszentren sind ab 1957 möglich.',
  ],
  [
    'Markt und Verhandlungen',
    'Am Markt kostet eine Ressource zunächst drei gleiche andere Ressourcen, ab 1968 nur noch zwei. Jede Marktaktion kostet einen Aktionspunkt. Wähle im Delegationshandel Partner, Mengen und Ressourcen. Der Vorschlag kostet den Initiator einen Aktionspunkt, auch bei Ablehnung. Der Empfänger darf ohne Aktionspunkt annehmen oder ablehnen. Bots können einmal einen Gegenvorschlag machen. Im Ereignis Maastricht und Schengen ist nach einer Ablehnung ein weiterer Vorschlag derselben Handelsaktion kostenlos. Bei Annahme werden beide Mengen gleichzeitig übertragen.',
  ],
  [
    'Gemeinsame Projekte',
    'Ein Beitrag kostet einen Aktionspunkt. Jede Delegation darf pro Zug einmal zum selben Projekt beitragen. Zur Vollendung sind so viele Marker wie Delegationen und mindestens zwei verschiedene Beteiligte nötig. Du darfst höchstens die Hälfte der Marker stellen, bei ungerader Zahl aufgerundet. Erst bei Abschluss bringt jeder Marker zwei EP, die Stabilität steigt um eins.',
  ],
  [
    'Stabilität und Abstimmungen',
    'Die fiktive Stabilität startet bei 7 und bleibt zwischen 0 und 10. Bei 8–10 steigt der Kapitalertrag um eins. Bei 3–4 sinkt er um eins, bei 1–2 gilt zusätzlich Krisenbereitschaft. Nach ausgewählten Ereignissen und bei akuter Krise gibt es eine gemeinsame Entscheidung. Du kannst zwei Kapital oder zwei Diplomatie beitragen. Unterstützt mindestens die Hälfte der Delegationen den Fonds, steigt die Stabilität um zwei. Scheitert er, sinkt sie im Standardspiel um eins. Im Schnellspiel sinkt sie nur, wenn niemand beiträgt. Auch bei null darf der Fonds Europa noch stabilisieren.',
  ],
  [
    'Aufträge und Wissen',
    'Erfüllst du die Bedingung deiner Mission, kannst du sie für einen Aktionspunkt einlösen. Deine übrigen Missionen bleiben geheim. Am Ende jeder Epoche ist eine Wissensfrage freiwillig. Eine richtige Antwort bringt ein Wissen. Bei Fehlern gibt es keinen Abzug. Bots haben je nach Schwierigkeit eine eigene Antwortwahrscheinlichkeit.',
  ],
  [
    'Endwertung',
    'Die größte zusammenhängende Routengruppe, die meisten Forschungszentren und die meisten Beiträge zu vollendeten Projekten erhalten jeweils 3 EP. Eine Kategorie braucht mindestens zwei Errungenschaften. Bei Gleichstand erhalten alle Führenden je 2 EP. Die höchste Gesamtpunktzahl gewinnt. Bei Gleichstand entscheiden erfüllte Missionen, dann vollendete Projektbeiträge und schließlich die Summe der Ressourcen. Bleiben alle Werte gleich, teilen sich die Delegationen den Sieg.',
  ],
  [
    'Karte, Speicherung und Bedienung',
    'Zoome per Mausrad, Plus/Minus oder mit zwei Fingern. Ziehe die Karte zum Verschieben. Wähle einen Ort oder eine Route für Kosten und Voraussetzungen. In der Legende lässt sich der damalige Mitgliedsraum einblenden. Die Karte nutzt heutige Orientierungspunkte. Jede abgeschlossene Aktion wird lokal gespeichert. Das Speichermenü bietet drei Plätze sowie JSON-Import und -Export. F schaltet Vollbild, R öffnet das Regelbuch, Escape schließt ein geöffnetes Hilfsfenster.',
  ],
]
const current: Record<number, string> = {
  0: 'Sammle Europapunkte mit Gebäuden, Verbindungen, Projekten und persönlichen Zielen. Die höchste Endwertung gewinnt, wenn die europäische Stabilität über null bleibt. Klassisch umfasst sechs Runden, Strategie zwölf. In beiden Modi hast du pro Zug zwei Aktionen.',
  1: 'Alle starten mit zwei kostenlosen Handelsvertretungen in verschiedenen Regionen, zwei persönlichen Zielen und einem Vorrat von fünf Kapital, drei Industrie, zwei Wissen und zwei Diplomatie.',
  2: 'Lies das historische Ereignis und verbuche die Einnahmen für alle. Klassisch wirken zwei historische Ereignisse in einer Runde. Die Delegationen handeln reihum. Beende deinen Zug nach deinen Aktionen. Jede Runde beginnt eine andere Delegation.',
  3: 'Jede Runde erhältst du zwei Kapital und eine Industrie. Klassisch kommen je ein Kapital und eine Industrie hinzu. Jede Vertretung liefert ein Gut ihrer Stadt, ein Handelszentrum zwei. Forschung liefert zusätzlich ein Wissen und Kultur eine Diplomatie. Das Lager fasst je Ressource 20. Klicke auf eine Ressource für ihre Herkunft und die letzte Auszahlung.',
  7: 'Stabilität startet bei sieben. Ab acht erhält jede Delegation ein Kapital mehr, bei vier oder weniger ein Kapital weniger. Projekte und der gemeinsame Fonds stärken Europa. In Strategie belasten die Runden 5, 9 und 11 die Stabilität zusätzlich. In ruhigen Zeiten stimmen die Delegationen in Runde 4 und 8 über ein Programm für die nächste Runde ab. Nur bei einer absoluten Mehrheit zahlen Zustimmende je ein Kapital.',
  8: 'Klassisch werden erfüllte Ziele automatisch gewertet. In Strategie löst du erfüllte Ziele für eine Aktion ein. In Strategie bringt am Epochenende eine richtig beantwortete freiwillige Wissensfrage ein Wissen.',
}
export default function Rulebook({ legacy = false }: { legacy?: boolean }) {
  return (
    <div className="rules">
      {!legacy && (
        <details>
          <summary>Technologien und fiktive Ereignisse</summary>
          <p>
            Im Strategiemodus findest du unter Investieren neue Technologien für
            Transport, Wirtschaft und Wissenschaft. Jede Technologie bringt
            einen Europapunkt und einen dauerhaften Vorteil. Ab Runde drei kann
            eine ausdrücklich fiktive Spielsituation den Ertrag oder die Kosten
            dieser Runde ändern. Städte wie Wien, Brüssel und Frankfurt bieten
            zusätzliche Vorteile.
          </p>
        </details>
      )}
      {chapters.map(([title, text], i) => (
        <details key={title} open={i === 0 || undefined}>
          <summary>{title}</summary>
          <p>{legacy ? text : (current[i] ?? text)}</p>
          {i === 4 && (
            <table>
              <thead>
                <tr>
                  <th>Bau</th>
                  <th>Kosten</th>
                  <th>EP</th>
                </tr>
              </thead>
              <tbody>
                {(
                  ['office', 'center', 'research', 'culture', 'route'] as const
                ).map((k) => (
                  <tr key={k}>
                    <td>
                      {k === 'route' ? 'Transportverbindung' : buildingNames[k]}
                    </td>
                    <td>
                      {costText(
                        !legacy && k === 'center'
                          ? editionBalance.centerCost
                          : balance.costs[k]
                      )}
                    </td>
                    <td>
                      {!legacy && k === 'center'
                        ? editionBalance.centerPoints
                        : balance.points[k]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {i === 6 &&
            projects.map((p) => (
              <p key={p.name}>
                <strong>{p.name}</strong> · {costText(p.cost)}
              </p>
            ))}
          {i === 8 &&
            missions.map((m) => (
              <p key={m.title}>
                <strong>{m.title}</strong> · {m.text} {m.points} EP.
              </p>
            ))}
        </details>
      ))}
    </div>
  )
}
