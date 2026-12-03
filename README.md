# EUROPA 4.0 – Gemeinsam Geschichte schreiben

Ein deutschsprachiges digitales Brettspiel für den Browser. Zwischen Wiederaufbau und Brexit entwickelt deine Delegation ein Netz aus europäischen Städten. Jede Runde stellt dich vor die Wahl, einen Standort auszubauen, zu handeln oder zusammen mit den anderen Delegationen ein Projekt zu finanzieren.

## Lokal starten

Das Projekt wurde mit Node.js 24 und npm gebaut. Im Projektordner ausführen:

```sh
npm ci
npm run dev
```

Die im Terminal ausgegebene lokale Adresse im Browser öffnen. **Spielen lernen** führt durch die ersten Spielzüge. **Spielen** öffnet die Spielauswahl mit Modus, Spielerzahl, Schwierigkeit und Spezialisierung; **Partie starten** beginnt die Partie. Module wie öffentliche Aufträge oder besondere Bauwerke stehen unter „Erweiterte Einstellungen“. Unter **Präsentationsmodus** startet eine vorbereitete Partie vor dem Mauerfall 1989. Ein Klick oder Tastendruck aktiviert das Audiosystem.

## Deinen ersten Zug spielen

Wähle **Spielen → Partie starten**. Die Ereigniskarte eröffnet die Runde. Verbuch die Einnahmen, drehe den Europakompass und prüfe deinen Vorrat. Die Leiste unter dem Brett sagt dir immer, wer am Zug ist und was als Nächstes zu tun ist. Klicke auf eine eigene Baufigur oder auf **Verbinden**. Die Vorschau zeigt Kosten, fehlende Güter und den Ertrag. Ist eine Aktion nicht möglich, nennt die Leiste den Grund. Handel ist einmal im Zug zusätzlich möglich: links steht, was du gibst, rechts, was du bekommst. Mit **Zug beenden** gibst du den Tisch weiter.

Die Lupe am Brett bringt dich direkt zu jeder Stadt, zum Kompass oder zu deinen Figuren. Ziehen dreht den Tisch, das Mausrad zoomt. Unter **Brettansicht** stehen eine senkrechte Übersicht und eine zweidimensionale Karte bereit. **R** öffnet das illustrierte Regelheft mit 22 Kapiteln, Schnellstart und Suche; es zeigt nur die Kapitel, die zum laufenden Modus passen. Die Hinweise im Kompass, beim Handel und bei Ressourcen öffnen die passende Seite.

## Neu in 4.0

- Regelversion 4 mit zentraler Balance-Datei (`src/engine/balance.ts`). Partien der Versionen 1 bis 3 laufen unverändert weiter.
- Öffentliche Aufträge, fünf besondere Bauwerke an realen Orten, sieben Spezialisierungen und historische Entscheidungen zu 1957, 1989, 2002 und 2010.
- Im Strategiemodus zuschaltbar: dynamischer Markt, regionale Entwicklung und Aufholhilfe.
- Neue Wirtschaft und Bots: Handelsantworten nach echtem Nutzen, Beschaffung nur als Notlösung, Spannung ohne gemeinsame Projekte. Die Messwerte stehen im [Prüfbericht 4.0](docs/TESTBERICHT-4.md).
- Kompass mit Feldern proportional zur tatsächlichen Wahrscheinlichkeit, Bildzeichen und einer Drehung von etwa 2,4 Sekunden. Kompass und Chronik liegen neben deinem Tableau statt auf dem Atlantik.
- Einheitliche Zuganzeige, sichtbare Fehlermeldungen, neues Handelsfenster mit Gegenvorschlag, Endwertung mit Begründung, Grafikstufen.

## Spielumfang

