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

## Darstellung

**3D-Karte (`hexWorld.ts`)**
- Die Felder werden je Geländeart als `InstancedMesh` gezeichnet. Berge, Schnee, Hügel und Bäume sind ebenfalls Instanzen.
- Flüsse und Straßen sind Bänder entlang von Catmull-Rom-Kurven.
- Die Beschriftung ist eine HTML-Ebene über der Karte.
- Bei einer Zustandsänderung werden nur die betroffenen Gruppen neu aufgebaut, etwa Straßen, Städte oder Hervorhebungen.
- Ist das Browserfenster verborgen, wird nicht gezeichnet.
- Steht WebGL nicht zur Verfügung oder geht der Kontext verloren, bietet die Ansicht mit einem Klick die 2D-Karte an.

**2D-Karte**
- Eine SVG-Karte aus denselben Daten. Sie ist als Grafikstufe „2D“ wählbar und dient als Ersatz.

**Modelle**
- Siedlungen (Stufe 1–3, beschädigt), Industrieanlage, Institut und alle 65 Sehenswürdigkeiten werden prozedural aus einfachen Grundkörpern gebaut. Es gibt keine Modelldateien.

**Klang**
- WebAudio-Oszillatoren erzeugen Effekte und Musik. Es gibt keine Audiodateien.

## Offline

`scripts/offline.mjs` schreibt nach dem Build einen Service Worker, der alle Dateien aus `dist/` vorhält (Cache-Präfix `eurolity-`).

## Späterer Mehrspielermodus

Die Regeln sind bereits als reine Funktionen über serialisierbare Aktionen gebaut. Ein Server müsste:
- Aktionen mit `validateAction` prüfen,
- sie in fester Reihenfolge verteilen,
- Zeitüberschreitungen selbst auslösen.

Online-Mehrspieler ist nicht umgesetzt.
