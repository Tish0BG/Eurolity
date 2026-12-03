# Testbericht EUROLITY 1.0.0-beta.1

Stand: 3. Dezember 2026.

Alle Zahlen stammen aus automatischen Tests, Bot-Simulationen und Browser-Läufen dieses Standes. **Mit Menschen wurde nicht getestet.** Eine Vorlage für solche Tests liegt in [SPIELTEST-PROTOKOLL.md](SPIELTEST-PROTOKOLL.md).

## Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | ohne Fehler |
| `npm test` (Vitest, `tests/eurolity.test.ts`) | 39 Tests bestanden |
| `npm run build` | erfolgreich; Offline-Cache mit 36 Dateien |
| Playwright `e2e/eurolity.spec.ts` | 8 Tests bestanden (Details unten) |
| Playwright `e2e/screenshots.spec.ts` (`BILDER=1`) | 6 Läufe bestanden, Bilder in [bilder-eurolity](bilder-eurolity/) |

**Regeltests (Vitest)**
- Kosten, Einnahmen und der Zeitpunkt der Einnahmen
- Straßennetz, Siedlungsregeln und Exklusivität der Hauptstädte
- Ausbau, Industrieanlage und Institut
- Sehenswürdigkeiten mit Freischaltung und Punkten
- Kompassgewichte
- Raub (höchstens 3), Sabotage mit Reparatur und Verlust, Schutz der letzten Siedlung, Aussetzen
- Handel nur mit vorhandenen Ressourcen und Zustimmung, Markt 4:1
- Gleichstand
- Zeitmodell und Zeitende über `ms`-Aktionen
- Speichern und Laden ohne doppelte Einnahmen, Antworten oder Kompassdrehungen
- Inhaltsprüfung, auch ob die Jahre der Fragen zur Epoche passen
- Hexgeometrie und Zusammenhang der Karte
- Startwahl, Fragenablauf ohne Wiederholung, nur gültige Aktionen aus `getLegalActions`

**Browser-Tests (Playwright, Google Chrome)**
- Hauptmenü
- Regelheft mit Schnellstart und 20 Kapiteln
- Export alter EUROPA-Spielstände
- Vollständige Partie mit 4 Delegationen auf der 3D-Karte: 12 s mit schnellen Bots (`?schnell`)
- Vollständige Partie mit 6 Delegationen auf der 2D-Karte
- Speichern und Fortsetzen ohne doppelte Effekte
- Wartezeiten bei normaler Bot-Geschwindigkeit: Die Epocheneinleitung schließt sich ohne Klick
- Tutorial

Die Tests mit vollständigen Partien bedienen die Oberfläche wie ein Mensch: Startstadt, Fragen, Kompass, Effekte, Zug beenden.

## Simulation

Befehle und Rohdaten liegen in [simulation/](simulation/). Alle Läufe sind über den Seed wiederholbar.

| Lauf | Partien | Datei |
|---|---|---|
| Standard (normal, 4/5/6 Delegationen gleich verteilt) | 1.200 | `standard` |
| Startstädte zufällig | 1.200 | `zufallsstart` |
| Schwierigkeiten gemischt | 600 | `schwierigkeit` |
| ohne Raub und Sabotage | 600 | `ohne-raub-sabotage` |
| simulierter Mensch mit 5 / 15 / 30 s Antwortzeit | je 300 | `mensch-5`, `mensch-15`, `mensch-30` |

### Ergebnisse des Standardlaufs (1.200 Partien)

**Je Delegation**

| Kennzahl | Wert |
|---|---|
| Siedlungen | 2,59 |
| Straßen | 2,38 |
| Ausbaustufen | 1,42 |
| Industrieanlagen | 0,28 |
| Institute | 0,14 |
| Diplomatie | 16,7 |
| Handelsabschlüsse | 2,37 |
| Sehenswürdigkeiten | 2,03 |
| Europapunkte | 6,17 |
| Restvorrat am Ende | 12,1 |

**Spielverlauf**
- Sieger mit durchschnittlich 8,3 EP. Der Abstand zum Zweiten beträgt durchschnittlich 1,2 EP.
- 3,5 % der Delegationen enden ohne Punkte.
- 1,0 % der Züge haben keine mögliche Aktion.

**Raub, Sabotage und Aussetzen**
- 1.945 Sabotagen: 1.792 repariert, 153 Siedlungen verloren, 664 gegen Führende.
- 3.037 Raubzüge mit 9.110 Ressourcen.
- 1.495-mal Aussetzen.

**Siegquote nach Persönlichkeit**

| Alexander | Clara | Emil | Sofia | Helena |
|---|---|---|---|---|
| 19,1 % | 22,7 % | 17,4 % | 19,6 % | 21,3 % |

**Weitere Werte**
- Bot-Rechenzeit: etwa 0,01 ms je Entscheidung.
- Reine Bot-Partien dauern nach dem Zeitmodell 2,7 / 3,4 / 4,0 Minuten bei 4 / 5 / 6 Delegationen.

### Raub und Sabotage

Ohne Raub und Sabotage steigen die Werte nur leicht:

| Kennzahl | mit | ohne |
|---|---|---|
| EP je Delegation | 6,17 | 6,64 |
| EP des Siegers | 8,3 | 8,8 |

