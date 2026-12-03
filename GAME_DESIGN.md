# EUROLITY – Spielregeln und Gestaltung

Alle Zahlen stehen in `src/core/balance.ts`. Regelheft, Vorschauen, Bots und Simulation lesen sie von dort, damit sie überall gleich sind.

## Überblick

- **Spieler:** 4 bis 6 Delegationen: ein Mensch und 3 bis 5 Computer-Delegationen. Es gibt nur einen Spielmodus.
- **Ablauf:** 5 Runden. Jede Runde ist eine Epoche (Testeinteilung 1945–1956, 1957–1972, 1973–1988, 1989–2004, 2005–2020). In jeder Runde ist jede Delegation genau einmal am Zug. Der Startspieler rückt jede Runde um einen Platz weiter.
- **Dauer:** höchstens 20 Minuten Spielzeit.
- **Ziel:** die meisten Europapunkte (EP). Europapunkte gibt es nur für geförderte Sehenswürdigkeiten.
- **Gleichstand:** Zuerst entscheidet die Zahl der Sehenswürdigkeiten. Sind auch diese gleich, gewinnen die Delegationen gemeinsam.

## Karte

Die Karte ist ein Hexraster aus 1.657 Feldern (Herkunft und Vereinfachungen: [MAP_SOURCES.md](MAP_SOURCES.md)):

| Gelände | Felder |
|---|---|
| Meer | 771 |
| Wald | 253 |
| Ebene | 209 |
| Küste | 176 |
| Hügelland | 159 |
| Gebirge | 89 |

Dazu kommen 18 Flüsse.

**Hauptstädte**
- 31 Hauptstädte sind spielbar. Andere Orte gibt es nicht.
- Jede Hauptstadt gehört höchstens einer Delegation.
- Bern, Athen, Sofia und Ljubljana haben mindestens zwei Gebirgsnachbarn (oder liegen selbst im Gebirge). Sie erhalten den **Gebirgsbonus** von +1 Industrie.

**Verbindungen**
- 58 vorgezeichnete Verbindungen zwischen Hauptstädten.
- 10 davon sind aufwendig, weil sie durchs Gebirge führen oder Fähren sind.
- 6 der aufwendigen Verbindungen sind Fähren.
- Mehrere Delegationen dürfen dieselbe Verbindung ausbauen. Dadurch kann niemand eingeschlossen werden.

## Spielvorbereitung

- Jede Delegation erhält 4 Kapital, 3 Industrie und 1 Wissen.
- In umgekehrter Zugreihenfolge wählt jede Delegation eine freie Starthauptstadt. Die Startsiedlung ist kostenlos.
- Zwei Startstädte dürfen nicht direkt verbunden sein.

## Ablauf eines Zuges

1. **Einnahmen**, nur zu Beginn des eigenen Zuges. Neue Gebäude liefern erst im nächsten eigenen Zug.
2. **Geschichtsfrage für alle**
   - Alle Delegationen beantworten gleichzeitig dieselbe Frage mit vier Antworten.
   - Jede richtige Antwort bringt +1 Diplomatie.
   - Die Frage endet, sobald alle geantwortet haben, spätestens nach 30 s. Liegt die Partie hinter dem Zeitplan, dauert sie kürzer, mindestens 15 s.
   - Antworten bleiben bis zur Auflösung verdeckt.
   - Computer-Delegationen wissen je nach Schwierigkeit 45, 65 oder 80 % der Antworten. Das wird aus dem Spielzufall bestimmt.
3. **Europakompass:** einmal drehen und den Effekt ausführen.
4. **Freie Aktionen:** beliebig viele, begrenzt durch Ressourcen und Zeit.
5. **Zug beenden.** Läuft die Zugzeit ab, endet der Zug automatisch.

## Einnahmen je Siedlung

