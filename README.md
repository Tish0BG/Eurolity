# EUROLITY – Entdecke Europa. Baue Geschichte.

EUROLITY ist ein deutschsprachiges digitales Brettspiel für den Browser. Du spielst gegen 3 bis 5 Computer-Delegationen auf einer hexagonalen Europakarte:
- Baue Straßen zwischen Hauptstädten, gründe Siedlungen und baue sie zu Städten aus. Jede Hauptstadt hat eine Spezialisierung (Kapital, Industrie oder Wissen).
- Beantworte in jedem Zug eine Geschichtsfrage. Nur richtige Antworten bringen Diplomatie, die Währung für Handel und Bank.
- Sammle Europapunkte mit Siedlungen, Städten und Sehenswürdigkeiten.

Eine Partie hat 5 Runden, eine je Epoche. Es gibt kein Zeitlimit; nur jede Geschichtsfrage hat 30 Sekunden. Jede Straße gehört genau einer Delegation.

Das Spiel läuft vollständig im Browser. Es braucht keinen Server, kein Konto und keine kostenpflichtigen Dienste.

## Lokal starten

Gebaut mit Node.js 24 und npm.

```sh
npm ci
npm run dev
```

Die im Terminal angezeigte Adresse im Browser öffnen. **Spielen** führt zur Spielvorbereitung mit Name, Farbe, Avatar, Spielerzahl und Schwierigkeit. **Tutorial** erklärt die ersten Schritte. **Spielregeln** öffnet das Regelheft mit Schnellstart und 20 Kapiteln.

## Prüfen und bauen

| Befehl | Zweck |
|---|---|
| `npm test` | Regeltests (Vitest) |
| `npx tsc --noEmit` | Typprüfung |
| `npm run build` | Produktionsbuild nach `dist/`, einschließlich Offline-Cache |
| `npm run test:e2e` | Browser-Tests (Playwright); startet Entwicklungs- und Vorschauserver selbst |
| `npm run simulate -- --games 1200` | Bot-Simulation, siehe `scripts/simulate.ts` |
| `BILDER=1 npx playwright test screenshots` | Bildschirmfotos nach `docs/bilder-eurolity/` |
| `?debug=routes` an der Adresse (Entwicklungsserver) | Prüfansicht der Straßenverläufe, Brücken, Tunnel und Stadtzonen |
| `DAUER=6 npx playwright test -g "Gemessene"` | Echtzeitmessung einer Partie mit 6 Delegationen (etwa 15–25 Minuten) |

Die Browser-Tests verwenden standardmäßig das installierte Google Chrome. Mit `EUROLITY_BROWSER=chromium` nutzen sie das von Playwright geladene Chromium.

## Veröffentlichen (statisches Hosting, zum Beispiel Vercel)

`npm run build` erzeugt eine rein statische Seite in `dist/`. Sie kann auf jedem HTTPS-Webspace im Stammverzeichnis liegen.

Auf Vercel:
1. Projektordner importieren.
2. Buildbefehl `npm run build` und Ausgabeverzeichnis `dist` eintragen. Die Datei `vercel.json` setzt das bereits.

Nach dem ersten Besuch funktioniert das Spiel auch offline.

## Spielstände

- Die laufende Partie wird automatisch im Browser gespeichert (`localStorage`, Schlüssel `eurolity-autosave-2`).
- Über das Pausenmenü lässt sie sich als JSON-Datei exportieren und im Hauptmenü wieder laden.
- Beim Laden werden alle Aktionen erneut abgespielt und mit dem gespeicherten Zustand verglichen. Einnahmen, Antworten und Kompass zählen dadurch nie doppelt.
- Spielstände des Vorgängers EUROPA 4.0 werden erkannt und nur als Datei zum Herunterladen angeboten. Sie lassen sich nicht weiterspielen.

## Dokumentation

- [GAME_DESIGN.md](GAME_DESIGN.md): Regeln (Version 2), Zahlen und Zeit
- [ARCHITECTURE.md](ARCHITECTURE.md): Programmaufbau
- [MAP_SOURCES.md](MAP_SOURCES.md): Herkunft und Vereinfachungen der Karte
- [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md): Quellen zu Fragen und Sehenswürdigkeiten
- [ASSET_LICENSES.md](ASSET_LICENSES.md): Lizenzen von Schriften, Bibliotheken und Bildern
- [ROADMAP.md](ROADMAP.md): offene Punkte
- [docs/TESTBERICHT-EUROLITY.md](docs/TESTBERICHT-EUROLITY.md): Messwerte aus Tests und Simulation
- [docs/INHALTE-LIEFERN.md](docs/INHALTE-LIEFERN.md): Format für die endgültigen Epochen und Fragen
- [docs/SPIELTEST-PROTOKOLL.md](docs/SPIELTEST-PROTOKOLL.md): Vorlage für Spieltests mit Menschen

## Stand

Version 3.0.0-beta.1 (Regelversion 3).

**Regeln:** Europapunkte aus Siedlungen (Startsiedlung 0, weitere 1, Stadt 2) und Sehenswürdigkeiten; ein gemeinsamer Ausbau zur Stadt; jede Hauptstadt hat eine Spezialisierung; Diplomatie gibt es nur für richtige Antworten und sie dient als Handelsgebühr und in der Bank (4:1). Einzelheiten in [GAME_DESIGN.md](GAME_DESIGN.md).

**Inhalte:** Fünf endgültige Epochen von 1945 bis heute mit 40 Fragen (6, 6, 10, 10, 8) und Archivtexten aus der gelieferten Inhaltsvorgabe. Je Zug wird eine Frage der laufenden Epoche zufällig gezogen. Jede Epoche hat eine gezeichnete, animierte Illustration (SVG, `src/ui/epochArt.tsx`).

**Darstellung:** Die 3D-Karte ist eine stilisierte Miniaturlandschaft auf einem Spieltisch aus Sicht der eigenen Delegation: Aufsteller der anderen Delegationen, eigene Ressourcenkarten, Figurenvorrat und der Europakompass am Tischrand. Gelände, Texturen, Modelle, Avatare, Wappen und Klang werden zur Laufzeit erzeugt. Es gibt keine fotorealistischen Modelle und keine Bild- oder Audiodateien für die Welt.

**Ältere Stände:** EUROLITY 2.0 (Regelversion 2) im Git-Verlauf vor Commit „Regelversion 3“; EUROPA 4.0 im Git-Tag `v4.0.0-beta.1`.
