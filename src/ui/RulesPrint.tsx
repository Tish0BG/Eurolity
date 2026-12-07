/**
 * Die Spielregeln von EUROLITY (A4). Einzige Regelquelle: daraus entsteht `public/eurolity-spielregeln.pdf`
 * (`npm run regeln-pdf`, Aufruf `?druck=regeln`), und auf Telefonen zeigt der Bildschirm „Spielregeln“ dieselben Seiten.
 * Alle Zahlen kommen aus balance.ts und net/room.ts, die Bilder sind echte Bildschirmfotos des Spiels
 * (`public/regeln/`, erzeugt von den Browser-Tests).
 */
import type { ReactNode } from 'react'
import { BALANCE, RES, resName, sectorName, sectorText, type Stock } from '../core/balance'
import { capitals, links } from '../core/map'
import { profileOf } from '../data/cityProfiles'
import { landmarks } from '../data/landmarks'
import { CompassDial } from '../game/Compass'
import { Logo, ResAmount, ResIcon } from './brand'
import { ONLINE_AUTO_ACK, WAIT_SECONDS } from '../net/room'

const B = BALANCE
const L = B.landmark
const sum = B.compass.sectors.reduce((a, b) => a + b.weight, 0)
const equal = B.compass.sectors.every((x) => x.weight === B.compass.sectors[0].weight)
const pct = (w: number) => `${Math.round((w / sum) * 100)} %`
const cost = (x: Stock) => (
  <span className="cost-inline">
    {RES.filter((r) => x[r]).map((r) => (
      <ResAmount key={r} r={r} n={x[r]} size={15} />
    ))}
  </span>
)
const img = (name: string) => `/regeln/${name}.jpg`

function Page({ n, title, kicker, children }: { n: number; title?: string; kicker?: string; children: ReactNode }) {
  return (
    <section className="print-page">
      {title && (
        <header className="pp-head">
          <span className="kicker">{kicker}</span>
          <h2>{title}</h2>
        </header>
      )}
      <div className="pp-body">{children}</div>
      <footer className="pp-foot">
        <span>EUROLITY 1.0 · Spielregeln</span>
        <span>{n}</span>
      </footer>
    </section>
  )
}

function Shot({ name, caption, step }: { name: string; caption: ReactNode; step?: number }) {
  return (
    <figure className="pp-shot">
      <img src={img(name)} alt="" />
      <figcaption>
        {step !== undefined && <b className="pp-step">{step}</b>}
        <span>{caption}</span>
      </figcaption>
    </figure>
  )
}

const TURN: { t: string; d: ReactNode }[] = [
  { t: 'Am Zug', d: <>Eine Meldung zeigt, wer am Zug ist. Jede Siedlung dieser Delegation zahlt jetzt ihre Einnahmen{B.production.secondPassBase ? '' : ' (in der zweiten Runde nur die Spezialisierung)'}.</> },
  { t: 'Geschichtsfrage', d: <>Die Frage wird angekündigt, dann antworten alle gleichzeitig, {B.question.seconds} Sekunden. Richtig: +{B.question.reward} Diplomatie.</> },
  { t: 'Europakompass', d: <>Wer am Zug ist, dreht einmal. Erst wenn die Scheibe stillsteht, gilt das Feld – vorher ist keine Aktion möglich.</> },
  { t: 'Freie Aktionen', d: <>Bauen, handeln, investieren – so oft deine Ressourcen reichen.</> },
  { t: 'Zug beenden', d: <>Du beendest deinen Zug selbst. Es gibt keine Zugzeit.</> },
]

