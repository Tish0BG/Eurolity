# Architektur

EUROLITY ist eine statische Single-Page-App mit React 19, TypeScript und Vite. Die 3D-Karte nutzt Three.js. Offline gibt es keinen Server: Spielstände liegen im Browser oder in exportierten JSON-Dateien. Online-Partien nutzen eine Supabase-Datenbank (Postgres mit Realtime) als gemeinsamen Datenbaum; die Regeln laufen dabei im Browser des Gastgebers.

## Programmteile

| Ordner | Inhalt |
|---|---|
| `src/core/` | Spielregeln ohne Abhängigkeit von React oder Three.js |
| `src/core/balance.ts` | alle Spielwerte (Kosten, Erträge, Kompass, Zeit) |
| `src/core/model.ts` | Typen (`GameState`, `GameAction`), Zufallsgenerator mit Seed, Farben |
| `src/core/rules.ts` | `createGame`, `validateAction` (Grund auf Deutsch), `applyAction`, Einkommen, Netze, Wertung, Replay |
| `src/core/clock.ts` | Stoppuhr-Format und Restzeit der laufenden Frage (30 s) |
| `src/core/map.ts` | lädt `src/data/hexmap.json`; Hexgeometrie, Hauptstädte, Verbindungen, Flüsse |
| `src/core/bots.ts` | Computer-Delegationen (`decide`) |
| `src/content/` | Epochen als JSON und Prüfung `validateContent` |
| `src/data/` | Hexkarte (erzeugt), Sehenswürdigkeiten mit Quellen, Spezialisierungen der Städte (`cityProfiles.ts`), Zeitleiste |
| `src/rendering/` | Three.js: Hexwelt (`hexWorld.ts`), prozedurale Modelle (`models.ts`, `miniatures.ts`) |
| `src/game/` | Spielansicht: Zustand und Automatik (`useGame.ts`), Karte 3D/2D, Dialoge, Panels, Tutorial, Ereignistexte |
| `src/ui/` | Menü, Spielen (Offline/Online), Spielvorbereitung, Online-Räume (`Online.tsx`), Einstellungen, Spielregeln als PDF-Ansicht (`Rulebook.tsx`) und deren Vorlage (`RulesPrint.tsx`, zugleich die Blätter auf Telefonen), Geschichtsarchiv, Marke, Speichern, Klang |
| `src/style.css` | Gestaltung mit Tokens. Hauptmenü, alle Unterseiten (`.screen.dark`) und die Spielansicht (`.game`) teilen ein Bild: dunkles Marineblau, Glaskarten, Messingkanten. Lese-Seiten der Regeln und des Archivs bleiben helles Papier. In der Spielansicht gibt es keine Fußleiste mehr: Unten schwebt ein Dock (`.dock`) mit einer Zeile Hinweis und den Aktionen. Ressourcen zeigt es nur, wenn die Handkarten nicht auf dem 3D-Tisch zu sehen sind (2D-Karte, Draufsicht, Smartphone); `.game.table-view` blendet sie sonst aus. |
| `src/net/` | Online-Modus: Datenschicht (`backend.ts`, `treeBackend.ts`, `supabaseBackend.ts`, `localBackend.ts`), Raumregeln ohne Netzwerk (`room.ts`), Gastgeber und Gast (`online.ts`) |
| `scripts/` | Kartengenerator (Python), Inhaltswerkzeuge, Simulation, Offline-Cache, Regel-PDF (`regeln-pdf.ts`) |
| `supabase/` | Datenbank für Online-Partien (`eurolity.sql`: Tabelle, Berechtigungen, Echtzeit-Meldungen) |
| `tests/` | Regeltests und Online-Regeln (Vitest) |
| `e2e/` | Browser-Tests, Bildschirmfotos und Zeitmessung (Playwright) |

## Aktionsweg

1. Die Oberfläche oder ein Bot erzeugt eine `GameAction`.
2. `validateAction(state, action)` liefert `null` oder einen deutschen Grund. Die Oberfläche zeigt diesen Grund an deaktivierten Knöpfen an.
3. `applyAction(state, action)` erzeugt einen neuen Zustand. Der alte Zustand wird nicht verändert.
4. Jede Aktion trägt `ms`, die seit dem letzten Ereignis verbrauchte Zeit. So bleibt die Spieluhr deterministisch.
5. `useGame` speichert jede Aktion in der Sitzung und sichert automatisch (`eurolity-autosave-2`). Spielstände der Regelversion 1 (`eurolity-autosave`) werden nur noch zum Export angeboten.

