# Testbericht EUROLITY 1.0.1

Stand: 9. Dezember 2026, **EUROLITY 1.0.1** (Abschnitt „Durchsicht 1.0.1“), davor 1.0.0 – offizielle Version (Regelversion 4; Abschnitt „Durchsicht 1.0“). Davor die Entwicklungsstände 3.2.0 (zwei Runden je Epoche, gleich große Kompassfelder, geführtes Tutorial, Regeln als PDF) und 3.1.0 (neue Oberfläche, Online-Modus, Spieltisch, Smartphone und Tablet).

Alle Zahlen stammen aus automatischen Tests, Bot-Simulationen und Browser-Läufen dieses Standes. **Mit Menschen wurde nicht getestet.** Eine Vorlage für solche Tests liegt in [SPIELTEST-PROTOKOLL.md](SPIELTEST-PROTOKOLL.md).

## Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | ohne Fehler |
| `npm test` (Vitest, `tests/eurolity.test.ts`, `tests/online.test.ts`, `tests/supabase.test.ts`) | 72 Tests bestanden (Stand 1.0; 56 Regeltests, 7 Online-Tests, 9 Tests der Supabase-Datenschicht) |
| `npm run build` | erfolgreich; 45 Dateien im Offline-Cache; Hinweis von Vite auf Teile über 500 kB (Anwendung, Three.js) |
| Playwright `e2e/eurolity.spec.ts` + `e2e/online.spec.ts` | Stand 1.0: 14 Tests bestanden, 1 übersprungen (5,1 min). Stand 3.2: siehe „Durchsicht 3.2“ (12 Tests; 10 im Gesamtlauf bestanden, 2 nach Korrektur der Tests einzeln bestanden). Stand 3.1: 11 Tests bestanden (3,4 min, Lauf vom 7. Dezember nach allen Änderungen, auch nach der Überarbeitung der Spielansicht), 1 übersprungen: die Echtzeitmessung „Gemessene Spieldauer“ läuft nur auf Anforderung |
| Playwright `e2e/screenshots.spec.ts` (`BILDER=1`) | Gesamtlauf vom 7. Dezember: 9 von 10 Tests bestanden (7,3 min); der zehnte („Regelheft, Archiv, 2D-Karte und Spielende“) nach einer Korrektur am Test einzeln bestanden (46 s). 84 Bilder in [bilder-eurolity](bilder-eurolity/) |
| `npm run regeln-pdf` | `public/eurolity-spielregeln.pdf`, 7 Seiten A4, 2,1 MB (Stand 1.0); Seiten in der Druckansicht `?druck=regeln` ohne Überlauf geprüft |

**Regeltests (Vitest)**
- **Einkommen:** Jede Siedlung bringt je 1 Kapital, Industrie und Wissen plus ihre Spezialisierung. Der Ausbau zur Stadt gibt +1 auf die Spezialisierung. Siedlungen bringen nie Diplomatie. Alle 31 Hauptstädte haben eine Spezialisierung mit Bonus 1 oder 2.
- **Europapunkte:** Die Startstadt zählt 0 Punkte, nach dem Ausbau 1. Eine neue Siedlung zählt 1 Punkt, als Stadt 2. Bei einem Verlust gehen die Punkte weg.
- **Diplomatie:**
  - kommt nur aus richtigen Antworten, genau 1 je Frage
  - Handelsgebühr: Wer anbietet, zahlt 1 Diplomatie je erhaltener Ressource
  - Diplomatie ist keine Handelsware
- **Bank:** Diplomatie tauscht immer 4:1. Andere Ressourcen tauschen 3:1, aber erst ab 5 Siedlungen. Diplomatie kann man nicht kaufen.
- **Inhalte:**
  - fünf Epochen mit 6, 6, 10, 10 und 8 Fragen
  - jede Frage hat vier verschiedene Antworten
  - die Antworten werden pro Partie gemischt
  - die Fragen stammen aus der laufenden Epoche und wiederholen sich nicht
- **Straßennetz und Siedlungsregeln:** Jede Hauptstadt und jede Straße hat höchstens einen Besitzer. Fremde Straßen und fremd besetzte Hauptstädte sind gesperrt.
- **Sehenswürdigkeiten:** Freischaltung und Punkte.
- **Kompass:**
  - Gewichte
  - Raub: höchstens 3 Ressourcen
  - Sabotage: Reparatur oder Verlust
  - die letzte Siedlung ist geschützt
  - Aussetzen
- **Ablauf:** fünf Runden; Fragezeit fest 30 s ab dem Aufdecken; kein Gesamtzeitlimit; Gleichstand.
- **Spielstände:** Speichern und Laden wiederholt keine Einnahmen, Antworten oder Drehungen. Spielstände der Regelversionen 1 und 2 werden erkannt und nur exportiert.
- **Territorien und Präsentationswarteschlange:** Raub, Sabotage, Verlust und Aussetzen gegen mich verlangen „Verstanden“. Der Zugbeginn ist ein Banner.

**Browser-Tests (Playwright, Google Chrome)**
- Hauptmenü
- Regelheft mit Schnellstart und Kapiteln
- Alte Spielstände werden erkannt und nur exportiert
- Vollständige Partie mit 4 Delegationen auf der 3D-Karte (mit Spieltisch und Kompass am Tisch)
- Vollständige Partie mit 6 Delegationen auf der 2D-Karte
- Speichern und Fortsetzen ohne doppelte Effekte
- Nichts läuft von selbst weiter: Epochenkarte, Fragezeit ab dem Aufdecken, Kompass, „Zug beenden“
- **Neu – Zugbeginn:**
  - Erst erscheint das Banner „Du bist am Zug“, danach die Frage. Der Test prüft, dass beide nie gleichzeitig sichtbar sind.
  - Das Kompassergebnis erscheint erst, wenn die Scheibe stillsteht. Während der Drehung steht der Feldname weder im Ergebnis noch im `aria-label`.
- Tutorial
- Territorien und „Besitz anzeigen“

Die Tests mit vollständigen Partien bedienen die Oberfläche wie ein Mensch: Startstadt, Fragen, Kompass, Effekte, Zug beenden.

## Online-Modus (neu in 3.1)

