# Testbericht EUROPA 4.0.0-beta.1

Stand: 3. Dezember 2026. Dieser Bericht nennt nur, was tatsächlich geprüft wurde. Alles, was nicht geprüft wurde, steht im Abschnitt „Grenzen“.

## 1. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | ohne Fehler |
| `npm test` (Vitest: `engine`, `edition`, `table`, `v4`) | 79 von 79 bestanden |
| `npm run build` | erfolgreich; 50 Dateien für den Offline-Modus vorbereitet (nur Warnung zur Paketgröße) |
| Playwright (`playwright.local.config.ts`, eigener Dev-Server auf Port 5199, Vorschau-Build auf 5188) | 14 von 14 bestanden |

Neue Regeltests in `tests/v4.test.ts` (24 Tests):

- **Grundlagen**
  - Standardmodule je Modus.
  - v3-Partien bleiben unverändert.
  - Module und Rollen werden ohne Regelversion 4 abgewiesen.
- **Determinismus**: Speichern und Laden mit Replay.
- **Aufträge**
  - „seit“-Baseline: Alte Erfolge zählen nicht.
  - Ein Auftrag wird nicht doppelt eingelöst.
  - Die Punkte erscheinen in der Wertung unter „Aufträge“.
- **Bauwerke**
  - Freischaltung nach Epoche.
  - Jedes Bauwerk wird nur einmal gebaut.
- **Rollen**
  - Ingenieur-Rabatt.
  - Rabattgrenze: höchstens 1 in Klassik, höchstens 2 in Strategie.
  - Händler-Kurs.
- **Beschaffung**: nur, wenn ein Bau sonst blockiert ist.
- **Entscheidungen**: Ablauf und Validierung.
- **Handel**
  - Kreislaufgeschäfte werden abgelehnt.
  - Angebotsbewertung.
- **Spannungszeitpunkte**.
- **Kompass**
  - Die Sektorbreiten (`sectorSpans`) sind proportional zu den Engine-Gewichten.
  - Der Zeiger (`sectorAngle`) landet immer im gezogenen Sektor.

Neue Browser-Tests in `tests/browser/table4.spec.ts`:

- Die Spielauswahl zeigt Spielerzahl, Schwierigkeit und Spezialisierung.
- Eine historische Entscheidung, die Aufträge und der Handel mit „Du gibst“ / „Du bekommst“.
- Ungültige Aktionen nennen den Grund, statt stumm zu scheitern.

Die bestehenden Browser-Tests wurden an die neue Spielauswahl angepasst und laufen vollständig durch:

- Klassik bis zur Wertung, Strategie über zwölf Runden
- Lernpartie
- Atlas, Präsentation, Tablet und Smartphone
- 4, 5 und 6 Tischseiten
- Regelheft
- Offline-Neuladen

## 2. Simulation: Regelversion 3 gegen 4

Befehle:

- `npm run simulate -- --rules 3 --games 600 --seed 30001`. Der Lauf reproduziert `SIMULATION-3.json` genau. Damit ist belegt, dass die Umstellung auf `balance.ts` die Regeln von v3 nicht verändert hat.
- `npm run simulate -- --rules 4 --games 1200 --seed 40001`, Ergebnis in `SIMULATION-4.json`. Die Partien verteilen sich gleichmäßig auf Klassik und Strategie mit je 4, 5 und 6 Spielern (200 Partien je Gruppe).

Alle Teilnehmer sind Bots, menschliche Partien sind nicht darunter.

| Kennzahl | v3 (600) | v4 (1.200) |
|---|---|---|
| Angenommene Geschäfte je Zug | 0,674 | 0,167 |
| Annahmequote der Angebote | 92,0 % | 92,9 % |
| Beschaffungen je Zug | 0,301 | 0,232 |
| Überlauf (verfallene Ressourcen) je Partie | 66,5 | 30,8 |
| Ø Vorrat je Delegation und Zug | 16,29 | 13,87 |
| Krisen je 100 Partien | 22,0 | 56,5 |
| Gemeinsame Niederlagen | 0 | 2 |
| Ø verschiedene Aktionsarten je Zug | 3,19 | 3,33 |
| Bot-Rechenzeit je Entscheidung | – | 0,128 ms |