Die Engine hat keine eigene Uhr. Zeitabhängiges sendet die Oberfläche als Aktionen:
- `showQuestion`, sobald die Fragekarte gezogen und umgedreht ist; ab dann laufen die 30 s
- `answer` mit Option −1, wenn die Fragezeit abläuft
- `tick` alle 5 s, damit die Stoppuhr gesichert wird

Zufall (Fragenreihenfolge, Kompass, Bot-Wissen) kommt nur aus dem Seed im Spielstand. Gleiche Aktionen ergeben deshalb immer denselben Verlauf.

## Speichern und Laden

Ein Spielstand ist `{ format: 'EUROLITY', rules: 1, state, actions }`.

Beim Laden:
1. Das Spiel erzeugt mit `createGame` aus Konfiguration und Seed eine neue Partie.
2. Es spielt alle Aktionen erneut ab.
3. Es vergleicht das Ergebnis mit dem gespeicherten Zustand.

Weicht beides ab, wird der Spielstand abgelehnt. Einnahmen, Antworten und Kompass können so nicht doppelt zählen.

Spielstände von EUROPA 4.0 (`format: 'EUROPA'`) werden erkannt. Sie werden nur als Datei exportiert (`europa-alte-spielstaende.json`) und lassen sich nicht weiterspielen.

## Ablauf der Automatik (`src/game/useGame.ts`)

Je Phase löst `useGame` die nötigen Aktionen aus:
- Bot-Startwahl
- Epocheneinleitung
- Bot-Antworten
- Zeitüberschreitung bei Fragen
- Kompassdrehungen
- Bot-Effekte
- Bot-Aktionen
- Antworten auf Handelsangebote

Im Pausenmenü steht die Automatik still.

Es ist immer höchstens ein Dialog offen. Die Reihenfolge ist:
1. Spielende
2. Epoche
3. Frage
4. Auflösung
5. eigener Kompass
6. Effekt
7. Angebot

## Präsentationswarteschlange (`src/game/presentation.ts`)
- Neue Logeinträge werden zu Meldungen mit Priorität, Mindestdauer und Bestätigungspflicht.
- Kritisch und mit „Verstanden“ zu bestätigen: Raub gegen dich, Sabotage mit Reparatur, Verlust einer Siedlung, Aussetzen. Diese Fenster schließen sich nie von selbst, auch nicht im Schnellmodus.
- Selbstschließend, als Karte in der Bildmitte (`PresentationLayer.tsx`, Klang je Art über `play`): eigener Zugbeginn (groß, mit Porträt, 1,7 s), fremder Zugbeginn (1,5 s), danach die Ankündigung „Geschichtsfrage“ (1,4 s), fremdes Aussetzen (Banner), Beginn der zweiten Runde einer Epoche, Sehenswürdigkeit, neue Siedlung, neue Stadt, eigener Raub, Kompassbonus.
- Solange eine Meldung läuft, hält `useGame` über `hold` Computerzüge und das Aufdecken der Frage zurück. Die Fragekarte wird erst eingeblendet, wenn keine Meldung mehr läuft; sie deckt sich danach in etwa 0,5 s auf. Die Regeln und Zeitstempel bleiben unverändert.
- Eingehende Handelsangebote haben ihr eigenes Fenster und warten ebenfalls auf eine Antwort.