**Was geprüft ist**
- **Vitest, `tests/online.test.ts`:**
  - Raum-Code (nur eindeutige Zeichen, Normalisierung der Eingabe)
  - Platzvergabe im Warteraum, eindeutige Farben, Start erst bei bereiten und verbundenen Gästen
  - Berechtigung: Nur der Platz am Zug darf handeln; Systemaktionen (`ack`, `tick`, `showQuestion`) nie von Gästen
  - Verdeckung: richtige Antwort, Seed und fremde Antworten sind im veröffentlichten Zustand nicht enthalten
  - Durchlauf Gastgeber ↔ Gast über die lokale Datenschicht: Beitritt mit Fehlermeldungen, Bereitschaft, Start, Aktion des Gastes, Abweisen einer fremden Aktion, Fortsetzen des Gastgebers aus den gespeicherten Aktionen mit identischem Zustand
- **Vitest, `tests/supabase.test.ts`** (echte Postgres-Datenbank als WebAssembly im Testprozess, PGlite 0.6; `supabase/eurolity.sql` unverändert eingespielt):
  - Berechtigungen beim Schreiben: Raum anlegen nur als eigener Gastgeber; Gäste nur eigener Eintrag und eigene Aktionen; kein Schreiben in `meta`, `pub`, `priv`, `lobby`; abgelehnte Schreibvorgänge ändern nichts (auch nicht teilweise); direkter Zugriff auf die Tabelle verweigert; ungültige Codes und Pfade abgewiesen; Aufräumfunktion nicht für Spieler
  - Berechtigungen beim Lesen: Spielstand des Gastgebers nur für ihn, Aktionen eines Gastes nur für ihn und den Gastgeber
  - Meldungen des Triggers: geheime Werte nur als Pfad, Löschungen als `null`
  - Durchlauf Gastgeber ↔ Gast mit `createTreeBackend` und der echten Spiellogik: Beitritt, Fehlermeldung bei falschem Code, Bereitschaft, Start, Wahl der Startstadt durch den Gast (Aktion nur als Pfad gemeldet, vom Gastgeber nachgelesen und gelöscht), Fortsetzen des Gastgebers mit identischem Zustand, Gast kann den Spielstand nicht laden, Entfernen eines Gastes
  - Nachgebildet, nicht getestet: `auth.uid()` (liest wie bei Supabase `request.jwt.claims`) und `realtime.send()` (der Test verteilt die Meldungen selbst)
  - Größe des öffentlichen Zustands in einer Bot-Partie mit 6 Delegationen: höchstens etwa 6 KB je Stand; Meldungen bleiben damit weit unter der Grenze von 100 KB, ab der nur der Pfad gemeldet wird
- **Playwright, `e2e/online.spec.ts`** (zwei Tabs, lokale Datenschicht `?netz=lokal`): Raum erstellen, QR-Code, Beitritt über den Link, vergebene Wunschfarbe, bereit, Start, Startstädte, Warten auf die Bestätigung der anderen, gleiche Frage bei beiden, verdeckte Antwort, Auflösung, Trennung des Gastes mit Wartebanner.
- **Von Hand im Browser** (lokale Datenschicht, zwei Tabs, auch in Smartphone-Größe): Neuladen des Gastes und Wiedereinstieg; Neuladen des Gastgebers („Gastgeber getrennt“ beim Gast, danach geht es weiter); Gast verlässt die Partie → 60 s Countdown → ein Computer übernimmt den Platz.

**Was nicht geprüft ist**
- **Gegen das echte Supabase-Projekt (Free-Tarif) nur mit zwei Tabs auf einem Rechner getestet,** nicht mit zwei Geräten oder über Mobilfunk.
- Kein Test der 60-Sekunden-Vertretung durch den Computer gegen den echten Server (nur lokal, von Hand).
- Die Antwortzeiten des Servers schwankten beim Test stark (meist 0,1–0,3 s, einzelne Anfragen bis 8 s), solange gleichzeitig ein großer Upload lief; ohne Upload lief der Browser-Test zweimal ohne Fehler durch.
- Keine Messung über echte Mobilfunknetze (Verzögerung, Verbindungsabbrüche).

**Gegen das echte Supabase-Projekt geprüft** (`NETZ=echt npx playwright test online`, Zugangsdaten aus `.env.local`):
- Datenbank eingerichtet mit `supabase/eurolity.sql`; ohne Anmeldung lehnt der Server `eurolity_read` ab (`permission denied`).
- Bei ausgeschalteter anonymer Anmeldung zeigt das Spiel „Anonyme Anmeldung ist im Supabase-Projekt nicht aktiviert“, die Karten bleiben gesperrt.
- Privater Realtime-Kanal: abonniert in etwa 0,4 s; Änderungen kommen als Meldungen an, die Aktion eines Gastes nur als Pfad ohne Inhalt.
- Der Browser-Test `e2e/online.spec.ts` mit zwei Tabs gegen den Server: 2 von 2 Läufen bestanden (je etwa 12 s): Raum erstellen, Beitritt über den Link, bereit, Start, Startstädte, Epoche, gleiche Frage bei beiden, verdeckte Antwort, Auflösung, Trennung des Gastes mit Wartebanner.
- Kein Gastgeberwechsel: Verlässt der Gastgeber die Partie endgültig, endet sie für alle nach 5 Minuten.

## Smartphone und Tablet (3.1)

Geprüft in Chrome mit Gerätesimulation (375 × 812, 390 × 844, 768 × 1024, 820 × 1180), nicht auf echten Geräten.
- Hauptmenü, Spielen, Spielvorbereitung, Regeln, Einstellungen, Online-Übersicht, Beitreten, Warteraum (Gastgeber und Gast), Partie mit Frage, Kompass, Bauen, Investieren, Handeln.
- **Bei dieser Durchsicht behoben:**
  - Grüne und rote Schaltflächen wurden nach dem Antippen hell (Hover-Zustand blieb auf Touch-Geräten hängen); Hover gilt jetzt nur für Geräte mit Maus.
  - Bis zu vier Meldungen lagen übereinander auf der Karte; auf dem Telefon sind es jetzt höchstens zwei (alle stehen in der Chronik).
  - Die Startansicht zeigt im Hochformat einen steileren Blick (Tablet) bzw. nur das Brett (Telefon); vorher nutzte der Tisch nur das mittlere Drittel des Bildschirms.
  - Kleinere Stadtnamen auf dem Telefon, kompakteres Hauptmenü, gestapelte Karte „Laufende Partie fortsetzen“.
  - Statuskarte am Tisch: Die Beschriftung „Europapunkte“ war abgeschnitten.
