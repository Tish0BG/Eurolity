# Testbericht EUROLITY 2.0.0-beta.1

Stand: 3. Dezember 2026, Regelversion 2 (exklusive Straßen, kein Gesamtzeitlimit, 30 s je Frage) mit Diorama-Darstellung.

Alle Zahlen stammen aus automatischen Tests, Bot-Simulationen und Browser-Läufen dieses Standes. **Mit Menschen wurde nicht getestet.** Eine Vorlage für solche Tests liegt in [SPIELTEST-PROTOKOLL.md](SPIELTEST-PROTOKOLL.md).

## Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | ohne Fehler |
| `npm test` (Vitest, `tests/eurolity.test.ts`) | 49 Tests bestanden |
| `npm run build` | erfolgreich; Offline-Cache mit 37 Dateien; Hinweis von Vite auf einen Teil über 500 kB (Three.js) |
| Playwright `e2e/eurolity.spec.ts` | 9 Tests bestanden, die Echtzeitmessung nur auf Anforderung (Details unten) |
| Playwright `e2e/screenshots.spec.ts` (`BILDER=1`) | 7 Tests bestanden (2,9 min); 76 Bilder in [bilder-eurolity](bilder-eurolity/) |

**Regeltests (Vitest)**
- Kosten, Einnahmen und der Zeitpunkt der Einnahmen
- Straßennetz und Siedlungsregeln; jede Hauptstadt und jede Straße hat höchstens einen Besitzer
- fremde Straßen gesperrt („Diese Straße gehört …“), kein Weg über fremde Straßen, fremd besetzte Hauptstädte kein Durchgang, isolierte eigene Straßen ohne Ausbauwirkung
- Ausbau, Industrieanlage und Institut
- Sehenswürdigkeiten mit Freischaltung und Punkten
- Kompassgewichte
- Raub (höchstens 3), Sabotage mit Reparatur und Verlust, Schutz der letzten Siedlung, Aussetzen
- Handel nur mit vorhandenen Ressourcen und Zustimmung, Markt 4:1
- Gleichstand
- Fragezeit fest 30 s ab dem Aufdecken (`showQuestion`), kein Gesamtzeitlimit (Partie läuft auch nach 3 Stunden Spielzeit normal weiter), Stoppuhr-Format
- Speichern und Laden ohne doppelte Einnahmen, Antworten oder Kompassdrehungen; Spielstände der Regelversion 1 werden erkannt
- Inhaltsprüfung, auch ob die Jahre der Fragen zur Epoche passen
- Hexgeometrie und Zusammenhang der Karte
- Startwahl, Fragenablauf ohne Wiederholung, nur gültige Aktionen aus `getLegalActions`
- Territorien: Siedlungsfeld, Nachbarfelder und Felder entlang eigener Straßen; Gleichstand zweier Delegationen ergibt ein umkämpftes Feld
- Präsentationswarteschlange: Raub, Sabotage mit Reparatur, Verlust und Aussetzen verlangen „Verstanden“; Reihenfolge nach Dringlichkeit; im Schnellmodus entfallen nur Banner, nie kritische Meldungen

**Browser-Tests (Playwright, Google Chrome)**
- Hauptmenü
- Regelheft mit Schnellstart und 20 Kapiteln
- Alte Spielstände (EUROPA und EUROLITY-Regelversion 1) werden erkannt und nur exportiert
- Vollständige Partie mit 4 Delegationen auf der 3D-Karte: 12 s mit schnellen Bots (`?schnell`)
- Vollständige Partie mit 6 Delegationen auf der 2D-Karte
- Speichern und Fortsetzen ohne doppelte Effekte
- Nichts läuft von selbst weiter: Die Epochenkarte wartet auf „Epoche beginnen“, die Stoppuhr zählt hoch, die Fragezeit beginnt erst nach dem Aufdecken bei 30, der Kompass dreht sich nach 22 s nicht von allein, „Zug beenden“ ist nach 65 s noch aktiv
- Tutorial
- Territorien: Die Startstadt erzeugt ein Gebiet auf der 2D- und 3D-Karte, „Besitz anzeigen“ schaltet zwischen Gebieten, eigenen Gebieten und Grenzen
- Startstadt mit Infokarte und „Hier starten“; Zugbeginn-Banner erscheint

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
| Siedlungen | 2,54 |
| Straßen | 2,37 |
| Ausbaustufen | 1,35 |
| Industrieanlagen | 0,26 |
| Institute | 0,11 |
| Diplomatie | 16,7 |
| Handelsabschlüsse | 2,62 |
| Sehenswürdigkeiten | 2,03 |
| Europapunkte | 6,06 |
| Restvorrat am Ende | 12,1 |

**Spielverlauf**
- Sieger mit durchschnittlich 8,1 EP. Der Abstand zum Zweiten beträgt durchschnittlich 1,2 EP.
- 3,4 % der Delegationen enden ohne Punkte.
- 1,4 % der Züge haben keine mögliche Aktion.