export function RulesPrint() {
  return (
    <div className="print-doc">
      {/* 1 – Titel */}
      <section className="print-page cover">
        <div className="cover-top">
          <Logo size={58} light claim />
          <h1>Spielregeln</h1>
          <p className="cover-sub">Alles, was du zum Spielen brauchst – mit Bildern aus dem Spiel.</p>
        </div>
        <img className="cover-img" src={img('spieltisch')} alt="" />
        <ul className="cover-facts">
          <li>
            <b>4–6</b>
            <span>Delegationen – offline gegen Computer oder online mit Freunden</span>
          </li>
          <li>
            <b>{B.rounds} × {B.passes}</b>
            <span>Epochen europäischer Geschichte seit 1945, jede mit {B.passes} Runden</span>
          </li>
          <li>
            <b>{capitals.length}</b>
            <span>Hauptstädte, {links.length} Verbindungen, {landmarks.length} Sehenswürdigkeiten</span>
          </li>
        </ul>
        <p className="cover-goal">
          <b>Ziel:</b> Baue Straßen zwischen Hauptstädten, gründe Siedlungen, baue sie zu Städten aus und fördere Sehenswürdigkeiten. Wer nach {B.rounds} Epochen die meisten <b>Europapunkte</b> hat, gewinnt.
        </p>
        <footer className="pp-foot">
          <span>EUROLITY 1.0 · Entdecke Europa. Baue Geschichte.</span>
          <span>1</span>
        </footer>
      </section>

      {/* 2 – Überblick */}
      <Page n={2} kicker="Auf einen Blick" title="So läuft eine Partie">
        <ol className="pp-flow">
          {TURN.map((x, i) => (
            <li key={x.t}>
              <b className="pp-step">{i + 1}</b>
              <div>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="pp-note pp-rounds">
          <span className="pp-dots" aria-hidden="true">
            <i className="now" />
            <i />
          </span>
          <p>
            <b>Epochen und Runden:</b> Die Partie hat {B.rounds} Epochen, jede Epoche hat {B.passes} Runden. In jeder Runde ist jede Delegation einmal am Zug – in einer Epoche also zweimal. Die Punkte unter „Runde“ oben im Bildschirm zeigen, welche Runde läuft. Der Startspieler wechselt jede Runde um einen Platz. Mit jeder Epoche kommen neue Fragen und neue Sehenswürdigkeiten.
          </p>
        </div>
        <div className="pp-cols">
          <div className="pp-box">
            <h3>Die vier Ressourcen</h3>
            <ul className="pp-res">
              <li>
                <ResIcon r="K" size={22} /> <span><b>{resName.K}</b> – für fast alles</span>
              </li>
              <li>
                <ResIcon r="I" size={22} /> <span><b>{resName.I}</b> – Straßen und Ausbau</span>
              </li>
              <li>
                <ResIcon r="W" size={22} /> <span><b>{resName.W}</b> – Siedlungen, Ausbau, Sehenswürdigkeiten</span>
              </li>
              <li>
                <ResIcon r="D" size={22} /> <span><b>{resName.D}</b> – nur durch richtige Antworten; Handelsgebühr und Bank ({B.market.diplomacyRate}:1). Nicht raubbar, nicht handelbar.</span>
              </li>
            </ul>
          </div>
          <div className="pp-box">
            <h3>Europapunkte</h3>
            <table className="pp-table">
              <tbody>
                <tr>
                  <td>Neue Siedlung</td>
                  <td>
                    <b>1</b>
                  </td>
                </tr>
                <tr>
                  <td>Ausbau zur Stadt</td>
                  <td>
                    <b>+1</b>
                  </td>
                </tr>
                <tr>
                  <td>Startsiedlung (als Stadt)</td>
                  <td>
                    <b>0 (1)</b>
                  </td>
                </tr>
                <tr>
                  <td>Sehenswürdigkeit klein / bedeutend / Wahrzeichen</td>
                  <td>
                    <b>
                      {L.klein.points} / {L.bedeutend.points} / {L.wahrzeichen.points}
                    </b>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="pp-small">Restliche Ressourcen zählen am Ende nicht. Gleichstand: mehr geförderte Sehenswürdigkeiten gewinnt, sonst geteilter Sieg.</p>
          </div>
        </div>
      </Page>

      {/* 3 – Ein Zug in Bildern */}
      <Page n={3} kicker="Vorbereitung und ein Zug in Bildern" title="Start, Frage, Kompass, Aktionen">
        <div className="pp-cols start">
          <Shot name="startstadt" caption={<>Vor der ersten Runde: Startstadt wählen. Die Infokarte zeigt Ertrag, freie Wege und Sehenswürdigkeiten.</>} />
          <div className="pp-box">
            <h3>Vorbereitung</h3>
            <ul>
              <li>Jede Delegation erhält {cost(B.start)}.</li>
              <li>Nacheinander wählt jede Delegation eine freie <b>Starthauptstadt</b>. Dort steht ihre erste Siedlung, kostenlos.</li>
              <li>Zwei Startstädte dürfen nicht direkt verbunden sein.</li>
            </ul>
          </div>
        </div>
        <div className="pp-shots">
          <Shot step={1} name="frage" caption={<>Alle beantworten dieselbe Frage. Die Zeit läuft erst, wenn die Karte aufgedeckt ist; Antworten bleiben bis zur Auflösung verdeckt.</>} />
          <Shot step={2} name="kompass" caption={<>Der Europakompass dreht einmal. Das Feld unter dem roten Zeiger gilt, sobald die Scheibe stillsteht.</>} />
          <Shot step={3} name="bauen" caption={<>„Bauen“ hebt alle Orte hervor, an denen du jetzt bauen kannst. Ein Klick auf eine Figur im Vorrat zeigt nur ihre Bauplätze.</>} />
          <Shot step={4} name="handeln" caption={<>Handeln mit anderen Delegationen oder mit der Bank. Danach beendest du deinen Zug selbst.</>} />
        </div>
      </Page>

      {/* 4 – Bauen */}
      <Page n={4} kicker="Aktionen" title="Bauen, Einnahmen, Sehenswürdigkeiten">
        <table className="pp-table wide">
          <thead>
            <tr>
              <th>Aktion</th>
              <th>Kosten</th>
              <th>Wirkung</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <b>Straße</b>
              </td>
              <td>
                {cost(B.cost.road)}
                <br />
                <span className="pp-small">Gebirge oder Fähre: {cost(B.cost.roadHard)}</span>
              </td>
              <td>Verbindet zwei Hauptstädte. Muss an dein Netz anschließen. Jede Verbindung gehört nur einer Delegation.</td>
            </tr>
            <tr>
              <td>
                <b>Siedlung</b>
              </td>
              <td>{cost(B.cost.settle)}</td>
              <td>In einer freien Hauptstadt, die du über eigene Straßen erreichst. Sofort 1 Europapunkt.</td>
            </tr>
            <tr>
              <td>
                <b>Ausbau zur Stadt</b>
              </td>
              <td>{cost(B.cost.upgrade)}</td>
              <td>Einmal je Siedlung: +1 Europapunkt und +{B.production.levelBonus} Einnahme in der Spezialisierung.</td>
            </tr>
          </tbody>
        </table>
        <div className="pp-cols">
          <div className="pp-box">
            <h3>Straßen – wichtig</h3>
            <ul>
              <li>Eine fremde Straße kannst du weder bauen noch benutzen.</li>
              <li>Eine Hauptstadt einer anderen Delegation ist für dich eine Sackgasse.</li>
              <li>Sichere dir früh die Wege zu den Hauptstädten, die du erreichen willst.</li>
            </ul>
          </div>
          <div className="pp-box">
            <h3>Spezialisierung</h3>
            <p>Jede Hauptstadt bringt zusätzlich +1 oder +2 in einer Ressource:</p>
            <ul className="pp-res">
              {(['K', 'I', 'W'] as const).map((r) => (
                <li key={r}>
                  <ResIcon r={r} size={18} /> <span><b>{resName[r]}</b>: {capitals.filter((c) => profileOf(c.id).spec === r).length} Städte</span>
                </li>
              ))}
            </ul>
            <p className="pp-small">
              Beispiel: Eine Siedlung in einer Industrie-Hauptstadt (+1) bringt {B.production.base} Kapital, {B.production.base + 1} Industrie und {B.production.base} Wissen; als Stadt {B.production.base + 1 + B.production.levelBonus} Industrie. Neue Siedlungen liefern erst in deinem nächsten Zug. Siedlungen bringen nie Diplomatie.
              {!B.production.secondPassBase && <> <b>In der zweiten Runde einer Epoche</b> zahlt jede Siedlung nur ihre Spezialisierung.</>}
            </p>
          </div>
        </div>
        <div className="pp-box">
          <h3>Sehenswürdigkeiten fördern („Investieren“)</h3>
          <table className="pp-table">
            <thead>
              <tr>
                <th>Größe</th>
                <th>Kosten</th>
                <th>Punkte</th>
                <th>Voraussetzung</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Klein', L.klein],
                  ['Bedeutend', L.bedeutend],
                  ['Europäisches Wahrzeichen', L.wahrzeichen],
                ] as const
              ).map(([n, x]) => (
                <tr key={n}>
                  <td>{n}</td>
                  <td>{cost(x.cost)}</td>
                  <td>
                    <b>{x.points}</b>
                  </td>
                  <td>{x.minLevel >= 2 ? 'Stadt' : 'Siedlung'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pp-small">Nur in eigenen Hauptstädten, jede Sehenswürdigkeit einmal. Sie wird verfügbar, sobald die laufende Epoche ihr Fertigstellungsjahr erreicht.</p>
        </div>
      </Page>

      {/* 5 – Kompass */}
      <Page n={5} kicker="Ereignisse" title="Der Europakompass">
        <div className="pp-compass">
          <CompassDial result={null} spinKey={0} size={170} />
          <table className="pp-table">
            <tbody>
              {B.compass.sectors.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{sectorName[x.id]}</b>
                  </td>
                  <td className="num nowrap">{pct(x.weight)}</td>
                  <td>{sectorText[x.id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {equal ? (
            <>
              <b>Alle {B.compass.sectors.length} Felder sind gleich groß und gleich wahrscheinlich</b> (je 1/{B.compass.sectors.length}).{' '}
            </>
          ) : null}
          Die Scheibe dreht sich, der rote Zeiger oben steht fest. Das Feld gilt erst, wenn die Scheibe stillsteht. Solange sie dreht, kann niemand bauen, handeln, investieren oder den Zug beenden. Bei jeder Drehung – auch der anderen Delegationen – fährt die Kamera zum Kompass und danach zurück.
        </p>
        <div className="pp-cols">
          <div className="pp-box">
            <h3>Boni</h3>
            <p>
              <b>{sectorName.kapital}, {sectorName.industrie}, {sectorName.wissen}:</b> {sectorText.kapital}, {sectorText.industrie} oder {sectorText.wissen}. <b>{sectorName.wahl}:</b> {sectorText.wahl}.
            </p>
          </div>
          <div className="pp-box">
            <h3>Aussetzen</h3>
            <p>
              Dein Zug endet ohne Aktionen. Das Ergebnis bleibt sichtbar, bis du <b>„Verstanden – Zug beenden“</b> drückst; erst dann ist die nächste Delegation am Zug. Setzt eine andere Delegation aus, zeigt eine kurze Meldung das an.
            </p>
          </div>
        </div>
        <div className="pp-box">
          <h3>Ressourcenraub und Sabotage</h3>
          <p>
            <b>Raub:</b> Du nimmst einer Delegation bis zu {B.compass.robMax} Kapital, Industrie oder Wissen deiner Wahl (keine Diplomatie).
          </p>
          <p>
            <b>Sabotage:</b> Du wählst eine gegnerische Siedlung. Ihr Besitzer zahlt sofort {B.compass.repair.K + B.compass.repair.I} Ressourcen Reparatur (bevorzugt {cost(B.compass.repair)}, sonst Kapital, Industrie oder Wissen). Kann er das nicht, verliert er die Siedlung und ihre Europapunkte; Straßen und geförderte Sehenswürdigkeiten bleiben. Die letzte Siedlung einer Delegation ist geschützt.
          </p>
          <p>
            {B.compass.onlyAhead && (
              <>
                <b>Aufholregel:</b> Raub und Sabotage treffen nur Delegationen mit mindestens so vielen Europapunkten wie du.{' '}
              </>
            )}
            Gibt es kein gültiges Ziel, entfällt der Effekt.
          </p>
        </div>
      </Page>

      {/* 6 – Handel, Zeit, Spielende */}
      <Page n={6} kicker="Handel und Wertung" title="Handel, Zeit und Spielende">
        <div className="pp-cols">
          <div className="pp-box">
            <h3>Handel mit Delegationen</h3>
            <p>
              In deiner Aktionsphase machst du anderen Delegationen Angebote („Du gibst“ / „Du bekommst“). Sie nehmen an, lehnen ab oder machen einen Gegenvorschlag, auf den du antwortest. Gehandelt werden Kapital, Industrie und Wissen.
            </p>
            <p>
              <b>Wer das Angebot macht, zahlt {B.tradeFee} Diplomatie je Ressource, die er bekommt.</b>
            </p>
          </div>
          <div className="pp-box">
            <h3>Bank</h3>
            <p>
              {B.market.diplomacyRate} Diplomatie → 1 Kapital, Industrie oder Wissen, jederzeit in deinem Zug. Ab {B.market.minSettlements} eigenen Siedlungen tauscht die Bank auch Kapital, Industrie und Wissen {B.market.rate}:1.
            </p>
          </div>
        </div>
        <div className="pp-cols">
          <div className="pp-box">
            <h3>Geschichtsfragen</h3>
            <p>
              In jedem Zug beantworten alle dieselbe Frage mit vier Antworten. Die {B.question.seconds} Sekunden beginnen erst, wenn die Karte aufgedeckt ist; die Frage endet, sobald alle geantwortet haben. Antworten bleiben bis zur Auflösung verdeckt. Computer-Delegationen kennen je nach Schwierigkeit {Math.round(B.knowledge.einfach * 100)} / {Math.round(B.knowledge.normal * 100)} / {Math.round(B.knowledge.schwer * 100)} % der Antworten.
            </p>
          </div>
          <div className="pp-box">
            <h3>Zeit</h3>
            <p>
              Es gibt kein Zeitlimit für die Partie und keine Zugzeit. Epochen und Auswertungen bestätigst du mit „Epoche beginnen“ und „Weiter“. Die Stoppuhr oben zeigt die gespielte Zeit; im Pausenmenü steht sie still.
            </p>
          </div>
        </div>
        <div className="pp-box">
          <h3>Spielende und Wertung</h3>
          <p>
            Nach der {B.passes}. Runde der {B.rounds}. Epoche endet die Partie. Es zählen Europapunkte aus Siedlungen, Städten und Sehenswürdigkeiten; restliche Ressourcen zählen nicht. Bei Gleichstand gewinnt, wer mehr Sehenswürdigkeiten gefördert hat; ist auch das gleich, teilen sich die Delegationen den Sieg.
          </p>
        </div>
        <div>
          <div className="pp-box">
            <h3>Online spielen</h3>
            <p>
              <b>Spielen → Mit Freunden.</b> Der Gastgeber teilt Code oder QR-Code, alle melden sich bereit, dann startet er. Freie Plätze übernehmen Computer. Nach Epoche und Auswertung geht es weiter, sobald alle „Weiter“ gedrückt haben, spätestens nach {ONLINE_AUTO_ACK / 1000} Sekunden. Trennt sich jemand, wartet die Partie {WAIT_SECONDS} Sekunden; danach spielt der Computer, bis die Person zurück ist.
            </p>
          </div>
        </div>
      </Page>

      {/* 7 – Karte und Hauptstädte */}
      <Page n={7} kicker="Nachschlagen" title="Die Karte und ihre Hauptstädte">
        <p>
          Die Karte besteht aus Sechseckfeldern: Ebene, Wald, Hügelland, Gebirge, Küste und Meer, dazu Flüsse. Spielbar sind nur die {capitals.length} Hauptstädte; ihre {links.length} Verbindungen sind als Feldwege vorgezeichnet. Aufwendige Verbindungen führen durch Gebirge, Fähren über das Meer. In der 3D-Ansicht liegt das Brett auf einem Spieltisch; du kannst die Kamera drehen und zoomen, nach einigen Sekunden oder mit „Zurück zum Tisch“ kehrt sie an deinen Platz zurück.
        </p>
        <div className="pp-box">
          <h3>Besitzgrenzen</h3>
          <p>
            Farbige Konturen zeigen, welche Felder zu wem gehören: das Feld jeder Siedlung, die Felder rundherum und die Felder entlang eigener Straßen. Weiß umrandete Felder sind umstritten. Die Grenzen sind nur eine Anzeige und ändern keine Regel.
          </p>
        </div>
        <div className="pp-box">
          <h3>Spezialisierungen der Hauptstädte</h3>
          <p className="pp-small">
            Jede Hauptstadt bringt zusätzlich zu je {B.production.base} Kapital, Industrie und Wissen einen Bonus von +1 oder +2. Die Zuordnung ist eine spielerische Vereinfachung, keine Statistik.
          </p>
          <ul className="pp-spec">
            {(['K', 'I', 'W'] as const).map((r) => (
              <li key={r}>
                <ResIcon r={r} size={18} /> <b>{resName[r]}:</b>{' '}
                {capitals
                  .filter((c) => profileOf(c.id).spec === r)
                  .map((c) => `${c.name} +${profileOf(c.id).bonus}`)
                  .join(', ')}
              </li>
            ))}
          </ul>
        </div>
        <div className="pp-cols">
          <div className="pp-box tips">
            <h3>Tipps für die erste Partie</h3>
            <ul>
              <li>Frühe Siedlungen vervielfachen deine Einnahmen.</li>
              <li>Jede richtige Antwort zählt – ohne Diplomatie kein Handel.</li>
              <li>Halte 2 Ressourcen für eine Reparatur bereit.</li>
              <li>Fehlt dir eine einzelne Ressource, tauscht die Bank sie immer gegen {B.market.diplomacyRate} Diplomatie.</li>
            </ul>
          </div>
        <div className="pp-box">
          <h3>Spielmaterial</h3>
          <ul>
            <li>
              Europakarte mit {capitals.length} Hauptstädten und {links.length} Verbindungen
            </li>
            <li>Vier Ressourcen: {RES.map((r) => resName[r]).join(', ')}</li>
            <li>Europakompass mit {B.compass.sectors.length} gleich großen Feldern</li>
            <li>{landmarks.length} Sehenswürdigkeiten in drei Größen</li>
            <li>
              {B.rounds} Epochen mit Archivtexten und je mindestens 12 Geschichtsfragen
            </li>
          </ul>
        </div>
        </div>
      </Page>
    </div>
  )
}