## Zug, Runden und Kompass in der Oberfläche
- **Runden:** `GameState.round` ist die Epoche (1–5), `GameState.pass` die Runde darin (1–2). `finishTurn` beginnt nach der letzten Delegation zuerst die zweite Runde (Logeintrag `pass`), erst danach Auswertung und nächste Epoche. Spielstände ohne `pass` (3.1) und Spielstände der Regelversion 3 (3.2) werden als `LegacySaveError` erkannt; EUROLITY 1.0 setzt nur Regelversion 4 fort. `nextIncome(s, p)` sagt die Einnahmen des nächsten eigenen Zuges voraus (erste oder zweite Runde).
- **Beschriftung am Kompass** (`SpinCaption` in `GameScreen.tsx`): `hexWorld` legt im Beschriftungs-Layer ein Element `compassAnchor` an und setzt es in jedem Bild auf die projizierte Position über dem hinteren Rand der Kompassscheibe; `Map.tsx` rendert die Beschriftung per Portal hinein. Sie ist HTML über dem Bild und kann deshalb nicht in die Kartenplatte schneiden.
- **`compassBusy`** (`GameScreen.tsx`): wahr, solange der eigene Kompass dreht, sein Ergebnis noch nicht gesehen wurde oder „Aussetzen“ auf Bestätigung wartet. Dann sind alle Dock-Knöpfe und Klicks auf den Vorrat gesperrt, offene Fenster schließen sich, und ein Kompassbonus wird im Vorrat erst danach gezeigt.
- **Tutorial** (`tutorial.tsx`): zehn Schritte; Schritte mit Aufgabe haben eine Bedingung `done(s, me, busy)` und gehen nur weiter, wenn sie erfüllt ist (`next(from)` verhindert doppeltes Weiterschalten). `allow` gibt die freien Dock-Knöpfe vor; der passende Knopf pulsiert (`.tut-target`). `createGame` mit `config.tutorial`: der Mensch beginnt, hat genug Ressourcen, sein Kompass zeigt einen Bonus.
- **Chronik** (`Chronicle.tsx`): Einträge nach Zügen gruppiert (neuester Zug oben), Überschriften „Epoche · Runde“, Symbol und Farbe je Ereignis, Filter Alles/Ich/Bauen/Handel/Kompass.
- **Entwicklungsparameter** (nur `npm run dev`): `?seed=N` fester Spielzufall, `?kompass=<feld>` fester Kompass für den Menschen (`config.testSector`), `?schnell` Testmodus.

## Darstellung