**Raub, Sabotage und Aussetzen**
- 2.068 Sabotagen: 1.900 repariert, 168 Siedlungen verloren, 648 gegen Führende.
- 3.037 Raubzüge mit 9.108 Ressourcen.
- 1.495-mal Aussetzen.

**Siegquote nach Persönlichkeit**

| Alexander | Clara | Emil | Sofia | Helena |
|---|---|---|---|---|
| 20,1 % | 21,2 % | 15,2 % | 21,2 % | 22,3 % |

**Weitere Werte**
- Bot-Rechenzeit: etwa 0,02 ms je Entscheidung.
- Reine Bot-Partien dauern im Modell 3,6 / 4,4 / 5,3 Minuten bei 4 / 5 / 6 Delegationen (Bots ohne Bedenkzeit, Fragen werden nach 2,5 s aufgedeckt).

### Exklusive Straßen und Blockaden

Neu gemessen wird, ob Delegationen eingeschlossen werden. Gezählt werden Züge ab Runde 2, in denen eine Delegation weder eine freie Hauptstadt in ihrem Netz noch eine baubare Straße hat.

| Lauf | Züge mit Blockade | am Ende eingeschlossen | fremde Straße an der Startstadt |
|---|---|---|---|
| Standard | 0,0 % | 0,0 % | 0,1 % der Züge |
| Startstädte zufällig | 0,1 % | 0,2 % | 0,1 % der Züge |

**Einordnung**
- Die Bots bauen nur etwa 2,4 Straßen je Partie, das Netz hat 57 Verbindungen. Blockaden sind deshalb selten.
- Die Bots blockieren nicht gezielt; sie bewerten umkämpfte Ziele nur etwas höher. Ein Mensch, der gezielt Wege abschneidet, wird nicht simuliert. Ob sich exklusive Straßen dann unfair anfühlen, müssen menschliche Spieltests zeigen.
- Im Vergleich zu Version 1.0 (gemeinsame Straßen) haben sich die Wirtschaftswerte kaum verändert (6,17 → 6,06 EP je Delegation). Die Wirtschaft wurde deshalb nicht angepasst.

### Raub und Sabotage

Ohne Raub und Sabotage steigen die Werte nur leicht:

| Kennzahl | mit | ohne |
|---|---|---|
| EP je Delegation | 6,06 | 6,61 |
| EP des Siegers | 8,1 | 8,8 |

Die beiden Felder bremsen also, entscheiden aber nicht das Spiel. Verloren gehen Siedlungen selten: Etwa 8 % der Sabotagen enden mit einem Verlust.

### Startstädte (bekannte Schwäche)

**Zufällige Startstädte** (1.200 Partien)
- Die Siegquote je Startstadt streut um 5,6 Prozentpunkte. Die Spanne reicht von 5 bis 33 %, gezählt über Städte mit mindestens 30 Starts. Der Erwartungswert liegt bei 19,8 %.
- Am stärksten sind Sofia (33 %), Bukarest (30 %) und Belgrad (29 %).
- Am schwächsten sind Berlin (5 %, Ø 4,2 EP), Minsk (10 %) und Brüssel (12 %).

**Warum zentrale Städte schwächer sind**
- Zentrale Städte mit vielen Nachbarn sind schwächer, obwohl ihre Delegationen im Schnitt nicht weniger Städte gründen (Berlin 2,8).
- In der Mitte konkurrieren mehr Delegationen um dieselben freien Hauptstädte und Sehenswürdigkeiten. Außerdem werden diese Städte öfter Ziel von Raub und Sabotage.
- Die Bots wählen ihre Startstadt gezielt. Im Standardlauf ist die Streuung ähnlich (6,8 Prozentpunkte), betrifft aber weniger Starts.
- Der Ausgleich steht in der [ROADMAP](../ROADMAP.md).

### Schwierigkeit

Gemischte Schwierigkeiten (600 Partien) ergeben durchschnittlich 6,0 EP je Delegation und 8,1 EP beim Sieger.

Die Schwierigkeit wirkt vor allem über die Wissensquote (45 / 65 / 80 %) und die Rücklage für Sehenswürdigkeiten. Die Siegquote je Schwierigkeitsstufe weist die Simulation nicht getrennt aus. Das ist eine offene Messlücke.

## Spieldauer

Es gibt kein Zeitlimit mehr. Die Spieldauer hängt davon ab, wie lange ein Mensch für Fragen und Aktionen braucht.

### Zeitmodell mit simuliertem Menschen

Sitz 0 spielt als „Mensch“ mit fester Antwortzeit (nach dem Aufdecken der Frage). Jede seiner Aktionen dauert 6 s, die Kompassdrehung 3 s, Epochenkarte und Auswertung je 4–6 s. Bots handeln ohne Wartezeit.