- **Bleibt:** Auf dem Telefon überdecken sich die Stadtnamen in Mitteleuropa, bis man hineinzoomt. Der Kompass dreht dort im Fenster statt am Tisch.

## Durchsicht vom 7. Dezember 2026: Online auf Vercel, einheitliches Design, Kamera, Leistung

**Online auf der veröffentlichten Seite**
- Ursache: Der Vercel-Build lief ohne die Variablen `VITE_SUPABASE_*`; das Spiel hielt den Online-Modus deshalb für nicht eingerichtet und sperrte „Mit Freunden“.
- Lösung: Die öffentlichen Werte (Projekt-URL und anon-Schlüssel, keine geheimen Schlüssel) stehen jetzt in `src/net/onlineConfig.ts`; Umgebungsvariablen haben weiter Vorrang.
- Geprüft: Ein Build ohne die Variablen enthält die Projekt-URL; `NETZ=echt npx playwright test online` gegen das Supabase-Projekt bestanden (11,7 s). Die veröffentlichte Seite selbst wurde nach dem Push nicht von mir geprüft.

**Einheitliches Design**
- Unterseiten (Spielen, Offline-Partie, Online, Code-Eingabe, Warteraum, Einstellungen, Regeln, Archiv) und die Spielansicht haben jetzt das Bild des Hauptmenüs: dunkles Marineblau, Glaskarten, Messingkanten. Vorher waren sie hell, die Spielansicht mischte dunkle Kopfleiste, helle Spielerkarten und helle Fenster.
- Die Lese-Seiten von Regeln und Archiv bleiben helles Papier.
- Im Browser angesehen: Spielen, Online, Beitreten mit Code, Warteraum, Offline-Partie, Regeln, Frage, Auflösung, Kompass, Bauziel, Handeln; dazu die neuen Bildschirmfotos (Investieren, Smartphone-Frage, Siegerehrung, Bauen auf dem Tablet).
- Bei der Durchsicht behoben: Seiten endeten vor dem unteren Rand; der aktive Knopf „Bauen“ verlor beim Überfahren seine Farbe; gesperrte Messingknöpfe wirkten verwaschen; der Link „Quelle“ war dunkelblau auf dunklem Grund.

**Kamera**
- Sie ruht in der Grundstellung. Näher heran geht sie nur bei „Bauen“ (alle gültigen Bauplätze im Bild, dann das gewählte Ziel), bei der Startstadt, beim Investieren und beim Kompass.
- Mit der Maus kann man sich in engen Grenzen umsehen; kurz nach dem Loslassen kehrt sie zurück. Die Knöpfe zum Zoomen, Drehen und „Übersicht“ sind entfallen.
- Geprüft im Browser: Ziehen und Rückkehr, Kompass (hin und zurück), Bauziel, Schließen der Karte. Ohne Bildschirm mit Playwright gemessen: Vor „Bauen“ steht die Kamera in der Grundstellung, mit „Bauen“ über den Bauplätzen, nach erneutem Klick wieder in der Grundstellung.

**Leistung**
- Lange Aufgaben von etwa 50 ms kamen von erneut gezeichneten SVG-Porträts; `Portrait`, `Avatar` und `Emblem` sind jetzt gemerkt (`memo`). Danach in 25 s Spielzeit nur noch eine lange Aufgabe gemessen.
- Bäume mit weniger Dreiecken außerhalb der Grafikstufe „hoch“; die Szene hatte im Ruhezustand danach etwa 547 000 statt 866 000 Dreiecke (Mac, Chrome). Auf schwachen Geräten nicht gemessen.

**Browser-Tests dieser Durchsicht**
- Erster Lauf: 10 bestanden, 1 fehlgeschlagen („Vollständige Partie mit 6 Delegationen“): Die Seite stand am Ende im Hauptmenü. Während des Laufs hatte ich eine Quelldatei geändert; der Entwicklungsserver lud die Seite neu. Einzeln wiederholt: bestanden (23,5 s).
- Endergebnis nach allen Änderungen: siehe Tabelle „Automatische Prüfungen“.

**Lücken**
- Die Bilder `04-epoche` und `09-baukarte` entstehen nur, wenn Epochenkarte bzw. eine Stadt als Bauziel beim Aufnehmen sichtbar sind. Sechs solche Bilder zeigten noch die alte Oberfläche und wurden entfernt.

## Durchsicht vom 7. Dezember 2026 (2): Spielansicht ohne Fußleiste, neuer Tisch

**Spielansicht**
- Die Fußleiste mit Porträt, Ressourcen und kleinen Beschriftungen („KAPITAL“, „INDUSTRIE“ …) ist entfallen. Unten schwebt ein Dock mit einer Zeile Hinweis und den vier Aktionen.
- Ressourcen zeigt das Dock nur, wenn die Handkarten nicht auf dem 3D-Tisch liegen: 2D-Karte, Draufsicht, Smartphone. In der Tischansicht stehen sie groß auf den Karten vor der eigenen Delegation.
- Die drei Hinweisbanner („Wähle deine Starthauptstadt …“, „Dein Zug …“, „X ist am Zug“) sind ein einziger, kurzer Hinweis über dem Dock.
- Spielerkarten rechts: Porträt mit Wappen, Name, Europapunkte, Städte und Sehenswürdigkeiten, Ressourcen in einer Zeile; größere Schrift.
- Meldungen oben links (höchstens drei), Kameraknöpfe unten links.
- Bei „Bauen“ zeigt die Kamera alle gültigen Bauplätze. Ortsnamen, die sich überdecken, werden ausgeblendet; Bauziele, eigene und gewählte Orte bleiben sichtbar.