| Quelle | Ertrag |
|---|---|
| Stufe | so viel Kapital wie die Stufe (1–3) |
| Grundertrag | +1 Industrie |
| Gebirgsbonus | +1 Industrie |
| Industrieanlage | +1 Industrie |
| Stufe 2 oder 3 | +1 Wissen |
| Institut | +1 Wissen |

Diplomatie gibt es nur über Fragen, den Kompass und Handel.

## Kosten

| Aktion | Kosten | Bedingung |
|---|---|---|
| Straße (normal) | 1 Kapital, 2 Industrie | schließt an eigene Siedlung oder eigene Straße an |
| Straße (aufwendig oder Fähre) | 2 Kapital, 3 Industrie | wie oben |
| Siedlung | 3 Kapital, 2 Industrie | freie Hauptstadt am Ende einer eigenen Straße |
| Stufe 2 (Stadt) | 3 Kapital, 1 Industrie, 1 Wissen | |
| Stufe 3 (Metropole) | 4 Kapital, 2 Industrie, 2 Wissen, 2 Diplomatie | |
| Industrieanlage | 2 Kapital, 1 Industrie | höchstens eine je Siedlung |
| Institut | 1 Kapital, 1 Industrie, 2 Wissen | ab Stufe 2, höchstens eines je Siedlung |
| Markt | 4 gleiche Ressourcen gegen 1 Kapital, Industrie oder Wissen | jederzeit in der Aktionsphase |

## Sehenswürdigkeiten

Jede der 31 Hauptstädte hat 1 bis 3 Sehenswürdigkeiten, zusammen 65. Jahreszahlen und Quellen stehen in [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md).

**Regeln**
- Nur Sehenswürdigkeiten in eigenen Städten können gefördert werden, jede nur einmal.
- Eine Sehenswürdigkeit wird verfügbar, sobald die laufende Epoche ihr Fertigstellungsjahr erreicht.
- Eine Förderung ist symbolisch. Sie behauptet nicht, dass das Bauwerk in dieser Epoche entstand.
- Geht eine Stadt verloren, behält die Delegation die Punkte.

| Größe | Kosten | EP | Mindeststufe |
|---|---|---|---|
| Klein | 3 Kapital, 1 Industrie, 1 Wissen, 2 Diplomatie | 2 | 1 |
| Bedeutend | 4 Kapital, 2 Industrie, 2 Wissen, 4 Diplomatie | 4 | 2 |
| Europäisches Wahrzeichen | 5 Kapital, 3 Industrie, 3 Wissen, 6 Diplomatie | 6 | 3 |

## Europakompass

Die Felder sind so groß, wie sie wahrscheinlich sind. Das Ergebnis zieht die Engine, bevor die Animation startet.

| Feld | Gewicht | Wirkung |
|---|---|---|
| Kapitalbonus | 17 | +2 Kapital |
| Industriebonus | 17 | +2 Industrie |
| Wissensbonus | 16 | +2 Wissen |
| Diplomatiebonus | 10 | +1 Diplomatie |
| Freie Wahl | 17 | 2 Kapital, Industrie oder Wissen nach Wahl |
| Ressourcenraub | 10 | Nimm einer Delegation bis zu 3 vorhandene Ressourcen deiner Wahl |
| Sabotage | 8 | Eine gegnerische Siedlung wird beschädigt |
| Aussetzen | 5 | Die Aktionsphase entfällt |

**Sabotage im Einzelnen**
- Der Besitzer zahlt sofort 3 Ressourcen zur Reparatur, bevorzugt 2 Kapital und 1 Industrie, sonst andere.
- Kann er nicht zahlen, verliert er die Siedlung samt Industrieanlage und Institut. Straßen und geförderte Sehenswürdigkeiten bleiben ihm.
- Die letzte Siedlung einer Delegation ist geschützt.
- Gibt es kein gültiges Ziel, entfällt der Effekt.

## Handel