**3D-Karte (`src/rendering/`)**
- `hexWorld.ts` setzt die Szene zusammen und hält die Schnittstelle `createWorld`/`World`.
- **Kamera** (`hexWorld.ts`): Sie ruht in der Grundstellung (Blick der eigenen Delegation auf den Tisch). Nur zwei Anlässe holen sie näher heran: ein gewähltes Bauziel bzw. die Stadt im Fenster „Investieren“ (`World.focus` / `release`) und der Kompass (`spinCompass`). Mit Maus oder Fingern kann man sich in Grenzen umsehen (±0,8 rad drehen, etwas kippen, 0,32- bis 1,15-fach zoomen, wenig verschieben); erst 8 s nach der letzten Bewegung fährt sie in die Ruheansicht zurück, jede neue Bewegung startet die Frist neu. Solange sie nicht ruht, meldet `onAway` das an `Map.tsx`, das den Knopf „Zurück zum Tisch“ zeigt (`World.home()`). Während gesteuerter Fahrten ist die Bedienung gesperrt. Bei „Bauen“ ohne gewähltes Ziel zeigt `focus({ kind: 'area' })` alle gültigen Bauplätze. `World.setInset(px)` hält den Bereich über dem Dock so im Bild wie ohne Dock (`setViewOffset`); der Streifen darunter zeigt mehr Tisch. Gewöhnliche Ortsnamen, die sich überdecken, werden ausgeblendet (`.covered`); Bauziele, eigene und gewählte Orte bleiben immer sichtbar.
- `terrain.ts`: ein zusammenhängendes Geländenetz (Raster 0,16–0,34 je nach Grafikstufe) mit Höhen aus `geo.metersAt` (Annäherung aus Natural-Earth-Rastern) und Kamm-Rauschen. Der Shader mischt Biomfarben, Ackerparzellen, Fels an steilen Hängen, Schnee nach Höhe und Breite, gravierte Hexfugen und die Territorien. Dazu eine eigene Wasserfläche mit Tiefenfarbe, Schaum und Wellen-Normal-Map.
- `vegetation.ts`: je 3 Nadel- und Laubbaumformen als Instanzen; Straßenkorridore, Flüsse und Stadtzonen bleiben frei.
- `roads.ts`: geplante Routen aus den Kartendaten als Feldweg, Fährlinie, Brücke oder Tunnelportal; gebaute Straßen mit Asphalt, Randstreifen in Spielerfarbe, Leitplanken, Meilensteinen und Fahne.
- `settlements.ts`: Siedlungen in 5 stilistischen Regionalfamilien mit 3 Ausbaustufen.
- `territory.ts`: berechnet die sichtbaren Gebiete (Siedlungsfeld 3, Nachbarfelder 2, Straßenfelder 1; gleich starke fremde Ansprüche sind „umstritten“). Die 3D-Karte liest sie als kleine Datentextur je Axialkoordinate, die 2D-Karte zeichnet dieselben Felder als SVG. Einstellung „Besitz anzeigen“: Gebiete, Eigene hervorheben, Nur Grenzen.
- `board.ts`: Holzrahmen mit Messing, Licht mit drei Lichtstimmungen.
- `table.ts`: Spieltisch aus Sicht der eigenen Delegation (Kamera im Süden). Dunkler Raum mit Lichtkegel (`board.ts`, Hintergrund als Verlauf je Tageszeit), marineblaue Lederauflage (`leatherTexture`) mit Messinglinien; Aufsteller der anderen Delegationen (Porträt als `CanvasTexture`, gezeichnet aus dem SVG-Porträt über `react-dom/server`), Name, Europapunkte, Zahl der Handkarten und ein Stapel verdeckter Karten; die Delegation am Zug leuchtet. Vor dir von links: die Statuskarte (Porträt, Europapunkte, Zahl der Siedlungen, Städte, Straßen und Sehenswürdigkeiten, Startstadt mit Bonus; große Zahlen und gezeichnete Symbole statt kleiner Beschriftung), die Ressourcen als Kartenfächer und der Vorrat (Schild hinter den Figuren) an Siedlung, Stadt und Straße – ein Klick meldet `onPick('supply', art)`, die Oberfläche öffnet den Baumodus nur für diese Art. Rechts am Tischrand der Europakompass.
- `compassModel.ts`: gemeinsames 3D-Modell des Kompasses (drehende Scheibe, feste Zeigerzunge, Messingstege) für das Kompassfenster und den Tisch.
- Brettkante: Gelände und Wasser werden großzügig vernetzt und im Fragment-Shader exakt an der Innenkante des Rahmens verworfen (`inBoard`). Wo das Gelände höher als der Rahmen liegt, schließt eine senkrechte Erdkante den Schnitt.
- Bei einer Zustandsänderung werden nur die betroffenen Teile über Signaturen neu aufgebaut (Straßen, Städte, Territorien, Hervorhebungen).
- Die Beschriftung ist eine HTML-Ebene über der Karte. Ist das Fenster verborgen, wird nicht gezeichnet.
- Steht WebGL nicht zur Verfügung oder geht der Kontext verloren, bietet die Ansicht mit einem Klick die 2D-Karte an.
- Alles ist prozedural und stilisiert, nicht fotorealistisch. Es gibt keine Modell- oder Bilddateien.

**2D-Karte**
- Eine SVG-Karte aus denselben Daten (Felder, Routen, Territorien). Sie ist als Grafikstufe „2D“ wählbar und dient als Ersatz.

**Modelle**
- Siedlungen, Städte (gezeigt mit dem großen Stadtmodell der Regionalfamilie), beschädigte Siedlungen und alle 65 Sehenswürdigkeiten werden prozedural aus einfachen Grundkörpern gebaut. Besitz zeigt eine Platte und ein Banner in der Delegationsfarbe. Es gibt keine Modelldateien. Die Figuren am Tisch und die Boote auf dem Meer sind schlichte Spielsteine aus wenigen Formen.