**Tisch**
- Dunkler Raum mit Lichtkegel statt einfarbigem Hintergrund; marineblaue Lederauflage mit Messinglinien statt heller Leinenauflage.
- Statuskarte, Ressourcenkarten, Aufsteller der anderen Delegationen und Vorrat zeigen große Zahlen und gezeichnete Symbole statt kleiner Beschriftungen. Das Vorratsschild steht hinter den Figuren.
- Die vordere Reihe (Statuskarte, Handkarten, Vorrat, Kompass) liegt so, dass Hinweis und Dock sie nicht verdecken. Ein Kamera-Versatz (`setInset`) hält den Bereich über dem Dock so im Bild wie vorher.
- Es sind weiterhin einfache geometrische Figuren und gezeichnete Texturen, keine neuen Modelle.

**Geprüft**
- Im Browser und mit Playwright angesehen: 1920 × 1080, 1366 × 768, 1280 × 800, Tablet, Smartphone (Startstadt, Frage, Kompass, Bauen, Investieren, Handeln, Spieltisch, Draufsicht, 2D-Karte).
- Bildschirmfotos: Der erste Lauf hatte 9 von 10 Tests bestanden. „Regelheft, Archiv, 2D-Karte und Spielende“ scheiterte zweimal: einmal stand die Seite am Ende im Hauptmenü (Ursache nicht sicher geklärt; vermutlich ein Neuladen des Entwicklungsservers), einmal verschwand der Knopf „Epoche beginnen“ zwischen zwei Abfragen des Tests. Der Test fängt das jetzt ab; einzeln wiederholt bestanden (46 s).
- Auf dem Bild der Siegerehrung entdeckt und behoben: Name und Angaben liefen ohne Abstand ineinander („Emil3 Städte … AntwortenSehenswürdigkeiten“), weil eine neue Regel für die Spielerkarten auch die Rangliste traf. Bei Gleichstand stand „Sieg: Gemeinsamer Sieg: …“; jetzt nur „Gemeinsamer Sieg: …“ (dieser Fall ist nicht im Bild geprüft).
- `NETZ=echt npx playwright test e2e/online.spec.ts` gegen das Supabase-Projekt: bestanden (16,4 s).
- Entfernt wurden drei Bilder aus früheren Läufen mit der alten Fußleiste (`1920x1080-04-epoche`, `1366x768-09-baukarte`, `smartphone-09-baukarte`).
- Nicht geprüft: echte Geräte (nur Browser-Fenstergrößen), Leistung auf schwachen Geräten.

## Durchsicht 3.2 (7. Dezember 2026): Runden, Kompass, Tutorial, Regeln als PDF, Karte

**Was sich geändert hat**
- **Zwei Runden je Epoche:** Jede Delegation ist pro Epoche zweimal am Zug (10 Züge je Partie). Die obere Leiste zeigt „Epoche N von 5“ und zwei Punkte für die Runde; der Beginn der zweiten Runde wird angekündigt. Der Startspieler wechselt jede Runde.
- **Europakompass:** alle sieben Felder gleich wahrscheinlich (vorher 20/20/20/17/10/8/5).
- **Aussetzen:** Der Zug endet nicht mehr während der Drehung. Das Ergebnis bleibt stehen, bis „Verstanden – Zug beenden“ gedrückt wird; erst dann kommt die nächste Delegation. Vorher war der Fehler: der nächste Zug (mit Einnahmen und Frage) begann, während der Kompass noch drehte.
- **Nichts vor dem Ergebnis:** Solange der eigene Kompass dreht oder sein Ergebnis nicht gesehen wurde, sind Bauen, Handeln, Investieren und „Zug beenden“ gesperrt.
- **Ablauf und Tempo:** „X ist am Zug“ (1,4 s) → „Geschichtsfrage“ (1,1 s) → Frage → „X dreht den Europakompass …“ → Drehung → Aktionen der Computer-Delegationen einzeln, normal etwa 1,5 s je Schritt mit Streuung.
- **Fragen:** 12 je Epoche (60 statt 40). Die 20 neuen Fragen sind mit Quellen belegt, aber **noch nicht von einem Menschen geprüft** (Liste in [INHALTE-LIEFERN.md](INHALTE-LIEFERN.md)).
- **Tutorial:** zehn Schritte; Aufgaben gehen erst weiter, wenn sie erledigt sind; nur der passende Knopf ist frei und leuchtet.
- **Chronik:** nach Zügen gruppiert, Symbole, Farben der Delegationen, Filter.
- **Kamera:** kehrt erst 8 s nach der letzten Bewegung zurück (vorher 1,1 s); Knopf „Zurück zum Tisch“.
- **Spielregeln:** nur noch das PDF (7 Seiten) im Bildschirm; auf Telefonen dieselben Seiten als Blätter.
- **Karte:** kräftigere Grüntöne, breiterer Strand, türkisfarbene Küsten, tieferes Blau, weicherer Schaum, etwas höhere Gebirge, Schattierung in Tälern, ziehende Wolkenschatten (nicht bei Grafik „niedrig“), wärmeres Licht, Raster standardmäßig „Dezent“. Weiterhin prozedurales Gelände und einfache Modelle, keine neuen Modelle.

**Geprüft**
- `npx tsc --noEmit`: ohne Fehler. `npm test`: 70 Tests bestanden (neu u. a.: gleiche Kompassanteile über 1400 Seeds, Aussetzen mit Phase `effect` und `skip`, 10 Züge je Delegation, Startspieler wechselt je Runde, keine Frage doppelt je Epoche, 12 Fragen je Epoche). `npm run build`: erfolgreich.
- Playwright `e2e/eurolity.spec.ts` + `e2e/online.spec.ts`, Gesamtlauf: 10 bestanden, 2 fehlgeschlagen, 1 übersprungen (6,0 min). Beide Fehler lagen an den Tests, nicht am Spiel:
  - „Nichts läuft von selbst weiter“: Der Test drückte nach dem Kompass nicht „Weiter“; nach der neuen Regel bleibt „Zug beenden“ bis dahin gesperrt.
  - „Zugbeginn“: Die Schleife bis zum eigenen Zug war auf 400 Durchgänge begrenzt; mit den langsameren Computerzügen reichte das nicht. Jetzt nach Zeit begrenzt.
  - Nach der Korrektur einzeln bestanden (2 Tests, 2,8 min). Die vollständige Partie mit 4 Delegationen dauerte im Test 85 s (schnelle Bots, Testmodus).
