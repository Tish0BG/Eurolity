/** Regelheft von EUROLITY: Schnellstart und 20 Kapitel. Alle Zahlen kommen aus balance.ts. */
import { useState, type ReactNode } from 'react'
import { Download, ExternalLink, FileText } from 'lucide-react'
import { BALANCE, RES, resName, sectorName, sectorText, type Stock } from '../core/balance'
import { capitals, links } from '../core/map'
import { landmarks } from '../data/landmarks'
import { profileOf } from '../data/cityProfiles'
import { CompassDial, CompassLegend } from '../game/Compass'
import { ResAmount, ResIcon, LogoMark } from './brand'
import { Screen } from './screens'
import { ONLINE_AUTO_ACK, WAIT_SECONDS } from '../net/room'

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
          <li>Jede neue Siedlung bringt 1 Europapunkt, der Ausbau zur Stadt einen weiteren.</li>
          <li>Investiere in Sehenswürdigkeiten deiner Städte – sie bringen die meisten Europapunkte.</li>
          <li>Beantworte Fragen richtig: Nur so bekommst du Diplomatie für Handel und Bank.</li>
          <li>Nach {B.rounds} Runden gewinnt, wer die meisten Europapunkte hat.</li>
        </ol>
      </>
    ),
  },
  {
    title: 'Ziel des Spiels',
    body: (
      <p>
        Ihr gestaltet Europa über {B.rounds} Epochen. Sieger ist, wer am Ende die meisten <b>Europapunkte</b> besitzt. Europapunkte gibt es für Siedlungen (1 je neue Siedlung, 2 je
        Stadt; die Startstadt zählt einen Punkt weniger) und für Sehenswürdigkeiten in eigenen Hauptstädten. Bei Gleichstand gewinnt, wer mehr Sehenswürdigkeiten gefördert hat; ist auch das gleich, teilen sich die Delegationen den Sieg.
      </p>
    ),
  },
  {
    title: 'Spielmaterial',
    body: (
      <ul>
        <li>Hexagonale Europakarte mit {capitals.length} spielbaren Hauptstädten und {links.length} Verbindungen</li>
        <li>Vier Ressourcen: {RES.map((r) => resName[r]).join(', ')}</li>
        <li>Europakompass mit {B.compass.sectors.length} Feldern</li>
        <li>{landmarks.length} Sehenswürdigkeiten in drei Größen</li>
        <li>Fünf Epochen mit Archivtexten und Geschichtsfragen</li>
      </ul>
    ),
  },
  {
    title: 'Spieler und Spieldauer',
    body: (
      <p>
        Es spielen 4 bis 6 Delegationen. Offline spielst du gegen 3 bis 5 Computer-Delegationen. Online (Spielen → Mit Freunden) sitzen bis zu 6 Menschen am Tisch; freie Plätze übernehmen Computer. Es gibt kein Zeitlimit für die Partie. Eine Stoppuhr zeigt nur, wie lange ihr schon spielt; offline steht sie im Pausenmenü
        still. Online geht es nach Epoche und Auswertung weiter, sobald alle „Weiter“ gedrückt haben, spätestens nach {ONLINE_AUTO_ACK / 1000} Sekunden. Trennt sich jemand, wartet die Partie {WAIT_SECONDS} Sekunden; danach spielt der Computer für diese Delegation, bis sie zurück ist.
      </p>
    ),
  },
  {
    title: 'Die Karte',
    body: (
      <>
        <p>
          Die Karte besteht aus Sechseckfeldern: Ebene, Wald, Hügelland, Gebirge, Küste und Meer, dazu Flüsse. Spielbar sind nur die Hauptstädte. Verbindungen zwischen Hauptstädten sind als
          Feldwege vorgezeichnet. Aufwendige Verbindungen führen durch Gebirge; Fähren verbinden Inseln und Halbinseln über das Meer.
        </p>
        <p>
          In der 3D-Ansicht liegt das Brett auf einem Spieltisch, gesehen von deinem Platz. Gegenüber stehen die Aufsteller der anderen Delegationen mit Europapunkten und Zahl der Handkarten. Vor dir
          liegen deine Ressourcen als Karten und dein Vorrat an Siedlungen, Städten und Straßen: Ein Klick auf eine Figur zeigt, wo du sie gerade bauen kannst.
        </p>
      </>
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
          <b>Geschichtsfrage</b> – erscheint direkt nach der Meldung „Du bist am Zug“; alle antworten gleichzeitig
        </li>
        <li>
          <b>Europakompass</b> – einmal drehen, Effekt ausführen. Das Feld steht erst fest, wenn die Scheibe stillsteht.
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
          <ResIcon r="K" /> <b>Kapital</b> – für fast alles. Jede Siedlung liefert {B.production.base}, Kapital-Städte mehr.
        </li>
        <li>
          <ResIcon r="I" /> <b>Industrie</b> – für Straßen und Ausbau. Jede Siedlung liefert {B.production.base}, Industrie-Städte mehr.
        </li>
        <li>
          <ResIcon r="W" /> <b>Wissen</b> – für Siedlungen, Ausbau und Sehenswürdigkeiten. Jede Siedlung liefert {B.production.base}, Wissens-Städte mehr.
        </li>
        <li>
          <ResIcon r="D" /> <b>Diplomatie</b> – nur für richtige Antworten. Sie bezahlt die Gebühr beim Handel und tauscht in der Bank {B.market.diplomacyRate}:1. Sie kann weder geraubt noch gehandelt werden.
        </li>
      </ul>
    ),
  },
  {
    title: 'Einnahmen',
    body: (
      <p>
        Zu Beginn deines Zuges zahlt jede deiner Siedlungen ihre Einnahmen: je {B.production.base} Kapital, Industrie und Wissen, dazu den Bonus ihrer Spezialisierung (+1 oder +2). Eine Stadt
        (Stufe 2) bringt in ihrer Spezialisierung +{B.production.levelBonus} mehr. Neue Siedlungen liefern erst in deinem nächsten Zug. Siedlungen bringen nie Diplomatie.
      </p>
    ),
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
        <p>
          Die Scheibe dreht sich, der rote Zeiger oben steht fest. In der 3D-Ansicht steht der Kompass rechts am Spieltisch; bei jeder Drehung – auch der anderen Delegationen – fährt die
          Kamera hin und danach zurück.
        </p>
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
        Beim Raub nimmst du einer Delegation bis zu {B.compass.robMax} Kapital, Industrie oder Wissen deiner Wahl (keine Diplomatie). Bei Sabotage wählst du eine gegnerische Siedlung: Ihr
        Besitzer zahlt sofort {B.compass.repair.K + B.compass.repair.I} Ressourcen zur Reparatur (bevorzugt {cost(B.compass.repair)}, sonst Kapital, Industrie oder Wissen). Kann er das nicht, verliert er die Siedlung und ihre
        Europapunkte; Straßen und geförderte Sehenswürdigkeiten bleiben. Die letzte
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
        In einer freien Hauptstadt, die du über deine eigenen Straßen von einer deiner Siedlungen aus erreichst, darfst du eine Siedlung gründen: {cost(B.cost.settle)}. Jede Hauptstadt gehört
        genau einer Delegation. Eine neue Siedlung bringt sofort <b>1 Europapunkt</b>. Jede Siedlung lässt sich einmal zur <b>Stadt</b> ausbauen: {cost(B.cost.upgrade)} – das bringt
        +1 Europapunkt und +1 in der Spezialisierung je Runde. Deine Startsiedlung bringt keinen Punkt; als Stadt bringt sie 1.
      </p>
    ),
  },
  {
    title: 'Spezialisierungen der Hauptstädte',
    body: (
      <>
        <p>
          Jede Hauptstadt hat eine Spezialisierung nach ihrem wirtschaftlichen oder kulturellen Profil. Sie bringt zusätzlich zu 1 Kapital, 1 Industrie und 1 Wissen einen Bonus von +1
          oder +2. Die Zuordnung ist eine spielerische Vereinfachung, keine Statistik.
        </p>
        <ul className="spec-list">
          {(['K', 'I', 'W'] as const).map((r) => (
            <li key={r}>
              <ResIcon r={r} /> <b>{resName[r]}:</b>{' '}
              {capitals
                .filter((c) => profileOf(c.id).spec === r)
                .map((c) => `${c.name} +${profileOf(c.id).bonus}`)
                .join(', ')}
            </li>
          ))}
        </ul>
      </>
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
    title: 'Handel und Bank',
    body: (
      <p>
        In deiner Aktionsphase kannst du anderen Delegationen Angebote machen („Du gibst“ / „Du bekommst“). Sie nehmen an, lehnen ab oder machen einen Gegenvorschlag, auf den du antwortest.
        Gehandelt werden Kapital, Industrie und Wissen. <b>Wer das Angebot macht, zahlt {B.tradeFee} Diplomatie je Ressource, die er bekommt</b> – für eine Ressource 1, für zwei 2.
        <br />
        In der <b>Bank</b> tauschst du jederzeit {B.market.diplomacyRate} Diplomatie gegen 1 Kapital, Industrie oder Wissen. Ab {B.market.minSettlements} eigenen Siedlungen (Stufe
        egal) tauscht sie auch Kapital, Industrie und Wissen {B.market.rate}:1.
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
        Nach Runde {B.rounds} endet die Partie. Es zählen Europapunkte aus Siedlungen, Städten und Sehenswürdigkeiten. Restliche Ressourcen zählen nicht – nutze sie rechtzeitig.
      </p>
    ),
  },
  {
    title: 'Tipps',
    body: (
      <ul>
        <li>Frühe Siedlungen vervielfachen die Einnahmen.</li>
        <li>Diplomatie ist knapp: Jede richtige Antwort zählt – ohne sie kannst du nicht handeln.</li>
        <li>Halte nach Möglichkeit 2 Ressourcen für eine Reparatur bereit.</li>
        <li>Spare 4 Diplomatie, wenn dir eine einzelne Ressource fehlt: Die Bank tauscht sie immer.</li>
      </ul>
    ),
  },
]

export function Rulebook({ onBack }: { onBack: () => void }) {
  const [i, setI] = useState(0)
  return (
    <Screen title="Spielregeln" onBack={onBack} wide>
      <div className="pdf-card">
        <FileText size={28} aria-hidden="true" />
        <div>
          <b>Kurzregeln mit Bildern (PDF, 5 Seiten)</b>
          <span className="muted small">Alles Wichtige für die erste Partie – zum Lesen, Drucken oder Teilen.</span>
        </div>
        <a className="btn" href="/eurolity-spielregeln.pdf" target="_blank" rel="noopener">
          <ExternalLink size={16} /> Öffnen
        </a>
        <a className="btn gold" href="/eurolity-spielregeln.pdf" download="EUROLITY-Spielregeln.pdf">
          <Download size={16} /> Herunterladen
        </a>
      </div>
      <div className="rulebook">
        <nav className="toc" aria-label="Kapitel">
          {chapters.map((c, k) => (
            <button key={k} className={k === i ? 'on' : ''} onClick={(e) => (setI(k), e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }))}>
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
