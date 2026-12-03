# Architektur

EUROLITY ist eine statische Single-Page-App mit React 19, TypeScript und Vite. Die 3D-Karte nutzt Three.js. Es gibt keinen Server: Spielstände liegen im Browser oder in exportierten JSON-Dateien.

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
| `src/data/` | Hexkarte (erzeugt), Sehenswürdigkeiten mit Quellen, Ausgangstexte für die Testinhalte |
| `src/rendering/` | Three.js: Hexwelt (`hexWorld.ts`), prozedurale Modelle (`models.ts`, `miniatures.ts`) |
| `src/game/` | Spielansicht: Zustand und Automatik (`useGame.ts`), Karte 3D/2D, Dialoge, Panels, Tutorial, Ereignistexte |
| `src/ui/` | Menü, Spielvorbereitung, Einstellungen, Regelheft, Geschichtsarchiv, Marke, Speichern, Klang |
| `scripts/` | Kartengenerator (Python), Umwandlung der Testinhalte, Simulation, Offline-Cache |
| `tests/` | Regeltests (Vitest) |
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
- Selbstschließend: eigener Zugbeginn (groß), fremder Zugbeginn (kompakt), Sehenswürdigkeit, Metropole, eigener Raub, Kompassbonus.
- Solange eine Meldung läuft, hält `useGame` über `hold` Computerzüge und das Aufdecken der Frage zurück. Die Regeln und Zeitstempel bleiben unverändert.
- Eingehende Handelsangebote haben ihr eigenes Fenster und warten ebenfalls auf eine Antwort.

## Darstellung

**3D-Karte (`src/rendering/`)**
- `hexWorld.ts` setzt die Szene zusammen und hält die Schnittstelle `createWorld`/`World`.
- `terrain.ts`: ein zusammenhängendes Geländenetz (Raster 0,16–0,34 je nach Grafikstufe) mit Höhen aus `geo.metersAt` (Annäherung aus Natural-Earth-Rastern) und Kamm-Rauschen. Der Shader mischt Biomfarben, Ackerparzellen, Fels an steilen Hängen, Schnee nach Höhe und Breite, gravierte Hexfugen und die Territorien. Dazu eine eigene Wasserfläche mit Tiefenfarbe, Schaum und Wellen-Normal-Map.
- `vegetation.ts`: je 3 Nadel- und Laubbaumformen als Instanzen; Straßenkorridore, Flüsse und Stadtzonen bleiben frei.
- `roads.ts`: geplante Routen aus den Kartendaten als Feldweg, Fährlinie, Brücke oder Tunnelportal; gebaute Straßen mit Asphalt, Randstreifen in Spielerfarbe, Leitplanken, Meilensteinen und Fahne.
- `settlements.ts`: Siedlungen in 5 stilistischen Regionalfamilien mit 3 Ausbaustufen.
- `territory.ts`: berechnet die sichtbaren Gebiete (Siedlungsfeld 3, Nachbarfelder 2, Straßenfelder 1; gleich starke fremde Ansprüche sind „umstritten“). Die 3D-Karte liest sie als kleine Datentextur je Axialkoordinate, die 2D-Karte zeichnet dieselben Felder als SVG. Einstellung „Besitz anzeigen“: Gebiete, Eigene hervorheben, Nur Grenzen.
- `board.ts`: Holzrahmen mit Messing, Tisch, Licht mit drei Lichtstimmungen.
- Bei einer Zustandsänderung werden nur die betroffenen Teile über Signaturen neu aufgebaut (Straßen, Städte, Territorien, Hervorhebungen).
- Die Beschriftung ist eine HTML-Ebene über der Karte. Ist das Fenster verborgen, wird nicht gezeichnet.
- Steht WebGL nicht zur Verfügung oder geht der Kontext verloren, bietet die Ansicht mit einem Klick die 2D-Karte an.
- Alles ist prozedural und stilisiert, nicht fotorealistisch. Es gibt keine Modell- oder Bilddateien.

**2D-Karte**
- Eine SVG-Karte aus denselben Daten (Felder, Routen, Territorien). Sie ist als Grafikstufe „2D“ wählbar und dient als Ersatz.

**Modelle**
- Siedlungen (Stufe 1–3, beschädigt), Industrieanlage, Institut und alle 65 Sehenswürdigkeiten werden prozedural aus einfachen Grundkörpern gebaut. Es gibt keine Modelldateien.

**Europakompass (`src/game/Compass3D.tsx`)**
- Eigenes kleines 3D-Objekt: Holzsockel, Zifferblatt als Leinwandtextur mit Feldern in der Größe ihrer Gewichte, Messingrand und erhabene Messingstege, Zeiger mit Trägheit (3 s) und Ratschenklick an jedem Steg. Ohne WebGL erscheint die gezeichnete Scheibe aus `Compass.tsx`.

**Animationen**
- Neue Straßen entstehen vom Start zum Ziel (wachsender Zeichenbereich der Bänder), Kleinteile erscheinen danach.
- Siedlungen wachsen gestaffelt Bauteil für Bauteil aus dem Boden.
- Ressourcenflug (`FlyLayer.tsx`): Einnahmen fliegen von der Stadt zur Ressourcenleiste, geraubte Ressourcen vom Profil der beraubten zur raubenden Delegation.
- Verkehr: zwei kleine Autos je gebauter Landstraße (ab Grafikstufe „mittel“), Fähren auf Fährlinien.
- „Bewegungen reduzieren“ schaltet Flüge, Wachstum und Verkehr ab.

**Klang**
- WebAudio-Oszillatoren erzeugen Effekte und Musik. Es gibt keine Audiodateien.
- Eigene Signale u. a. für Zugbeginn, Bau, Einnahmen, Raub, Sabotage, Epochenbeginn und Kompassklicks.
- Musik: generative Streicherfläche mit klavierähnlichem Arpeggio; jede Epoche hat eine eigene Akkordfolge. Es ist eine schlichte Synthese, keine aufgenommene Instrumentalmusik.

## Prüfansichten (nur Entwicklung)

- `?debug=routes` blendet über der 3D-Karte die geplanten Straßenverläufe als Bänder ein: Straße weiß, Brücke gelb, Tunnel rot, Fähre türkis, Korridorkanten grau, Stadtzonen magenta. Die Bänder ignorieren die Tiefe und sind daher auch hinter Bergen sichtbar.
- `window.__eurolityWorld` gibt es nur im Entwicklungsserver. Die Bildschirmfoto-Tests nutzen es für feste Kameraperspektiven (`look`) und für einen vorgegebenen Spielstand (`show`).
- `?schnell` ist ein Testmodus: Computerzüge ohne Pause, Epochenkarte und Auswertung bestätigen sich nach 100 ms selbst, Banner entfallen. Kritische Meldungen warten auch dort auf „Verstanden“. Im normalen Spiel bestätigt sich nichts von selbst.

## Offline

`scripts/offline.mjs` schreibt nach dem Build einen Service Worker, der alle Dateien aus `dist/` vorhält (Cache-Präfix `eurolity-`).

## Späterer Mehrspielermodus

Die Regeln sind bereits als reine Funktionen über serialisierbare Aktionen gebaut. Ein Server müsste:
- Aktionen mit `validateAction` prüfen,
- sie in fester Reihenfolge verteilen,
- Zeitüberschreitungen selbst auslösen.

Online-Mehrspieler ist nicht umgesetzt.
