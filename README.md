# EUROLITY – Entdecke Europa. Baue Geschichte.

EUROLITY ist ein deutschsprachiges digitales Brettspiel für den Browser. Du spielst offline gegen 3 bis 5 Computer-Delegationen oder online mit Freunden (freie Plätze übernehmen Computer) auf einer hexagonalen Europakarte:
- Baue Straßen zwischen Hauptstädten, gründe Siedlungen und baue sie zu Städten aus. Jede Hauptstadt hat eine Spezialisierung (Kapital, Industrie oder Wissen).
- Beantworte in jedem Zug eine Geschichtsfrage. Nur richtige Antworten bringen Diplomatie, die Währung für Handel und Bank.
- Sammle Europapunkte mit Siedlungen, Städten und Sehenswürdigkeiten.

Eine Partie hat 5 Epochen mit je 2 Runden; in jeder Runde ist jede Delegation einmal am Zug. Es gibt kein Zeitlimit; nur jede Geschichtsfrage hat 30 Sekunden. Jede Straße gehört genau einer Delegation.

Das Spiel läuft vollständig im Browser. Offline-Partien brauchen keinen Server und kein Konto. Für Online-Partien nutzt es ein eigenes Supabase-Projekt im kostenlosen Tarif (siehe unten); die Spielerinnen und Spieler brauchen auch dort kein Konto.

## Lokal starten

Gebaut mit Node.js 24 und npm.

```sh
npm ci
npm run dev
```

Die im Terminal angezeigte Adresse im Browser öffnen. Das Hauptmenü hat fünf Einträge:
- **Spielen**: „Gegen Computer“ (offline, mit Name, Farbe, Porträt, Spielerzahl und Schwierigkeit) oder „Mit Freunden“ (online). Eine laufende Offline-Partie lässt sich hier fortsetzen.
- **Tutorial**: geführte erste Partie in zehn Schritten; Aufgaben gehen erst weiter, wenn sie erledigt sind.
- **Spielregeln**: das Regelheft als PDF (7 Seiten) direkt im Bildschirm, auf Telefonen als Seiten; Download möglich. Quelle der PDF ist `src/ui/RulesPrint.tsx` (`npm run regeln-pdf`).
- **Geschichte entdecken**: Archiv der Epochen und Sehenswürdigkeiten.
- **Einstellungen**: Ton, Grafik, Spiel, Spielstände (Datei laden, alte Stände exportieren) und „Über“ mit Mitwirkenden und Quellen.

## Online spielen

Ablauf: **Spielen → Mit Freunden → Spiel erstellen**. Der Gastgeber sieht einen sechsstelligen Raum-Code und einen QR-Code (Link `?join=CODE`). Mitspieler wählen **Spiel beitreten** und geben den Code ein oder scannen den QR-Code. Alle Gäste melden sich bereit, dann startet der Gastgeber. Plätze: 4 bis 6, freie Plätze spielen Computer.

Technik:
- **Gastgeber-Prinzip.** Nur der Browser des Gastgebers führt die Spielregeln aus (dieselbe Engine wie offline). Gäste senden ihre Aktionen; der Gastgeber prüft, ob der Absender sie ausführen darf.
- **Geheimes bleibt geheim.** Der veröffentlichte Zustand enthält weder die richtige Antwort noch fremde Antworten vor der Auflösung, noch den Zufallsstartwert.
- **Verbindungsabbruch.** Trennt sich ein Gast, wartet die Partie 60 Sekunden. Danach spielt der Computer für ihn, bis er über „Online-Partie fortsetzen“ zurückkommt.
- **Gastgeber getrennt.** Ist der Gastgeber weg, wartet die Partie. Er setzt sie im selben Tab fort (der Spielstand liegt im Raum). Nach 5 Minuten gilt der Raum für die Gäste als geschlossen. Einen Wechsel des Gastgebers gibt es nicht.
- **Kennung je Tab.** Die anonyme Kennung gilt je Browser-Tab und übersteht ein Neuladen, nicht aber das Schließen des Tabs.