- Neue Browser-Tests: Spielregeln als PDF (iframe, Download, PDF wird ausgeliefert; bei 390 px Breite 7 Blätter), Tutorial ohne „Weiter“ bei Aufgaben, Aussetzen über den Entwicklungsparameter `?kompass=aussetzen` (Knöpfe während der Drehung gesperrt, Ergebnis wartet 4 s, erst der Klick gibt den Zug weiter).
- `NETZ=echt npx playwright test e2e/online.spec.ts` gegen das Supabase-Projekt: bestanden (46,4 s).
- Bildschirmfotos `BILDER=1`: 10 von 10 Tests bestanden (3,5 min); das Bild der Regelseite danach einzeln neu aufgenommen. Entfernt: drei Bilder des alten Kapitel-Regelhefts und drei veraltete Bilder (`1280x800-04-epoche`, `1366x768-04-epoche`, `1280x800-09-baukarte`).
- Die sieben PDF-Seiten wurden als Bilder einzeln angesehen; in der Druckansicht läuft keine Seite über.
- Im Browser angesehen (1366 × 768 und 375 × 812): Karte in Tisch- und Draufsicht, Alpen, Regelbildschirm, Kamera mit „Zurück zum Tisch“, Chronik.

**Balance mit zwei Runden und gleichem Kompass (Simulation, 1200 Partien, Seed 50001)**

| Wert | 3.1 (eine Runde, alter Kompass) | 3.2 |
|---|---|---|
| Europapunkte je Delegation | 12,9 | 41,0 |
| Siegerpunkte Ø | 17,3 | 65,3 |
| Abstand Sieger – Zweiter Ø | 2,0 | 16,2 |
| Sabotage / Raub / Aussetzen | 2202 / 3016 / 1440 | 8339 / 8618 / 8454 |
| Siegquote je Startstadt, Streuung | 10,6 Prozentpunkte | 13,6 Prozentpunkte |
| Simulierte Dauer für 4 / 5 / 6 Delegationen (Zeitmodell der Simulation) | 3,6 / 4,4 / 5,3 min | 7,1 / 8,8 / 10,4 min |

Ehrlich: Mit doppelt so vielen Zügen wachsen die Einnahmen stärker, und **die Partien werden deutlich weniger knapp** (Abstand des Siegers 16 statt 2 Punkte). Die Startstadt wiegt etwas mehr. Raub, Sabotage und Aussetzen kommen durch den gleichen Kompass viel häufiger vor. Die Werte in `balance.ts` (Kosten, Punkte) wurden dafür noch nicht angepasst; das braucht Spieltests mit Menschen. Die Spieldauer mit Menschen ist nicht gemessen; die Zahlen oben enthalten keine Wartezeiten für Banner, Fragen und Computerzüge.

**Nicht geprüft:** echte Geräte (nur Fenstergrößen im Browser), Leistung der Wolkenschatten auf schwachen Geräten, eine vollständige Online-Partie über zwei Runden mit Menschen.

## Durchsicht 1.0.1 (9. Dezember 2026): Beschriftung am Kompass, Sehenswürdigkeiten

**Was sich geändert hat:** Über dem Kompass am Tisch steht wieder, wer dreht, und nach dem Stillstand das Ergebnis. Die Beschriftung ist HTML über dem 3D-Bild; `hexWorld` setzt ihre Position in jedem Bild auf den hinteren Rand der Scheibe. Dazu eine neue Übersicht der Sehenswürdigkeiten und drei kleine Textfehler (siehe [CHANGELOG.md](../CHANGELOG.md)).

**Geprüft**
- `npx tsc --noEmit`: ohne Fehler. `npm test`: 72 Tests bestanden. `npm run build`: erfolgreich.
- Playwright `e2e/eurolity.spec.ts` + `e2e/online.spec.ts`, Gesamtlauf: 15 bestanden, 1 übersprungen (Echtzeitmessung), 5,8 min. Neu: „1.0.1: Am Tisch steht über dem Kompass, wer dreht, und danach das Ergebnis“ (3D, Bewegungen an: die Beschriftung zeigt erst „… dreht“, dann „Name: Feld“ und liegt ganz im Bild). Der Archivtest prüft zusätzlich „1 Bauwerk · 1 Land“.
- `NETZ=echt npx playwright test e2e/online.spec.ts`: bestanden (20,3 s).
- Bildschirmfotos `BILDER=1`: 10 von 10 bestanden (3,3 min).
- Im Browser (1366 × 768): Position der Beschriftung bei einer fremden Drehung in jedem Bild aufgezeichnet (229 Bilder). Sie wandert mit der Kamerafahrt gleichmäßig mit (höchstens etwa 45 px je Bild bei etwa 30 Bildern je Sekunde im Hintergrund-Tab) und springt nicht. Archiv am Rechner und auf dem Telefon (375 × 812) angesehen: keine waagrechte Bildlaufleiste, Suche und Länderleiste bleiben unter dem Seitenkopf stehen, das Länderverzeichnis läuft beim Blättern mit.

**Nicht geprüft:** echte Geräte, Ansicht mit Menschen.

## Durchsicht 1.0 (8. Dezember 2026): Balance, Zugregeln, Meldungen, Klang, Gestaltung

**Was sich geändert hat** (Einzelheiten in [CHANGELOG.md](../CHANGELOG.md))
- **Balance (Regelversion 4):** In der zweiten Runde einer Epoche zahlt jede Siedlung nur ihre Spezialisierung. Raub und Sabotage zielen nur auf Delegationen mit mindestens so vielen Europapunkten (Aufholregel).
- **Zugregeln:** Handeln und Investieren nur im eigenen Zug; die Engine lehnt Aktionen ab, die nicht von der Delegation am Zug kommen (`useGame.act`, offline wie online).
- **Kompass fremder Delegationen:** Die schwebende 3D-Tafel über dem Tisch ragte beim Kameraflug in die Karte und flackerte. Sie ist entfernt; eine HTML-Einblendung oben zeigt „X dreht“ und danach das Ergebnis. Ändert sich die Dockhöhe während einer Kamerafahrt, wird der neue Bildausschnitt erst nach der Fahrt übernommen.
- **Meldungen:** Zugbeginn, Fragenankündigung, zweite Runde, Aussetzen, Bauwerke und Boni als Karte in der Bildmitte mit eigenem Klang. Uhr der Geschichtsfrage tickt hörbar.
- **Gestaltung:** Fraunces und Inter, keine Schrift unter 11 px, neue Gestaltungsschicht für Kopfleiste, Spielerkarten, Dock, Fenster, Meldungen, Menü und Unterseiten; Sehenswürdigkeiten nach Ländern.