**Europakompass (`src/rendering/compassModel.ts`, `src/game/Compass3D.tsx`, `src/game/Compass.tsx`)**
- Drehende Scheibe mit Feldern in der Größe ihrer Gewichte und Feldnamen, fester roter Zeiger oben, Messingstege mit Ratschenklick, Auslaufen über 3,2 s.
- In 3D dreht der Kompass am Tisch (`World.spinCompass`): Die Kamera fährt hin, `onStop` meldet den Stillstand, nach 1,7 s fährt sie in die Ruheansicht zurück. Das Kompassfenster liegt dann unten und zeigt nur Knopf und Ergebnis.
- In 2D oder ohne WebGL zeigt das Fenster den Kompass selbst (3D-Objekt oder gezeichnete Scheibe); fremde Drehungen erscheinen als kleines Bild.
- `GameScreen` merkt sich die zuletzt beendete Drehung. Solange eine Drehung läuft, halten Bots an (`useGame`-Option `holdIf`, ausgewertet am aktuellen Zustand), Meldungen ab dem Kompasseintrag warten, und die nächste Frage erscheint nicht. Eine Sicherung gibt nach 7,2 s frei, falls kein Stillstand gemeldet wird.

**Animationen**
- Neue Straßen entstehen vom Start zum Ziel (wachsender Zeichenbereich der Bänder), Kleinteile erscheinen danach.
- Siedlungen wachsen gestaffelt Bauteil für Bauteil aus dem Boden.
- Ressourcenflug (`FlyLayer.tsx`): Einnahmen fliegen von der Stadt zur Ressourcenleiste, geraubte Ressourcen vom Profil der beraubten zur raubenden Delegation.
- Verkehr: zwei kleine Autos je gebauter Landstraße (ab Grafikstufe „mittel“), Fähren auf Fährlinien.
- „Bewegungen reduzieren“ schaltet Flüge, Wachstum und Verkehr ab.

**Klang**
- WebAudio erzeugt Effekte und Musik (`src/ui/settings.ts`). Es gibt keine Audiodateien.
- Effekte laufen über einen gemeinsamen Bus mit Kompressor und kurzem Hall (`ConvolverNode` mit erzeugtem Impuls); Bausteine sind Stimme (mehrere Oszillatoren), gefiltertes Rauschen, Glocke, Blech und Holzklick.
- Eigene Signale u. a. für eigenen und fremden Zugbeginn, Fragenankündigung, Uhr der Geschichtsfrage (Tick/Tack je Sekunde, schneller in den letzten 5 s, Signal bei Zeitablauf), richtig/falsch, Bau, Stadt, Einnahmen, Handel, Raub, Sabotage, Kompass (Anlauf und Klicks), Epochenbeginn und Spielende.
- Musik: generative Streicherfläche mit klavierähnlichem Arpeggio; jede Epoche hat eine eigene Akkordfolge. Es ist eine schlichte Synthese, keine aufgenommene Instrumentalmusik.

## Prüfansichten (nur Entwicklung)

- `?debug=routes` blendet über der 3D-Karte die geplanten Straßenverläufe als Bänder ein: Straße weiß, Brücke gelb, Tunnel rot, Fähre türkis, Korridorkanten grau, Stadtzonen magenta. Die Bänder ignorieren die Tiefe und sind daher auch hinter Bergen sichtbar.
- `window.__eurolityWorld` gibt es nur im Entwicklungsserver. Die Bildschirmfoto-Tests nutzen es für feste Kameraperspektiven (`look`, schaltet Grenzen und Rückkehr ab) und für einen vorgegebenen Spielstand (`show`).
- `?schnell` ist ein Testmodus: Computerzüge ohne Pause, Epochenkarte und Auswertung bestätigen sich nach 100 ms selbst, Banner entfallen. Kritische Meldungen warten auch dort auf „Verstanden“. Im normalen Spiel bestätigt sich nichts von selbst.

## Offline

`scripts/offline.mjs` schreibt nach dem Build einen Service Worker, der alle Dateien aus `dist/` vorhält (Cache-Präfix `eurolity-`).

## Online-Modus (`src/net/`)

**Gastgeber-Prinzip.** Der Browser des Gastgebers führt `useGame` wie offline aus: Bots, Fragezeit, Kompass und Zeitüberschreitungen laufen nur dort. Gäste führen keine Regeln aus. Sie zeigen den veröffentlichten Zustand und senden ihre Aktionen als Absichten.

**Datenbaum je Raum** (`rooms/CODE`, Code aus 6 Zeichen ohne 0/O/1/I):