Siegquoten nach Persönlichkeit (geteilte Siege anteilig):

| Bot | v3 | v4 |
|---|---|---|
| Alexander | 22,0 % | 22,2 % |
| Clara | 28,0 % | 16,7 % |
| Emil | 17,3 % | 22,2 % |
| Sofia | 17,8 % | 17,0 % |
| Helena | 14,8 % | 21,8 % |

Die Spanne der Siegquoten ist von 13,2 auf 5,5 Prozentpunkte gesunken. Claras Vorsprung aus v3 ist verschwunden. In v4 liegen Clara und Sofia jedoch rund 5 Punkte hinter den anderen.

### Ehrliche Deutung

- **Annahmequote**
  - Die Quote bleibt hoch, aber aus einem anderen Grund als in v3. Damals hat der Bot fast jedes 1:1-Angebot über einen Gegenvorschlag angenommen.
  - In v4 bewerten Bots ein Geschäft mit `stockDelta` und schlagen nur Geschäfte vor, die beiden Seiten nützen. Abgelehnte Geschäfte entstehen deshalb selten.
  - Dafür ist die Zahl der Geschäfte je Zug um drei Viertel gesunken.
  - Das Ziel aus dem Plan, eine Quote von 60 bis 75 %, wurde nicht erreicht. Ob Menschen mit weniger, dafür sinnvolleren Geschäften zufriedener sind, ist ungeprüft.
- **Überlauf**
  - Er hat sich mehr als halbiert. Er entsteht fast nur noch in Epoche 4 und 5 (31.275 von 36.920).
  - Die größten Quellen sind Forschungszentrum, Handelsvertretung und Kulturzentrum.
- **Krisen**
  - Sie sind deutlich häufiger. Das ist gewollt: Die Spannung in der Mitte der Partie soll gemeinsames Handeln nötig machen.
  - Gemeinsame Niederlagen bleiben sehr selten (2 von 1.200).
  - Ohne Spannung (`noTension`) gibt es keine Krisen, aber der Überlauf steigt auf 43,1 je Partie.
- **Beschaffung**
  - Sie ist nur noch erlaubt, wenn sonst kein Bau möglich ist.
  - Von 13.932 Beschaffungen haben aber nur 752 (5,4 %) sofort einen Bau im selben Zug möglich gemacht. Meist sparen die Bots damit für einen späteren Zug an.
  - Die Regel dämpft die Beschaffung also, macht sie aber noch nicht gezielt.

### Herkunft der Punkte (v4, alle 1.200 Partien)

| Quelle | Anteil |
|---|---|
| Projekte | 25,9 % |
| Gebäude | 20,6 % |
| Routen | 15,2 % |
| Missionen | 9,3 % |
| Entscheidungen | 8,1 % |
| Aufträge | 8,1 % |
| Preise | 6,0 % |
| Technologien | 5,4 % |
| Bauwerke | 1,4 % |

Besondere Bauwerke wurden nur 967-mal in 1.200 Partien errichtet, also weniger als eins je Partie. Für Bots sind sie offenbar zu teuer oder zu spät verfügbar.

### Siegquoten nach Rolle, Sitz und Startregion (v4)

| Rolle | Partien | Siegquote |
|---|---|---|
| Diplomat | 953 | 23,1 % |
| Ingenieur | 951 | 22,5 % |
| Wissenschaftler | 1.003 | 21,0 % |
| Unternehmer | 976 | 19,2 % |
| Ausgewogen | 172 | 18,9 % |
| Architekt | 973 | 17,4 % |
| Händler | 972 | 16,9 % |

Bei Sitz und Startregion ist die erwartete Quote je nach Spielerzahl der Partie 16,7 bis 25 %:

| Sitz | Siegquote | | Startregion | Siegquote |
|---|---|---|---|---|
| 1 | 19,4 % | | Mitte | 22,0 % |
| 2 | 20,5 % | | West | 21,3 % |
| 3 | 21,5 % | | Süd | 20,2 % |
| 4 | 19,0 % | | Ost | 18,7 % |
| 5 (nur 5–6 Sp.) | 20,2 % | | Nord | 17,7 % |
| 6 (nur 6 Sp.) | 18,0 % | | | |