**Balance (Simulation, 1.200 Partien, Seed 50001, normale Schwierigkeit)**

| Wert | 3.2 | 1.0 |
|---|---|---|
| Europapunkte je Delegation | 41,0 | 18,7 |
| Siegerpunkte Ø | 65,3 | 26,3 |
| Abstand Sieger – Zweiter Ø | 16,2 | 4,2 |
| Abstand im Verhältnis zu den Siegerpunkten | 25 % | 16 % |
| Siedlungen / Ausbauten / Sehenswürdigkeiten je Delegation | 6,5 / 4,5 / 9,6 | 5,6 / 1,8 / 4,3 |
| Restvorrat am Ende | 36,3 | 17,2 |
| Züge ohne mögliche Aktion | 3,9 % | 4,0 % |
| Sabotage / Raub / Aussetzen | 8339 / 8618 / 8454 | 7360 / 7783 / 8454 |
| Siegquote je Startstadt, Streuung | 13,6 Prozentpunkte | 10,0 Prozentpunkte |
| Siegquote je Persönlichkeit | 19,5–20,5 % | 18,1–22,4 % |
| Blockaden (Züge ab Runde 2) | 0,2 % | 0,2 % |
| Simulierte Dauer 4 / 5 / 6 Delegationen | 7,1 / 8,8 / 10,4 min | 6,7 / 8,3 / 9,9 min |

Ziel war ein Sieger bei etwa 20–30 EP mit kleinem Abstand. Das trifft die Simulation (26,3 EP, Abstand 4,2). Der Abstand ist noch größer als in 3.1 (2,0 bei 17,3 EP). **Mit Menschen ist das nicht geprüft.**

**Geprüft**
- `npx tsc --noEmit`: ohne Fehler. `npm test`: 72 Tests bestanden (neu: zweite Runde zahlt nur die Spezialisierung; Aufholregel für Raub und Sabotage; Spielstände der Regelversion 3 werden als Vorabversion erkannt). `npm run build`: erfolgreich.
- Neue Browser-Tests: „1.0: Meldungen in der Bildmitte, Handeln nur im eigenen Zug, Dock und Frage ohne Kleintext“ (Meldungskarte höchstens 8 % der Breite und 15 % der Höhe von der Bildmitte entfernt; im fremden Zug sind Handeln und Investieren gesperrt; im Dock nur die Chronik; in der Frage keine Zeilen „Richtige Antwort:“/„Richtig:“) und „1.0: Sehenswürdigkeiten nach Ländern, mit Suche“ (31 Länder, Belarus zuerst, Suche „Eiffel“ ergibt Frankreich, Karte klappt auf). Der erste Test schlug im ersten Lauf fehl, weil er den eigenen Zug nicht beendete, wenn die eigene Delegation begann; danach korrigiert und zweimal bestanden.
- Playwright `e2e/eurolity.spec.ts` + `e2e/online.spec.ts`, Gesamtlauf: 14 bestanden, 1 übersprungen (Echtzeitmessung nur auf Anforderung), 5,1 min.
- `NETZ=echt npx playwright test e2e/online.spec.ts` gegen das Supabase-Projekt: bestanden (12,9 s).
- Bildschirmfotos `BILDER=1`: im Gesamtlauf 7 von 10 bestanden; die drei Fehler lagen am Testskript (mehrdeutiger Knopfname „Zug beenden“ neben „Verstanden – Zug beenden“, alter Selektor des Archivs). Nach der Korrektur die drei einzeln bestanden (1,7 min). Entfernt: das veraltete `smartphone-09-baukarte.png` (wird nur aufgenommen, wenn ein Bauziel im Bild liegt). Die Regelbilder in `public/regeln/` stammen aus diesem Lauf.
- Im Browser angesehen (1366 × 768 und 375 × 812): fremder Kompass am Tisch über mehrere Drehungen (Einblendung oben, keine Tafel in der Karte), Meldungen in der Mitte, Bestätigungsfenster bei Raub, Handelsangebot, Handelsfenster, aktives Dock mit pulsierendem „Zug beenden“, Archiv der Sehenswürdigkeiten, Hauptmenü. Auf dem Telefon lief die Kopfleiste zunächst 73 px über den Rand; behoben und mit Messung im Browser geprüft (Breite 375 px).
- Klang: nur technisch geprüft (die Signale werden ohne Fehler erzeugt und geplant). **Nicht angehört** und nicht von Menschen bewertet.
- Die PDF-Seiten wurden als Bilder einzeln angesehen (7 Seiten, 2,1 MB, kein Überlauf).

**Nicht geprüft:** echte Geräte, Klangeindruck, Balance mit Menschen, Lesbarkeit für Menschen mit Sehschwäche (nur Mindestgröße der Schrift umgesetzt).

## Simulation

Befehle und Rohdaten liegen in [simulation/](simulation/). Alle Läufe sind über den Seed wiederholbar.

| Lauf | Partien | Datei |
|---|---|---|
| Standard (normal, 4/5/6 Delegationen gleich verteilt) | 1.200 | `standard` |
| Startstädte zufällig | 1.200 | `zufallsstart` |
| Schwierigkeiten gemischt | 600 | `schwierigkeit` |
| ohne Raub und Sabotage | 600 | `ohne-raub-sabotage` |
| simulierter Mensch mit 5 / 15 / 30 s Antwortzeit | je 300 | `mensch-5`, `mensch-15`, `mensch-30` |

### Ergebnisse des Standardlaufs (1.200 Partien, Regelversion 3, Stand 3.1 – aktuelle Werte im Abschnitt „Durchsicht 1.0“)

**Je Delegation**