- Klassisches EUROPA mit acht Runden, zwei Aktionen und automatischen persönlichen Zielen. Die Lernpartie begleitet den Einstieg über zwei Runden.
- Strategiemodus mit zwölf Runden, neun Technologien, 16 fiktiven Ereignissen, Stadtfähigkeiten und gemeinsamen Abstimmungen. Beide Modi unterstützen eine menschliche und drei bis fünf computergesteuerte Delegationen.
- Quadrat, Fünfeck oder Sechseck mit eigenem Tableau je Delegation. Zwanzig Städte besitzen individuell modellierte Wahrzeichen. Sechs gemeinsame Projekte verändern mit jedem Bauabschnitt die Landschaft.
- Fünf Bot-Persönlichkeiten und drei Schwierigkeitsgrade. Mensch und Bots verwenden dieselbe Regelprüfung.
- 44 Städte, 80 Routen, vier Ressourcen, vier Gebäudetypen, sechs Gemeinschaftsprojekte und 17 verfügbare persönliche Ziele.
- 35 Archiveinträge und 38 freiwillige Wissensfragen mit Quellen. Die zwölf Ereigniskarten besitzen jeweils eine eigene Illustration.
- Lokale automatische Speicherung, drei manuelle Speicherplätze und JSON-Übertragung zwischen Browsern.
- Zoom, Verschieben, Mehrfingerbedienung, Mitgliedschaftsebene, Netzfilter, Vollbild, reduzierte Animationen, Musik und Effekte. F schaltet Vollbild, R öffnet das Regelbuch.
- Das Hauptmenü kennzeichnet Online-Multiplayer als in Entwicklung.

## Produktionsfassung und Veröffentlichung

```sh
npm ci
npm run build
npm run preview
```

Der vollständige Inhalt von `dist/` kann im Stammverzeichnis einer statischen HTTPS-Website bereitgestellt werden. Auf Vercel das Projektverzeichnis wählen, den Buildbefehl `npm run build` und das Ausgabeverzeichnis `dist` verwenden. Die Spielansichten werden unter derselben Einstiegsadresse verwaltet. Es werden keine API-Schlüssel, Datenbanken oder Konten benötigt.

Der Produktionsbuild speichert seine Dateien nach dem ersten vollständigen Laden über einen Service Worker. Danach sind neue Partien, Archiv und erneutes Laden offline möglich. Externe Quellenlinks benötigen Internetzugang. Lokal funktioniert der Service Worker über localhost. Das Öffnen der HTML-Datei per Doppelklick unterstützt die Modul- und Offline-Funktionen des Browsers nicht.

Ältere Partien laufen unter ihrer ursprünglichen Regelversion weiter. Ein aktualisierter Offline-Cache wird nach dem Schließen alter Spieltabs aktiviert.

## Prüfen

```sh
npm test
npm run simulate -- --games 1200 --seed 40001 --rules 4 --out docs/SIMULATION-4.json
npm run simulate -- --games 600 --seed 30001 --rules 3 --out docs/SIMULATION-3.json
npm run simulate -- --rules 4 --modules orders=0 --out /tmp/ohne-auftraege.json
npm run simulate -- --rules 4 --variant noTension --out /tmp/ohne-spannung.json
npm run build
npm run test:e2e
```

Playwright verwendet einen lokal installierten Chrome-Browser. Alternativ `npx playwright install chromium` ausführen und die Browserprüfung mit `EUROPA_BROWSER=chromium npm run test:e2e` starten. Die Tests starten Entwicklung und Produktionsvorschau auf den lokalen Ports 5187 und 5188. Der Offline-Test setzt einen vorherigen Produktionsbuild voraus. Läuft bereits ein Entwicklungsserver auf einem anderen Port, prüft `PORT=5199 npx playwright test -c playwright.local.config.ts` gegen diesen Server. Simulationsvarianten: `centerPoints1`, `bureaucracyMarket`, `procureFree`, `noDiscountCap`, `projectStabilityFree`, `fundSoft`, `noTension`.

## Weiterführende Dateien

- [Spielregeln und Designentscheidungen](GAME_DESIGN.md)
- [Architektur und Speicherformat](ARCHITECTURE.md)
- [Prüfbericht 4.0](docs/TESTBERICHT-4.md) und [Messdaten 4.0](docs/SIMULATION-4.json)
- [Prüfbericht 3.0](docs/TESTBERICHT.md)
- [Messdaten aus 320 Partien der zweiten Ausgabe](docs/SIMULATION.json)
- [Historische Quellen](HISTORICAL_SOURCES.md) und [Kartengrundlage](MAP_SOURCES.md)
- [Grafik-, Audio- und Schriftlizenzen](ASSET_LICENSES.md)
- [Weiterentwicklung](ROADMAP.md)

Die Bildserie und die Vergleiche mit der vorigen Wirtschaft stehen im [Prüfbericht](docs/TESTBERICHT.md). [Quellen des Kartendrucks und der neuen Stadttexte](MAP_SOURCES-3.md)