Die beiden Felder bremsen also, entscheiden aber nicht das Spiel. Verloren gehen Siedlungen selten: Etwa 8 % der Sabotagen enden mit einem Verlust.

### Startstädte (bekannte Schwäche)

**Zufällige Startstädte** (1.200 Partien)
- Die Siegquote je Startstadt streut um 5,9 Prozentpunkte. Die Spanne reicht von 6 bis 32 %, gezählt über Städte mit mindestens 30 Starts. Der Erwartungswert liegt bei 19,7 %.
- Am stärksten sind Bukarest (32 %), Stockholm (32 %) und Belgrad (29 %).
- Am schwächsten sind Berlin (6 %, Ø 4,3 EP), Brüssel (12 %) und Budapest (13 %).

**Warum zentrale Städte schwächer sind**
- Zentrale Städte mit vielen Nachbarn sind schwächer, obwohl ihre Delegationen im Schnitt sogar mehr Städte gründen (Berlin 3,0).
- In der Mitte konkurrieren mehr Delegationen um dieselben freien Hauptstädte und Sehenswürdigkeiten. Außerdem werden diese Städte öfter Ziel von Raub und Sabotage.
- Die Bots wählen ihre Startstadt gezielt. Im Standardlauf ist die Streuung deshalb ähnlich (5,8 Prozentpunkte), betrifft aber weniger Starts.
- Der Ausgleich steht in der [ROADMAP](../ROADMAP.md).

### Schwierigkeit

Gemischte Schwierigkeiten (600 Partien) ergeben durchschnittlich 6,0 EP je Delegation und 8,1 EP beim Sieger.

Die Schwierigkeit wirkt vor allem über die Wissensquote (45 / 65 / 80 %) und die Rücklage für Sehenswürdigkeiten. Die Siegquote je Schwierigkeitsstufe weist die Simulation nicht getrennt aus. Das ist eine offene Messlücke.

## Spieldauer

### Zeitmodell mit simuliertem Menschen

Sitz 0 spielt als „Mensch“ mit fester Antwortzeit. Danach handelt er 20 s lang. Bots handeln ohne Wartezeit.

| Antwortzeit | 4 Delegationen | 5 Delegationen | 6 Delegationen | längste Partie | Zeitende erreicht |
|---|---|---|---|---|---|
| 5 s | 6,2 min | 7,4 min | 8,5 min | 9,4 min | 0 |
| 15 s | 9,5 min | 11,6 min | 13,5 min | 14,4 min | 0 |
| 30 s (immer bis zum Ablauf) | 14,4 min | 17,5 min | 19,6 min | 19,9 min | 0 |

Antwortet der Mensch immer erst nach Ablauf, kürzt das Zeitmodell die Fragezeit auf bis zu 15 s und die Aktionszeit auf bis zu 35 s. Die Grenze von 20 Minuten wird auch dann eingehalten.

### Echtzeitmessung im Browser

Gemessen mit `DAUER=6 npx playwright test -g "Gemessene"` gegen den Produktionsbuild (`vite preview`):

**Aufbau**
- 6 Delegationen, Bots mit normaler Geschwindigkeit, 2D-Karte, Google Chrome headless.
- Der „Mensch“ antwortet jeweils nach 10 s und beendet seinen Zug nach 20 s Aktionsphase.
- Kompass und Effekte bestätigt er sofort.

| Delegationen | Echtzeit bis zur Siegerehrung | Spieluhr am Ende |
|---|---|---|
| 6 | 13,4 min | 13,4 min |

**Ergebnis**
- Die Spieluhr stimmt mit der Echtzeit überein.
- Das Zeitmodell sagt bei 15 s Antwortzeit 13,5 Minuten voraus, also fast denselben Wert.
- Gemessen wurde eine einzige Partie mit 6 Delegationen. 4 und 5 Delegationen sind nur simuliert.

## Bildschirmfotos und Sichtprüfung

Alle Bilder in [bilder-eurolity](bilder-eurolity/) wurden angesehen.

**Geprüfte Ansichten**
- Bildschirmgrößen 1920 × 1080, 1366 × 768, 1280 × 800, Tablet und Smartphone.
- Regelheft, Archiv, 2D-Karte, Tutorial und Siegerehrung.

**Bei der Durchsicht behoben**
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
- **Testinhalte:** 38 Fragen aus EUROPA 4.0 auf 6–10 je Epoche. Bei 6 Delegationen wird jede Frage einer Epoche fast vollständig verbraucht. Über mehrere Partien wiederholen sich die Fragen.
- **Sehenswürdigkeiten:** 61 von 65 sind schon in Epoche 1 verfügbar. Die Freischaltung nach Baujahr staffelt kaum.
- **Simulationsmodell:** Die Spieldauer in der Simulation stammt aus dem Zeitmodell, nicht aus gemessener Bedienzeit. Die Bots spielen mit- und gegeneinander. Wie gut ein menschlicher Spieler abschneidet, sagt die Simulation nicht.
- **3D-Leistung:** nur auf einem Mac mit Chrome geprüft, nicht auf schwachen Geräten oder anderen Browsern. Für solche Geräte gibt es die Grafikstufen „niedrig“ und „2D“.
- **Barrierefreiheit:** Fragen und Dialoge lassen sich mit der Tastatur bedienen. Ziele auf der Karte nicht. Eine Prüfung mit Screenreadern fand nicht statt.