- In der eigenen Aktionsphase kann eine Delegation anderen Delegationen Angebote machen, aufgeteilt in „Du gibst“ und „Du bekommst“.
- Die Empfänger nehmen an, lehnen ab oder machen einen einfachen Gegenvorschlag. Ketten von Gegenvorschlägen gibt es nicht.
- Computer-Delegationen bewerten Angebote nach ihrem eigenen Bedarf.

## Zeitmodell (`src/core/clock.ts`)

**Grundsatz**
- Das Gesamtbudget beträgt 20 Minuten.
- Zu Beginn jedes Zuges wird die Restzeit neu verteilt.
- Fest eingeplant sind:
  - 6 s je Epochenwechsel und 12 s für das Finale
  - 4 s für jede menschliche Kompassdrehung
  - 6 s für jeden Bot-Zug (2 s Kompass, 4 s Aktionen)
- Jede kommende Frage zählt vorsichtig mit ihrer vollen Zeit. Endet eine Frage früher, wächst die Zeit für spätere Züge.

**Wenn die Zeit knapp wird**
- Zuerst werden die Fragen kürzer, von 30 s bis auf mindestens 15 s.
- Danach wird die menschliche Aktionsphase kürzer, von höchstens 75 s bis auf mindestens 20 s.
- Ist das Gesamtbudget aufgebraucht, endet der laufende Zug und die Partie wird gewertet.

**Zielkonflikt bei 6 Delegationen**
- Die Spezifikation verlangt 30 s pro Frage, und auch während Bot-Zügen gibt es eine Frage für alle.
- Bei 6 Delegationen sind das 30 Fragen. Mit vollen 30 s ergeben sie allein 15 Minuten.
- Antwortet der Mensch langsam, kürzt das Zeitmodell die Fragezeit deshalb auf bis zu 15 s.
- Messwerte stehen in [docs/TESTBERICHT-EUROLITY.md](docs/TESTBERICHT-EUROLITY.md).

**Zeit festhalten**
- Jede Aktion trägt die seit dem letzten Ereignis verbrauchte Zeit (`ms`).
- Alle 5 s wird zusätzlich ein `tick` gespeichert.
- Neuladen setzt die Uhr deshalb nicht zurück.
- Im Pausenmenü steht die Zeit still.

## Computer-Delegationen (`src/core/bots.ts`)

**Fairness**
- Bots nutzen dieselben Regeln und Prüfungen wie der Mensch.
- Sie haben keine versteckten Ressourcen und sehen keine Antworten.

**Vorgehen**
- Sie bewerten alle gültigen Aktionen nach Ertrag bis zum Spielende.
- Ein Europapunkt entspricht dabei etwa 3,4 Ressourcen.

**Persönlichkeiten** (Alexander, Clara, Emil, Sofia, Helena)
- Sie ändern nur Gewichte: Bauen, Wissen, Handel und Aggression. Die Investitionsbereitschaft ist bei allen gleich.
- Die Gewichte liegen zwischen 0,85 und 1,15.

**Schwierigkeit**
- **Einfach:**
  - Die Startstadt wird zufälliger gewählt.
  - Bots handeln seltener.
  - Sabotageziele werden zufällig gewählt.
- **Normal und schwer:** Ab Runde 3 halten Bots Ressourcen für die beste in Kürze erreichbare Sehenswürdigkeit zurück.
- **Schwer:**
  - Die Bots schauen weiter voraus.
  - Sie richten Sabotage stärker gegen Führende.
- Dazu kommt auf jeder Stufe die Wissensquote bei Fragen.

## Bewusste Vereinfachungen

- Keine Aufträge, Missionen, Rollen, Stabilität, Abstimmungen oder Aktionspunkte.
- Online-Mehrspieler ist nicht umgesetzt und erscheint im Hauptmenü als „In Entwicklung“.
- **Bekannte Schwäche: Startstädte.** Zentrale Startstädte mit vielen Nachbarn sind etwas schwächer, weil dort mehr Konkurrenz um freie Städte herrscht (Zahlen im Testbericht).