Es gibt keinen auffälligen Sitzvorteil. Der Händler ist die schwächste Rolle, weil Bots in v4 seltener handeln.

### Historische Entscheidungen: Wahl der Bots

| Entscheidung | Option 1 | Option 2 | Option 3 |
|---|---|---|---|
| Der Gemeinsame Markt entsteht | Handel ausbauen 1.265 | Industrie modernisieren 4.479 | Ressourcen sparen 256 |
| Europa wächst zusammen | Infrastruktur fördern 217 | Zusammenarbeit fördern 5.325 | Ressourcen sparen 458 |
| Der Euro im Alltag | In Bildung investieren 47 | Grenzhandel stärken 5.361 | Ressourcen sparen 592 |
| Solidarität in der Schuldenkrise | Solidarität zeigen 2.640 | Eigene Mittel schonen 3.355 | – |

Bei „Europa wächst zusammen“ und „Der Euro im Alltag“ wählen Bots fast immer die zweite Option. Diese Entscheidungen sind für Bots nicht ausgewogen und müssen nachgeschärft werden (siehe ROADMAP).

## 3. Isolationsläufe

Jeder Lauf umfasst 600 Partien mit Seed 40001 und Regelversion 4. Jeweils genau eine Änderung gegenüber dem Standard.

| Lauf | Handel/Zug | Beschaffung/Zug | Überlauf/Partie | Ø Vorrat | Krisen/100 | Niederlagen | Ø Aktionsarten | Siegquoten (A, C, E, S, H) |
|---|---|---|---|---|---|---|---|---|
| **Standard (Vergleichsbasis)** | 0,168 | 0,232 | 30,3 | 13,83 | 59,0 | 1 | 3,32 | 21,5 · 16,8 · 24,6 · 14,9 · 22,0 |
| ohne Aufträge | 0,164 | 0,231 | 29,5 | 13,75 | 52,2 | 1 | 3,32 | 18,7 · 20,8 · 18,2 · 20,5 · 21,7 |
| ohne Bauwerke | 0,167 | 0,228 | 30,7 | 13,88 | 51,0 | 0 | 3,30 | 22,1 · 17,7 · 20,7 · 14,8 · 24,8 |
| ohne Rollen | 0,168 | 0,251 | 26,8 | 13,57 | 50,7 | 0 | 3,28 | 23,8 · 16,7 · 21,2 · 17,0 · 21,3 |
| ohne Entscheidungen | 0,158 | 0,237 | 40,8 | 14,88 | 79,2 | 1 | 3,16 | 24,0 · 17,2 · 19,2 · 18,2 · 21,3 |
| Variante `noTension` | 0,167 | 0,218 | 43,1 | 14,73 | 0,0 | 0 | 3,63 | 23,2 · 17,3 · 21,0 · 14,8 · 23,7 |
| Variante `procureFree` | 0,166 | 0,284 | 31,6 | 13,97 | 60,7 | 0 | 3,38 | 22,5 · 17,0 · 24,7 · 15,0 · 20,8 |
| Variante `centerPoints1` | 0,168 | 0,232 | 30,3 | 13,84 | 58,5 | 1 | 3,32 | 21,8 · 17,3 · 24,7 · 15,5 · 20,5 |
| Variante `bureaucracyMarket` | 0,167 | 0,232 | 29,9 | 13,83 | 58,2 | 0 | 3,31 | 23,2 · 16,3 · 24,8 · 14,9 · 20,8 |
| Variante `fundSoft` | 0,167 | 0,232 | 30,3 | 13,85 | 58,8 | 0 | 3,32 | 21,3 · 16,5 · 24,1 · 15,4 · 22,7 |

Was die Läufe zeigen:

- **Aufträge**: Ohne Aufträge sind die Siegquoten am ausgeglichensten. Die Aufträge verstärken bestehende Unterschiede zwischen den Bots, vor allem zugunsten von Emil.
- **Entscheidungen**: Sie wirken am stärksten auf Überlauf und Krisen. Ohne sie steigt der Überlauf um rund ein Drittel, und die Krisen nehmen deutlich zu. Sie sind damit das wirksamste Ventil der neuen Mechaniken.
- **Beschaffung**
  - Die Einschränkung senkt die Beschaffung um etwa ein Fünftel (0,284 → 0,232).
  - Züge ohne mögliches Vorhaben steigen dabei leicht, von 1,21 auf 1,39 je Partie.