| Kennzahl | Regelversion 3 | zum Vergleich Version 2 |
|---|---|---|
| Siedlungen | 3,53 | 2,54 |
| Straßen | 3,98 | 2,37 |
| Ausbauten zur Stadt | 0,83 | 1,35 (Stufen) |
| Diplomatie (verdient) | 16,7 | 16,7 |
| Handelsabschlüsse | 4,23 | 2,62 |
| Sehenswürdigkeiten | 3,33 | 2,03 |
| Europapunkte | 12,91 | 6,06 |
| Restvorrat am Ende | 14,9 | 12,1 |

**Spielverlauf**
- Der Sieger hat im Durchschnitt 17,3 EP, 2,0 EP vor dem Zweiten.
- Keine Delegation endet ohne Punkte.
- 1,6 % der Züge bieten keine mögliche Aktion.

**Raub, Sabotage und Aussetzen**
- 2.202 Sabotagen: 1.109 repariert, 1.093 Siedlungen verloren, 1.366 gegen Führende.
  - Die Verlustquote ist deutlich höher als in Version 2 (8 %).
  - Grund: Die Reparatur kostet Kapital, Industrie und Wissen, und die Bots geben diese Ressourcen öfter für Siedlungen aus.
- 3.016 Raubzüge mit 8.974 Ressourcen.
- 1.440-mal Aussetzen.

**Siegquote nach Persönlichkeit**

| Alexander | Clara | Emil | Sofia | Helena |
|---|---|---|---|---|
| 21,4 % | 19,7 % | 18,6 % | 19,1 % | 21,3 % |

**Weitere Werte**
- Die Bots rechnen etwa 0,05 ms je Entscheidung.
- Reine Bot-Partien dauern im Modell 3,6 / 4,4 / 5,3 Minuten bei 4 / 5 / 6 Delegationen (Bots ohne Bedenkzeit, Fragen werden nach 2,5 s aufgedeckt).

### Blockaden

Gezählt werden Züge ab Runde 2, in denen eine Delegation weder eine freie Hauptstadt in ihrem Netz noch eine baubare Straße hat.

| Lauf | Züge mit Blockade | am Ende eingeschlossen | fremde Straße an der Startstadt |
|---|---|---|---|
| Standard | 0,0 % | 0,0 % | 2,0 % der Züge |
| Startstädte zufällig | 0,1 % | 0,1 % | 1,0 % der Züge |

Die Bots bauen mehr Straßen als in Version 2 (4,0 statt 2,4). Blockaden bleiben trotzdem selten. Ein Mensch, der gezielt Wege abschneidet, wird nicht simuliert.

### Raub und Sabotage

| Kennzahl | mit | ohne |
|---|---|---|
| EP je Delegation | 12,9 | 14,3 |
| EP des Siegers | 17,3 | 18,0 |

Die beiden Felder bremsen stärker als in Version 2, weil eine verlorene Siedlung jetzt ihre Europapunkte mitnimmt. Das Spiel entscheiden sie aber nicht.

### Startstädte (bekannte Schwäche, verschärft)

**Gewählte Startstädte (Standardlauf)**
- Die Bots wählen ihre Startstadt nach Wert. Paris wird in jeder Partie genommen und gewinnt 46 % (Ø 15,4 EP). Wien hat 1.027 Starts und gewinnt nur 5 % (Ø 11,1 EP).
- Streuung: 10,6 Prozentpunkte, Spanne 5–46 % (Städte mit mindestens 30 Starts).

**Zufällige Startstädte (1.200 Partien)**
- Streuung: 12,1 Prozentpunkte, Spanne 4–51 %.
- Am stärksten: London 51 %, Brüssel 44 %, Madrid 41 %, Paris 41 %.
- Am schwächsten: Oslo 4 %, Sofia 5 %, Chișinău 5 %, Stockholm 8 %, Vilnius 8 %.

**Einordnung**
- Starke Spezialisierungen (London, Paris mit +2) und ein Rand mit wenig Konkurrenz helfen.
- Nordische und östliche Randstädte haben weniger erreichbare freie Hauptstädte und Sehenswürdigkeiten.
- Die Spezialisierungstabelle ist noch nicht durch die Simulation ausgeglichen. Der Ausgleich steht in der [ROADMAP](../ROADMAP.md).

### Schwierigkeit

Gemischte Schwierigkeiten (600 Partien) ergeben durchschnittlich 13,1 EP je Delegation und 17,6 EP beim Sieger. Die Siegquote je Schwierigkeitsstufe weist die Simulation nicht getrennt aus; das ist eine offene Messlücke.

## Spieldauer

Es gibt kein Zeitlimit mehr. Die Spieldauer hängt davon ab, wie lange ein Mensch für Fragen und Aktionen braucht.

### Zeitmodell mit simuliertem Menschen

Sitz 0 spielt als „Mensch“ mit fester Antwortzeit (nach dem Aufdecken der Frage). Jede seiner Aktionen dauert 6 s, die Kompassdrehung 3 s, Epochenkarte und Auswertung je 4–6 s. Bots handeln ohne Wartezeit.

| Antwortzeit | 4 Delegationen | 5 Delegationen | 6 Delegationen | längste Partie |
|---|---|---|---|---|
| 5 s | 7,5 min | 8,4 min | 10,0 min | 11,4 min |
| 15 s | 10,8 min | 12,6 min | 15,0 min | 16,4 min |
| 30 s (immer bis zum Ablauf) | 15,2 min | 18,1 min | 21,6 min | 22,8 min |

Wer jede Frage bis zum Ende ausreizt, spielt bei 6 Delegationen also gut 20 Minuten. Das ist gewollt: Die Fragen behalten ihre vollen 30 Sekunden.

### Echtzeitmessung im Browser

Die letzte Echtzeitmessung (13,4 min bei 6 Delegationen) stammt aus Version 1.0 mit Zeitlimit und automatischem Weiterschalten. **Für die Regelversionen 2 und 3 wurde noch nicht neu gemessen.** Der Test `DAUER=6 npx playwright test -c playwright.local.config.ts -g "Gemessene"` prüft jetzt, dass Stoppuhr und Echtzeit übereinstimmen.

## Bildschirmfotos und Sichtprüfung