| Knoten | Inhalt | schreibt |
|---|---|---|
| `meta` | Gastgeber, Status (`lobby`, `playing`, `ended`, `closed`), Plätze, Schwierigkeit, Platzzuordnung, Warten/Vertretung, Herzschlag des Gastgebers | Gastgeber |
| `members/{uid}` | Name, Farbe, Porträt, Wappen, bereit, online, Herzschlag | jeder sich selbst |
| `lobby` | vom Gastgeber berechnete Plätze (JSON) | Gastgeber |
| `intents/{uid}` | gesendete Aktionen (JSON); der Gastgeber verarbeitet und löscht sie | Gast |
| `pub/state`, `pub/log/{n}` | öffentlicher Zustand ohne Geheimnisse; Protokoll Eintrag für Eintrag | Gastgeber |
| `priv/start`, `priv/actions/{n}` | Konfiguration, Seed und alle Aktionen zum Fortsetzen | Gastgeber (nur er liest) |

Zustand, Protokoll und Aktionen werden in **einer** Schreiboperation veröffentlicht. `priv` und `pub` passen deshalb immer zusammen. Werte liegen als JSON-Text vor, weil die Datenbank `null` in Listen verliert.

**Prüfung der Absender** (`actionAllowed`): `ack`, `tick` und `showQuestion` darf nur der Gastgeber auslösen. Eine Antwort gilt nur für den eigenen Platz. Alle anderen Aktionen nur, wenn `actorOf` den Platz des Absenders ergibt. Danach prüft `validateAction` wie offline.

**Geheimnisse** (`maskState`): Seed und Zufallszustand werden 0. Die richtige Antwort wird −1, solange die Frage offen ist. Abgegebene Antworten erscheinen nur als „hat geantwortet“ (−2). Die eigene Antwort behält der Gast lokal (`composeState`).

**Anwesenheit**
- Jeder Teilnehmer zählt alle 3 s einen Herzschlag hoch. Beim Trennen setzt die Datenbank `online = false` (`onDisconnect`).
- Der Gastgeber hält die Partie für eine getrennte Delegation 60 s an und zeigt allen einen Hinweis.
- Danach vertritt der Computer diesen Platz (`takeover`), bis die Person zurück ist.
- Gäste erkennen am stehenden Herzschlag, dass der Gastgeber weg ist. Nach 5 Minuten gilt der Raum für sie als geschlossen.

**Bestätigungen:** Epoche und Auswertung gehen weiter, sobald alle anwesenden Menschen „Weiter“ gedrückt haben, spätestens nach 9 s. Offen gebliebene Handelsangebote an Menschen gelten nach 30 s als abgelehnt.

**Datenschichten**
- `supabase`: anonyme Anmeldung (Sitzung im `sessionStorage`, also Kennung je Tab). Der Code wird erst beim Öffnen des Online-Modus geladen.
  - `treeBackend.ts` bildet den Datenbaum auf Blätter ab (`meta/host`, `members/<id>/ready`, …). Schreibvorgänge eines Geräts laufen streng nacheinander, werden gebündelt und bei Netzfehlern wiederholt. Beobachtet wird ein lokaler Spiegel der beobachteten Teilbäume, der nach jeder (Wieder-)Verbindung neu geladen wird; ohne Echtzeit alle 2 s.
  - `supabase/eurolity.sql`: Tabelle `eurolity_nodes` ohne direkten Zugriff, `eurolity_write()`/`eurolity_read()` mit den Berechtigungen, Trigger mit `realtime.send()` auf den privaten Kanal `eurolity:CODE`. Geheime Pfade (`priv/…`, `intents/…`) gehen nur als Pfad hinaus und werden von Berechtigten nachgelesen.
- `lokal` (`?netz=lokal`): gemeinsamer Baum im `localStorage`, Benachrichtigung über `BroadcastChannel`, Kennung je Tab. Für Tests und zum Ausprobieren.

**Grenzen:** Es gibt keinen Gastgeberwechsel; verlässt der Gastgeber die Partie endgültig, endet sie. Die Datenbankfunktionen verhindern Fremdschreiben und -lesen, prüfen aber keine Spielregeln, denn das tut der Gastgeber. Ein manipulierter Gastgeber-Browser könnte also falsch spielen.