| Antwortzeit | 4 Delegationen | 5 Delegationen | 6 Delegationen | längste Partie |
|---|---|---|---|---|
| 5 s | 7,0 min | 8,2 min | 9,8 min | 10,8 min |
| 15 s | 10,3 min | 12,4 min | 14,8 min | 15,8 min |
| 30 s (immer bis zum Ablauf) | 15,1 min | 18,3 min | 21,8 min | 22,8 min |

Wer jede Frage bis zum Ende ausreizt, spielt bei 6 Delegationen also gut 20 Minuten. Das ist gewollt: Die Fragen behalten ihre vollen 30 Sekunden.

### Echtzeitmessung im Browser

Die letzte Echtzeitmessung (13,4 min bei 6 Delegationen) stammt aus Version 1.0 mit Zeitlimit und automatischem Weiterschalten. **Für Regelversion 2 wurde noch nicht neu gemessen.** Der Test `DAUER=6 npx playwright test -c playwright.local.config.ts -g "Gemessene"` prüft jetzt, dass Stoppuhr und Echtzeit übereinstimmen.

## Bildschirmfotos und Sichtprüfung

Die 76 Bilder in [bilder-eurolity](bilder-eurolity/) wurden am 3. Dezember 2026 mit diesem Stand aufgenommen (`BILDER=1 npx playwright test -c playwright.local.config.ts e2e/screenshots.spec.ts`). Eine Auswahl wurde angesehen: Startstadt mit Infokarte, Bauen mit Gebietskontur, Kompass, Handel, Siegerehrung, Smartphone und die Diorama-Motive.

**Geprüfte Ansichten**
- Bildschirmgrößen 1920 × 1080, 1366 × 768, 1280 × 800, Tablet und Smartphone.
- Regelheft, Archiv, 2D-Karte, Tutorial und Siegerehrung.
- Diorama-Motive (`diorama-01` bis `06`): Hauptmenükarte, Übersicht mit Territorien, Alpen, Mitteleuropa, Westküste, Straße aus der Nähe. Diese Bilder zeigen auf der Karte einen von Bots gespielten Spielstand. Die Seitenleisten gehören dagegen zur frisch begonnenen Partie und passen nicht zur Karte.

**Lücken der Bildschirmfotos**
- Die Bilder laufen im Testmodus `?schnell`. Dort bestätigt sich die Epochenkarte nach 100 ms selbst. Das Foto `04-epoche` entsteht nur, wenn die Karte beim Aufnehmen noch steht. Für das Tablet fehlt es deshalb in diesem Lauf.
- Die Kamerafahrt der Siegerehrung entfällt im Testmodus. Sie ist auf keinem Bild zu sehen.
- Raub- und Sabotage-Meldungen sind auf keinem Bild zu sehen.

**Bei der Durchsicht der Diorama-Darstellung behoben**
- Der Schnee in den Alpen war unsichtbar, weil die Vertexfarben ihn überdeckten.
- Umkämpfte Felder wirkten bei flachem Blickwinkel ganz blass.
- An Stadtzonen entstanden Geländestufen.
- Flüsse hatten an Hängen Lücken.
- Die Diorama-Karte im Hauptmenü war durch einen Unschärfefilter unsichtbar.
- Die Infokarte der Startstadt verdeckte das Ende des Hinweistexts. Der Hinweis wird jetzt ausgeblendet, solange die Karte offen ist.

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
- **Testinhalte:** 38 Fragen aus EUROPA 4.0 auf 6–10 je Epoche. Bei 6 Delegationen wird jede Frage einer Epoche fast vollständig verbraucht. Über mehrere Partien wiederholen sich die Fragen.
- **Sehenswürdigkeiten:** 61 von 65 sind schon in Epoche 1 verfügbar. Die Freischaltung nach Baujahr staffelt kaum.
- **Simulationsmodell:** Die Spieldauer in der Simulation stammt aus angenommenen Bedienzeiten, nicht aus gemessener Bedienzeit. Die Bots spielen mit- und gegeneinander. Wie gut ein menschlicher Spieler abschneidet, sagt die Simulation nicht.
- **3D-Leistung:** nur auf einem Mac mit Chrome geprüft, nicht auf schwachen Geräten oder anderen Browsern. Für solche Geräte gibt es die Grafikstufen „niedrig“ und „2D“.
- **Barrierefreiheit:** Fragen und Dialoge lassen sich mit der Tastatur bedienen. Ziele auf der Karte nicht. Eine Prüfung mit Screenreadern fand nicht statt.
- **Darstellung:** Die Welt ist eine stilisierte Miniatur aus Grundkörpern und prozeduralen Texturen, keine fotorealistische Karte. Umkämpfte Felder haben eine neutrale Kontur statt getrennter Konturen je Delegation.
- **Raub und Sabotage im Browser:** Die großen Meldungen sind nur über Regeltests geprüft. Kein Browser-Test erzwingt einen Raub gegen den Menschen.