Die 84 Bilder in [bilder-eurolity](bilder-eurolity/) wurden zuletzt am 7. Dezember 2026 mit Version 3.1.0 aufgenommen (`BILDER=1 npx playwright test e2e/screenshots.spec.ts`). Neu sind die Online-Bilder (`online-01` bis `online-04` bei 1366 × 768 und Smartphone), `01b-spielen` und der Tisch mit 4 bzw. 6 Delegationen (`spieltisch-4-delegationen`, `spieltisch-6-delegationen`). Angesehen wurden zuletzt der Spieltisch bei 1920 × 1080 und Tablet, der Tisch mit 6 Delegationen (keine Aufsteller im Brett), die Warteräume und die Smartphone-Partie.

**Bei dieser Durchsicht behoben**
- In der Tischansicht wurden die hinteren Gegnerstandbilder vom oberen Rand abgeschnitten. Die Kamera der „Übersicht“ steht jetzt etwas höher und weiter hinten.
- Der Testhelfer erkannte das Kompassergebnis am Tisch (`.compass-dock`) nicht als offenen Dialog. Dadurch brachen drei Bildläufe ab.
- Fünf Bilder vom 3. Dezember, die noch die alte Oberfläche zeigten, wurden entfernt.

**Bei der Durchsicht von 3.0 sichtbar, in 3.1 bearbeitet**
- Tablet hochkant: Die Tischansicht war eng; jetzt steilerer Blick, alle Aufsteller im Bild.
- Smartphone: Der Kompass dreht im Fenster; Meldungen sind auf zwei begrenzt.

**Lücken der Bildschirmfotos**
- Die Bilder laufen im Testmodus `?schnell` mit reduzierter Bewegung. Die Kamerafahrt zum Kompass, die Drehung und der Flug der Figur vom Vorrat aufs Brett sind deshalb auf keinem Bild zu sehen. Kompass und Drehung prüft der Browser-Test. Den Figurenflug habe ich im Browser an einem angehaltenen Bild eines eigenen Straßenbaus geprüft: Die Figur flog vom Vorrat zum Ziel, war aber sehr klein. Sie startet jetzt in Vorratsgröße; diese Änderung ist nicht erneut im Bild geprüft. Baut ein Computer direkt nach seiner Kompassdrehung, steht die Kamera bei schnellen Computern noch am Kompass, und der Flug ist nicht zu sehen.
- Das Foto `04-epoche` entsteht nur, wenn die Epochenkarte beim Aufnehmen noch steht.
- Raub- und Sabotage-Meldungen sind auf keinem Bild zu sehen.

**Frühere Durchsicht (Version 1.0), weiterhin gültige Korrekturen**
- **Fehler in der Spielautomatik**
  - Die Spieluhr wird alle 5 s gesichert. Dabei starteten alle Wartezeiten neu.
  - Wartezeiten über 5 s liefen deshalb nie ab: die Epocheneinleitung (6 s) und die automatische Kompassdrehung (20 s).
  - Wer nicht klickte, blieb in der Einleitung stehen. Die erste Echtzeitmessung brach deshalb ab.
  - Wartezeiten zählen jetzt ab Beginn des Spielschritts.
  - Ein Browser-Test sichert das ab. Ohne die Korrektur schlägt er fehl.
- Testfragen lagen in falschen Epochen, etwa der Mauerbau 1961 in „1945–1956“. Sie werden jetzt nach ihrem Jahr zugeordnet und geprüft.
- Bis 1100 px Breite verdeckte die Spielerliste Teile der Karte. Jetzt erscheint dort eine kompakte waagerechte Leiste.
- Auf dem Smartphone lagen Toasts über den Zoomknöpfen.
- Bei einer Straße von einer eigenen Stadt aus stand die falsche Richtung („nach Amsterdam“ statt „nach Brüssel“).
- Die Siegerehrung zeigte interne Kennungen statt der Namen der Sehenswürdigkeiten, dazu „1 Städte“ und eine abgeschnittene Achsenbeschriftung.
- Die 2D-Karte nutzte nur einen kleinen Teil der Fläche. Sie passt sich jetzt der Landfläche an und lässt sich beim Zoomen verschieben.

## Ehrliche Grenzen

- **Keine menschlichen Spieltests.** Verständlichkeit, Spaß und gefühlte Fairness sind ungeprüft.
- **Inhalte:**
  - Die 40 Fragen und richtigen Antworten stammen aus den gelieferten Inhalten. Die je drei falschen Antworten wurden ergänzt und sollten fachlich gegengelesen werden.
  - Bei 6 Delegationen wird eine Epoche mit 6 Fragen vollständig verbraucht. Über mehrere Partien wiederholen sich die Fragen.
- **Balance:** Die Startstädte streuen stark (siehe oben). Paris ist für die Bots die klar beste Wahl.
- **Simulationsmodell:** Die Spieldauer stammt aus angenommenen Bedienzeiten. Die Bots spielen gegeneinander; über menschliche Spieler sagt die Simulation nichts.
- **3D-Leistung:** nur auf einem Mac mit Chrome geprüft. Für schwache Geräte gibt es die Grafikstufen „niedrig“ und „2D“.
- **Barrierefreiheit:** Fragen und Dialoge lassen sich mit der Tastatur bedienen, Ziele auf der Karte und Figuren am Tisch nicht. Mit Screenreadern wurde nicht geprüft.
- **Darstellung:**
  - Welt, Figuren, Gegnerstandbilder, Karten und Kompass sind stilisierte Modelle aus Grundkörpern und prozeduralen Texturen. Es sind keine hochwertigen 3D-Modelle.
  - Die Epochenbilder sind gezeichnete, animierte Vektorillustrationen und keine historischen Fotos.
  - Dialoge haben eine Einblendung, aber keine Ausblendanimation.
  - Die 60 Modelle der Sehenswürdigkeiten wurden in 3.1 nicht überarbeitet. Die Stadtstufe nutzt das größere Modell der früheren Stufe 3.
- **Online:** Datenbank in PGlite, Ablauf mit der lokalen Datenschicht und ein Browser-Durchlauf mit zwei Tabs gegen das echte Supabase-Projekt; nicht mit zwei Geräten (siehe oben).
- **Mobilgeräte:** nur mit der Gerätesimulation von Chrome geprüft, nicht auf echten Telefonen oder Tablets (Safari auf iOS ungeprüft).
- **Raub und Sabotage im Browser:** Die großen Meldungen sind nur über Regeltests geprüft.