- **Kleine Varianten**: `centerPoints1`, `bureaucracyMarket` und `fundSoft` verändern kaum etwas. Sie wurden deshalb nicht als Standard übernommen.

### Strategiemodus und optionale Module

Jeder Lauf umfasst 600 Partien, nur Strategie mit 4, 5 und 6 Spielern (je 200).

| Lauf | Handel/Zug | Beschaffung/Zug | Überlauf/Partie | Ø Vorrat | Krisen/100 | Niederlagen | Ø Aktionsarten | Siegquoten (A, C, E, S, H) |
|---|---|---|---|---|---|---|---|---|
| Strategie, Standard | 0,172 | 0,152 | 55,4 | 14,69 | 111,7 | 3 | 3,78 | 20,3 · 16,8 · 26,9 · 15,6 · 19,8 |
| Strategie + dynamischer Markt, Regionen, Aufholrabatt | 0,175 | 0,149 | 57,7 | 14,81 | 109,0 | 3 | 3,90 | 21,8 · 15,3 · 25,2 · 17,7 · 19,5 |

Was die Läufe zeigen:

- Die drei optionalen Module erhöhen die Vielfalt der Züge leicht (3,78 → 3,90 Aktionsarten).
- Sonst verändern sie wenig. Emils Vorsprung im Strategiemodus beheben sie nicht, er sinkt nur von 26,9 auf 25,2 %.
- Deshalb bleiben die Module standardmäßig aus und sind nur unter „Erweiterte Einstellungen“ wählbar.
- Der Strategiemodus hat mehr Überlauf und mehr Krisen als die Klassik. Er braucht vor einer stabilen Version eine eigene Feinabstimmung.

## 4. Sichtprüfung

Screenshots der Browser-Tests liegen in [`bilder-4.0/`](bilder-4.0/). Neu in 4.0 sind:

- [40 Spielauswahl](bilder-4.0/40-spielauswahl.png)
- [41 Historische Entscheidung](bilder-4.0/41-historische-entscheidung.png)
- [42 Öffentliche Aufträge](bilder-4.0/42-auftraege.png)
- [43 Handelsfenster](bilder-4.0/43-handelsfenster.png)
- [44 Besondere Bauwerke](bilder-4.0/44-bauwerke.png)

Die Bilder 01–29 zeigen dieselben Ansichten wie in `bilder-3.0/` mit dem Stand von 4.0. Sie wurden vom Entwickler-Assistenten angesehen; die Kontrastprobleme im Handelsfenster, bei den Entscheidungen und in der Endwertung wurden danach behoben.

## 5. Grenzen

- **Keine menschlichen Spieltests.** Alle Balancewerte stammen aus Bot-Partien. Bots spielen anders als Menschen, vor allem beim Handel.
- **Keine Messungen auf echten Geräten.**
  - Bildrate, Speicher und Akkuverbrauch auf Smartphone, Tablet oder schwachen Laptops wurden nicht gemessen.
  - Die Grafikstufen „Niedrig / Mittel / Hoch“ sind eingebaut, ihr Nutzen ist aber nicht gemessen.
- **Bekannte Ungleichgewichte**
  - Emil gewinnt im Strategiemodus zu oft.
  - Händler und Architekt liegen unter dem Durchschnitt.
  - Bei zwei Entscheidungen gibt es eine dominante Option.
  - Beschaffungen machen selten sofort einen Bau möglich.
- **Nicht umgesetzt** (siehe ROADMAP):
  - Verträge und die Bank mit Mengenbegrenzung
  - inkrementeller Szenenaufbau mit Animationswarteschlange
  - 3D-Miniaturen der Bauwerke
  - Zeitleiste und Auftragskarten auf dem Tisch
  - größere Tableaus
  - Flüsse und weitere Wahrzeichen
  - Wiederherstellung nach WebGL-Kontextverlust
  - neues Tutorial mit den acht Schritten aus der Spezifikation
- **Kamera**: Die Kamera steht etwa 10 % näher, nicht 30 % wie geplant.
- **Online-Mehrspieler** bleibt „In Entwicklung“.