Einrichtung (einmalig, durch die Betreiberin oder den Betreiber der Seite):
1. Auf [supabase.com](https://supabase.com/dashboard) ein Projekt anlegen (Free-Tarif). Region möglichst in Europa, zum Beispiel Frankfurt.
2. **Authentication → Sign In / Providers → „Allow anonymous sign-ins“** einschalten und speichern.
3. **SQL Editor → New query**: den Inhalt von [`supabase/eurolity.sql`](supabase/eurolity.sql) einfügen und **Run**. Das legt die Tabelle, die Schreib- und Lesefunktionen mit den Berechtigungen und die Echtzeit-Meldungen an. Das Skript darf erneut ausgeführt werden.
4. **Project URL** und den öffentlichen Schlüssel (**anon** bzw. **publishable**) aus „Connect“ oder Project Settings → API in `.env.local` eintragen (Vorlage: [`.env.example`](.env.example)). Nie den geheimen `service_role`-/`secret`-Schlüssel verwenden. Ohne diese Variablen nutzt der Build die öffentlichen Werte des EUROLITY-Projekts aus [`src/net/onlineConfig.ts`](src/net/onlineConfig.ts); für ein eigenes Supabase-Projekt dort oder per Umgebungsvariablen ändern.
5. Neu bauen (`npm run build`). Ohne diese Werte zeigt „Mit Freunden“ einen Hinweis, alles andere funktioniert.

So arbeitet die Datenbank: Jeder Raum ist ein Baum von Werten, ein Blatt je Tabellenzeile. Geschrieben wird nur über `eurolity_write()`, gelesen nur über `eurolity_read()`; beide prüfen, wer was darf (Gäste nur den eigenen Eintrag und die eigenen Aktionen, der Gastgeber den Raum; Aktionen der Gäste und der Spielstand des Gastgebers sind für andere unsichtbar). Änderungen meldet ein Trigger über einen privaten Realtime-Kanal je Raum; geheime Werte gehen dabei nur als Pfad hinaus. Fällt die Echtzeitverbindung aus, lädt das Spiel alle 2 Sekunden nach.

Zum Ausprobieren ohne Server: `?netz=lokal` an die Adresse hängen. Dann teilen sich alle Tabs desselben Browsers die Räume (so laufen auch die automatischen Tests).

Grenzen: Alte Räume werden nicht von selbst gelöscht. `select public.eurolity_cleanup();` im SQL Editor entfernt Räume ohne Änderung seit 2 Tagen; im Skript steht auch, wie man das mit pg_cron täglich laufen lässt. Wer den Raum-Code kennt, kann beitreten (der Gastgeber kann Personen entfernen). Getestet wurden die Datenbankfunktionen und die Logik der Datenschicht mit einer echten Postgres-Datenbank im Testprozess (PGlite), dazu der ganze Ablauf mit der lokalen Datenschicht im Browser. Gegen das echte Supabase-Projekt lief der Browser-Test mit zwei Tabs auf einem Rechner (`NETZ=echt npx playwright test online`); mit zwei Geräten wurde noch nicht gespielt.

## Prüfen und bauen

| Befehl | Zweck |
|---|---|
| `npm test` | Regeltests (Vitest) |
| `npx tsc --noEmit` | Typprüfung |
| `npm run build` | Produktionsbuild nach `dist/`, einschließlich Offline-Cache |
| `npm run test:e2e` | Browser-Tests (Playwright); startet Entwicklungs- und Vorschauserver selbst |
| `npm run simulate -- --games 1200` | Bot-Simulation, siehe `scripts/simulate.ts` |
| `BILDER=1 npx playwright test screenshots` | Bildschirmfotos nach `docs/bilder-eurolity/` |
| `npx playwright test online` | Online-Modus mit zwei Tabs (lokale Datenschicht) |
| `NETZ=echt npx playwright test online` | derselbe Test gegen das Supabase-Projekt aus `.env.local` (legt zwei anonyme Nutzer an) |
| `?debug=routes` an der Adresse (Entwicklungsserver) | Prüfansicht der Straßenverläufe, Brücken, Tunnel und Stadtzonen |
| `DAUER=6 npx playwright test -g "Gemessene"` | Echtzeitmessung einer Partie mit 6 Delegationen (etwa 15–25 Minuten) |

Die Browser-Tests verwenden standardmäßig das installierte Google Chrome. Mit `EUROLITY_BROWSER=chromium` nutzen sie das von Playwright geladene Chromium.

## Veröffentlichen (statisches Hosting, zum Beispiel Vercel)

`npm run build` erzeugt eine rein statische Seite in `dist/`. Sie kann auf jedem HTTPS-Webspace im Stammverzeichnis liegen.

Auf Vercel:
1. Projektordner importieren.
2. Buildbefehl `npm run build` und Ausgabeverzeichnis `dist` eintragen. Die Datei `vercel.json` setzt das bereits.
3. Der Online-Modus funktioniert ohne weitere Einstellungen mit den Werten aus `src/net/onlineConfig.ts`. Für ein anderes Supabase-Projekt die zwei Variablen `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` unter „Environment Variables“ eintragen; sie haben Vorrang.

Nach dem ersten Besuch funktioniert das Spiel auch offline.

## Spielstände

- Die laufende Partie wird automatisch im Browser gespeichert (`localStorage`, Schlüssel `eurolity-autosave-2`).
- Über das Pausenmenü lässt sie sich als JSON-Datei exportieren und unter Einstellungen → Spielstände wieder laden.
- Beim Laden werden alle Aktionen erneut abgespielt und mit dem gespeicherten Zustand verglichen. Einnahmen, Antworten und Kompass zählen dadurch nie doppelt.
- Spielstände des Vorgängers EUROPA 4.0 werden erkannt und nur als Datei zum Herunterladen angeboten. Sie lassen sich nicht weiterspielen.

## Dokumentation

- [GAME_DESIGN.md](GAME_DESIGN.md): Regeln (Regelversion 4), Zahlen und Zeit
- [CHANGELOG.md](CHANGELOG.md): Änderungen je Version
- [ARCHITECTURE.md](ARCHITECTURE.md): Programmaufbau
- [MAP_SOURCES.md](MAP_SOURCES.md): Herkunft und Vereinfachungen der Karte
- [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md): Quellen zu Fragen und Sehenswürdigkeiten
- [ASSET_LICENSES.md](ASSET_LICENSES.md): Lizenzen von Schriften, Bibliotheken und Bildern
- [ROADMAP.md](ROADMAP.md): offene Punkte
- [docs/TESTBERICHT-EUROLITY.md](docs/TESTBERICHT-EUROLITY.md): Messwerte aus Tests und Simulation
- [docs/INHALTE-LIEFERN.md](docs/INHALTE-LIEFERN.md): Format für die endgültigen Epochen und Fragen
- [docs/SPIELTEST-PROTOKOLL.md](docs/SPIELTEST-PROTOKOLL.md): Vorlage für Spieltests mit Menschen

## Stand

**EUROLITY 1.0.1 – offizielle Version** (Regelversion 4). 1.0.1 zeigt am Tisch über dem Kompass, wer dreht, und bringt eine überarbeitete Übersicht der Sehenswürdigkeiten.

- **Balance:** In der zweiten Runde einer Epoche zahlt jede Siedlung nur ihre Spezialisierung; Raub und Sabotage treffen nur Delegationen mit mindestens so vielen Europapunkten (Aufholregel). In der Simulation endet der Sieger mit rund 26 EP, 4 EP vor dem Zweiten (vorher 65 und 16).
- **Zugregeln in der Oberfläche:** Handeln und Investieren nur im eigenen Zug, auch in der Engine geprüft.
- **Meldungen und Klang:** große Meldungen in der Bildmitte („Du bist am Zug“, „X ist am Zug“, „Geschichtsfrage“, „Zweite Runde“ …) mit eigenem Klang; tickende Uhr bei der Geschichtsfrage; neuer Klangbus mit Hall.
- **Kompass fremder Delegationen:** keine Tafel mehr im Raum, die in die Karte ragte; stattdessen eine Beschriftung direkt über dem Kompass, die mit der Kamera mitwandert („X dreht“, dann das Ergebnis).
- **Gestaltung:** Schriften Fraunces und Inter, keine Schrift unter 11 px, überarbeitete Kopfleiste, Spielerkarten, Dock, Fenster und Meldungen; Sehenswürdigkeiten im Archiv nach Ländern und Hauptstädten mit Suche und Filter.

Die Stände 1.0 bis 3.2 vor dieser Version waren **Entwicklungsstände** (Vorabversionen); ihre Spielstände lassen sich exportieren, aber nicht fortsetzen. Einzelheiten in [CHANGELOG.md](CHANGELOG.md).

**Regeln:** Europapunkte aus Siedlungen (Startsiedlung 0, weitere 1, Stadt 2) und Sehenswürdigkeiten; ein gemeinsamer Ausbau zur Stadt; jede Hauptstadt hat eine Spezialisierung; Diplomatie gibt es nur für richtige Antworten und sie dient als Handelsgebühr und in der Bank (4:1). Einzelheiten in [GAME_DESIGN.md](GAME_DESIGN.md).

**Inhalte:** Fünf endgültige Epochen von 1945 bis heute mit 60 Fragen (12 je Epoche) und Archivtexten. 40 Fragen stammen aus der gelieferten Inhaltsvorgabe; 20 wurden im Dezember 2026 mit Quellenangabe ergänzt und müssen noch von einem Menschen geprüft werden (siehe [docs/INHALTE-LIEFERN.md](docs/INHALTE-LIEFERN.md)). Je Zug wird eine Frage der laufenden Epoche zufällig gezogen. Jede Epoche hat eine gezeichnete, animierte Illustration (SVG, `src/ui/epochArt.tsx`).

**Darstellung:** Die 3D-Karte ist eine stilisierte Miniaturlandschaft auf einem Spieltisch aus Sicht der eigenen Delegation: Aufsteller der anderen Delegationen, eigene Ressourcenkarten, Figurenvorrat und der Europakompass am Tischrand. Gelände, Texturen, Modelle, Avatare, Wappen und Klang werden zur Laufzeit erzeugt. Es gibt keine fotorealistischen Modelle und keine Bild- oder Audiodateien für die Welt.

**Ältere Stände:** Entwicklungsstand 3.2 im Commit „EUROLITY 3.2“, Entwicklungsstand 2.0 (Regelversion 2) im Git-Verlauf vor Commit „Regelversion 3“; der Vorgänger EUROPA 4.0 im Git-Tag `v4.0.0-beta.1`.
