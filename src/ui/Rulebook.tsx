/** Regelheft von EUROLITY: Schnellstart und 20 Kapitel. Alle Zahlen kommen aus balance.ts. */
import { useState, type ReactNode } from 'react'
import { BALANCE, RES, resName, sectorName, sectorText, type Stock } from '../core/balance'
import { capitals, links } from '../core/map'
import { landmarks } from '../data/landmarks'
import { CompassDial, CompassLegend } from '../game/Compass'
import { ResAmount, ResIcon, LogoMark } from './brand'
import { Screen } from './screens'

const cost = (x: Stock) => (
  <span className="cost-inline">
    {RES.filter((r) => x[r]).map((r) => (
      <ResAmount key={r} r={r} n={x[r]} size={16} />
    ))}
  </span>
)
const B = BALANCE
const L = B.landmark
const sum = B.compass.sectors.reduce((a, b) => a + b.weight, 0)

export const chapters: { title: string; body: ReactNode }[] = [
  {
    title: 'Schnellstart',
    body: (
      <>
        <ol className="quick">
          <li>Wähle eine Starthauptstadt. Dort steht deine erste Siedlung.</li>
          <li>Jeder Zug: Einnahmen → Geschichtsfrage für alle → Europakompass → freie Aktionen → Zug beenden.</li>
          <li>Baue Straßen zu freien Hauptstädten und gründe dort Siedlungen.</li>
          <li>Entwickle Städte, baue Industrieanlagen und Institute.</li>
          <li>Investiere in Sehenswürdigkeiten deiner Städte. Nur sie bringen Europapunkte.</li>
          <li>Nach {B.rounds} Runden gewinnt, wer die meisten Europapunkte hat.</li>
        </ol>
      </>
    ),
  },
  {
    title: 'Ziel des Spiels',
    body: (
      <p>
        Ihr gestaltet Europa über {B.rounds} Epochen. Sieger ist, wer am Ende die meisten <b>Europapunkte</b> besitzt. Europapunkte gibt es ausschließlich für Sehenswürdigkeiten in eigenen
        Hauptstädten. Bei Gleichstand gewinnt, wer mehr Sehenswürdigkeiten gefördert hat; ist auch das gleich, teilen sich die Delegationen den Sieg.
      </p>
    ),
  },
  {
    title: 'Spielmaterial',
    body: (
      <ul>
        <li>Hexagonale Europakarte mit {capitals.length} spielbaren Hauptstädten und {links.length} Verbindungen</li>
        <li>Vier Ressourcen: {RES.map((r) => resName[r]).join(', ')}</li>
        <li>Europakompass mit acht Feldern</li>
        <li>{landmarks.length} Sehenswürdigkeiten in drei Größen</li>
        <li>Fünf Epochen mit Archivtexten und Geschichtsfragen</li>
      </ul>
    ),
  },
  {
    title: 'Spieler und Spieldauer',
    body: (
      <p>
        Es spielen 4 bis 6 Delegationen: du und 3 bis 5 Computer-Delegationen. Es gibt kein Zeitlimit für die Partie. Eine Stoppuhr zeigt nur, wie lange ihr schon spielt; sie wird gespeichert und steht im Pausenmenü
        still.
      </p>
    ),
  },
  {
    title: 'Die Karte',
    body: (
      <p>
        Die Karte besteht aus Sechseckfeldern: Ebene, Wald, Hügelland, Gebirge, Küste und Meer, dazu Flüsse. Spielbar sind nur die Hauptstädte. Verbindungen zwischen Hauptstädten sind als
        Feldwege vorgezeichnet. Aufwendige Verbindungen führen durch Gebirge; Fähren verbinden Inseln und Halbinseln über das Meer.
      </p>
    ),
  },
  {
    title: 'Spielvorbereitung',
    body: (
      <p>
        Jede Delegation erhält {cost(B.start)}. Danach wählt jede Delegation nacheinander eine freie Starthauptstadt (in umgekehrter Zugreihenfolge). Ein Klick auf eine hervorgehobene Stadt zeigt eine Infokarte mit Grundertrag, freien Ausbauwegen und Sehenswürdigkeiten; „Hier starten“ bestätigt die Wahl. Zwei Startstädte dürfen nicht direkt
        miteinander verbunden sein. Die Startsiedlung ist kostenlos.
      </p>
    ),
  },
  {
    title: 'Ablauf eines Zuges',
    body: (
      <ol>
        <li>
          <b>Einnahmen</b> – nur zu Beginn des eigenen Zuges
        </li>
        <li>
          <b>Geschichtsfrage</b> – alle antworten gleichzeitig
        </li>
        <li>
          <b>Europakompass</b> – einmal drehen, Effekt ausführen
        </li>
        <li>
          <b>Freie Aktionen</b> – beliebig viele, begrenzt nur durch deine Ressourcen; du beendest den Zug selbst
        </li>
        <li>
          <b>Zug beenden</b>
        </li>
      </ol>
    ),
  },
  {
    title: 'Runden und Epochen',
    body: <p>Jede Runde ist eine Epoche. Jede Delegation ist pro Runde einmal am Zug. Der Startspieler wechselt jede Runde um einen Platz. Mit jeder Epoche werden neue Sehenswürdigkeiten verfügbar.</p>,
  },
  {
    title: 'Ressourcen',
    body: (
      <ul className="res-list">
        <li>
          <ResIcon r="K" /> <b>Kapital</b> – für fast alles; jede Siedlung liefert so viel Kapital wie ihre Stufe.
        </li>
        <li>
          <ResIcon r="I" /> <b>Industrie</b> – für Straßen und Gebäude; +{B.production.industryBase} je Siedlung, +1 Gebirgsbonus, +1 Industrieanlage.
        </li>
        <li>
          <ResIcon r="W" /> <b>Wissen</b> – ab Stufe {B.production.knowledgeFromLevel} +1 je Stadt, +1 Institut.
        </li>
        <li>
          <ResIcon r="D" /> <b>Diplomatie</b> – nur durch richtige Antworten, Kompass und Handel. Nötig für Sehenswürdigkeiten.
        </li>
      </ul>
    ),
  },
  {
    title: 'Einnahmen',
    body: <p>Zu Beginn deines Zuges zahlt jede deiner Siedlungen ihre Einnahmen. Neue Gebäude liefern erst in deinem nächsten Zug. Eine Siedlung der Stufe 2 bringt also 2 Kapital, 1 Industrie und 1 Wissen.</p>,
  },
  {
    title: 'Geschichtsfragen',
    body: (
      <p>
        In jedem Zug beantworten alle Delegationen dieselbe Frage mit vier Antworten. Es gibt immer {B.question.seconds} Sekunden; die Zeit beginnt erst, wenn die Fragekarte aufgedeckt ist. Die Frage endet sofort,
        wenn alle geantwortet haben. Antworten bleiben bis zur Auflösung verdeckt. Jede richtige Antwort bringt +{B.question.reward} Diplomatie. Computer-Delegationen
        kennen je nach Schwierigkeit {Math.round(B.knowledge.einfach * 100)} / {Math.round(B.knowledge.normal * 100)} / {Math.round(B.knowledge.schwer * 100)} % der Antworten.
      </p>
    ),
  },
  {
    title: 'Der Europakompass',
    body: (
      <>
        <div className="rule-compass">
          <CompassDial result={null} spinKey={0} size={180} />
          <CompassLegend />
        </div>
        <ul>
          {B.compass.sectors.map((x) => (
            <li key={x.id}>
              <b>{sectorName[x.id]}</b> ({Math.round((x.weight / sum) * 100)} %): {sectorText[x.id]}.
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    title: 'Ressourcenraub und Sabotage',
    body: (
      <p>
        Beim Raub nimmst du einer Delegation bis zu {B.compass.robMax} vorhandene Ressourcen deiner Wahl. Bei Sabotage wählst du eine gegnerische Siedlung: Ihr Besitzer zahlt sofort 3 Ressourcen
        zur Reparatur (bevorzugt {cost(B.compass.repair)}, sonst andere). Kann er das nicht, verliert er die Siedlung samt Gebäuden; Straßen und geförderte Sehenswürdigkeiten bleiben. Die letzte
        Siedlung einer Delegation ist geschützt. Gibt es kein gültiges Ziel, entfällt der Effekt.
      </p>
    ),
  },
  {
    title: 'Straßen',
    body: (
      <p>
        Eine Straße verbindet zwei Hauptstädte in einer Aktion. Normale Verbindung: {cost(B.cost.road)}, aufwendige Verbindung oder Fähre: {cost(B.cost.roadHard)}.
        <br />
        <b>Jede Verbindung gehört höchstens einer Delegation.</b> Eine fremde Straße kannst du weder bauen noch benutzen. Deine neue Straße muss an dein Netz anschließen: an eine
        eigene Siedlung oder an eine eigene Straße, die mit einer eigenen Siedlung verbunden ist. Eine fremd besetzte Hauptstadt ist für dich eine Sackgasse – du kommst nicht durch
        sie hindurch. Verlierst du eine Siedlung, bleiben deine Straßen dein Eigentum; sind sie danach nicht mehr mit einer deiner Siedlungen verbunden, kannst du von dort aus
        nicht weiterbauen. Sichere dir deshalb früh die Wege zu Hauptstädten, die du erreichen willst.
        <br />
        <b>Besitzgrenzen auf der Karte:</b> Farbige Konturen zeigen, welche Felder zu wem gehören – das Feld jeder Siedlung, die Felder rundherum und die Felder entlang eigener
        Straßen. Weiß umrandete Felder sind umstritten. Die Grenzen sind nur eine Anzeige und ändern keine Regel. Der Kartenschalter mit der Fahne und die Einstellung
        „Besitz anzeigen“ wechseln zwischen Gebieten, eigenen Gebieten und reinen Grenzen.
      </p>
    ),
  },
  {
    title: 'Siedlungen und Ausbau',
    body: (
      <p>
        In einer freien Hauptstadt, die du über deine eigenen Straßen von einer deiner Siedlungen aus erreichst, darfst du eine Siedlung gründen: {cost(B.cost.settle)}. Jede Hauptstadt gehört genau einer Delegation. Ausbau zur Stadt (Stufe 2):{' '}
        {cost(B.cost.level2)}, zur Metropole (Stufe 3): {cost(B.cost.level3)}.
      </p>
    ),
  },
  {
    title: 'Industrieanlage und Institut',
    body: (
      <p>
        Industrieanlage: {cost(B.cost.factory)} – +1 Industrie je Runde. Institut: {cost(B.cost.institute)} – +1 Wissen je Runde, nur in Städten ab Stufe {B.instituteMinLevel}. Je Siedlung höchstens eine
        Anlage jeder Art.
      </p>
    ),
  },
  {
    title: 'Sehenswürdigkeiten',
    body: (
      <>
        <p>Investiere in Sehenswürdigkeiten deiner eigenen Hauptstädte. Jede kann nur einmal gefördert werden. Sie wird verfügbar, sobald die laufende Epoche ihr Fertigstellungsjahr erreicht.</p>
        <table className="table">
          <thead>
            <tr>
              <th>Größe</th>
              <th>Kosten</th>
              <th>Europapunkte</th>
              <th>Stufe</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Klein</td>
              <td>{cost(L.klein.cost)}</td>
              <td>{L.klein.points}</td>
              <td>ab {L.klein.minLevel}</td>
            </tr>
            <tr>
              <td>Bedeutend</td>
              <td>{cost(L.bedeutend.cost)}</td>
              <td>{L.bedeutend.points}</td>
              <td>ab {L.bedeutend.minLevel}</td>
            </tr>
            <tr>
              <td>Europäisches Wahrzeichen</td>
              <td>{cost(L.wahrzeichen.cost)}</td>
              <td>{L.wahrzeichen.points}</td>
              <td>ab {L.wahrzeichen.minLevel}</td>
            </tr>
          </tbody>
        </table>
        <p className="muted small">Eine Investition ist eine symbolische Förderung und behauptet nicht, dass das Bauwerk in dieser Epoche entstand.</p>
      </>
    ),
  },
  {
    title: 'Handel und Markt',
    body: (
      <p>
        In deiner Aktionsphase kannst du anderen Delegationen Angebote machen („Du gibst“ / „Du bekommst“). Sie nehmen an, lehnen ab oder machen einen Gegenvorschlag, auf den du antwortest. Am Markt
        tauschst du jederzeit {B.market.rate} gleiche Ressourcen gegen 1 Kapital, Industrie oder Wissen.
      </p>
    ),
  },
  {
    title: 'Zeit',
    body: (
      <p>
        Es gibt kein Gesamtzeitlimit und keine Zugzeit: Du beendest deinen Zug selbst, Epochen und Auswertungen bestätigst du mit „Epoche beginnen“ und „Weiter“. Nur jede
        Wissensfrage hat genau {B.question.seconds} Sekunden, gezählt ab dem Aufdecken der Karte. Die Stoppuhr oben zeigt die gespielte Zeit; im Pausenmenü und in einem
        verborgenen Browser-Tab steht sie still.
      </p>
    ),
  },
  {
    title: 'Spielende und Wertung',
    body: (
      <p>
        Nach Runde {B.rounds} endet die Partie. Es zählen nur Europapunkte aus Sehenswürdigkeiten. Restliche Ressourcen zählen nicht – nutze sie rechtzeitig.
      </p>
    ),
  },
  {
    title: 'Tipps',
    body: (
      <ul>
        <li>Frühe Siedlungen vervielfachen die Einnahmen.</li>
        <li>Diplomatie ist knapp: Jede richtige Antwort zählt.</li>
        <li>Halte nach Möglichkeit 3 Ressourcen für eine Reparatur bereit.</li>
        <li>Der Markt hilft, wenn eine einzelne Ressource fehlt.</li>
      </ul>
    ),
  },
]

export function Rulebook({ onBack }: { onBack: () => void }) {
  const [i, setI] = useState(0)
  return (
    <Screen title="Spielregeln" onBack={onBack} wide>
      <div className="rulebook">
        <nav className="toc" aria-label="Kapitel">
          {chapters.map((c, k) => (
            <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)}>
              <span>{k === 0 ? '★' : k}</span> {c.title}
            </button>
          ))}
        </nav>
        <article className="page" key={i}>
          <header>
            <LogoMark size={26} />
            <small>{i === 0 ? 'Schnellstart' : `Kapitel ${i} von ${chapters.length - 1}`}</small>
          </header>
          <h2>{chapters[i].title}</h2>
          <div className="prose">{chapters[i].body}</div>
          <footer className="row">
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
              Zurück
            </button>
            <span className="muted">Seite {i + 1}</span>
            <button className="btn primary" disabled={i === chapters.length - 1} onClick={() => setI(i + 1)}>
              Weiter
            </button>
          </footer>
        </article>
      </div>
    </Screen>
  )
}
