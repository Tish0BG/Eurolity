# EUROLITY – Spielregeln und Gestaltung

Regelversion 2 (ab EUROLITY 2.0.0-beta.1): exklusive Straßen, kein Gesamtzeitlimit, feste Fragezeit.

Alle Zahlen stehen in `src/core/balance.ts`. Regelheft, Vorschauen, Bots und Simulation lesen sie von dort, damit sie überall gleich sind.

## Überblick

- **Spieler:** 4 bis 6 Delegationen: ein Mensch und 3 bis 5 Computer-Delegationen. Es gibt nur einen Spielmodus.
- **Ablauf:** 5 Runden. Jede Runde ist eine Epoche (Testeinteilung 1945–1956, 1957–1972, 1973–1988, 1989–2004, 2005–2020). In jeder Runde ist jede Delegation genau einmal am Zug. Der Startspieler rückt jede Runde um einen Platz weiter.
- **Dauer:** kein Zeitlimit. Eine Stoppuhr zählt die gespielte Zeit ab 00:00 hoch.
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
- Vorgezeichnete Verbindungen zwischen Hauptstädten; Anzahl, aufwendige Verbindungen und Fähren stehen in [MAP_SOURCES.md](MAP_SOURCES.md) (Netzprüfung).

**Straßenbesitz (Regelversion 2)**
- Jede Verbindung gehört höchstens einer Delegation (`roads: Record<Verbindung, Delegation>`). Eine fremde Straße kann weder gebaut noch benutzt werden: „Diese Straße gehört Clara.“
- Das eigene Netz (`network` in `src/core/rules.ts`) ist eine Breitensuche ab den eigenen Siedlungen, nur über eigene Straßen.
- Fremd besetzte Hauptstädte sind kein Durchgang. Man kann eine Straße bis vor sie bauen, kommt aber nicht über sie hinaus.
- Eine neue Straße muss an das Netz anschließen. Eine Siedlung darf nur in einer freien Hauptstadt im eigenen Netz entstehen: „Du benötigst eine eigene freie Verbindung zu …“.
- Geht eine Siedlung verloren, bleiben die Straßen Eigentum. Hängen sie danach an keiner eigenen Siedlung mehr, erweitern sie das Netz nicht.
- Delegationen können dadurch eingeschlossen werden. Wie oft das passiert, misst die Simulation (siehe Testbericht).

**Territorien (nur Darstellung)**
- Sichtbar gehören zu einer Delegation: das Feld jeder eigenen Siedlung (stärkster Anspruch), die Landfelder rundherum und die Landfelder entlang eigener Straßen (schwächster Anspruch).
- Bei gleich starken Ansprüchen zweier Delegationen gilt ein Feld als umstritten: neutrale Kontur, keine Füllung.
- Territorien haben keinen Einfluss auf Regeln, Einnahmen oder Wertung.

**Farben und Wappen**
- Spielerfarben: Königsblau, Tiefrot, Smaragd, Goldgelb, Violett, Türkis, jeweils zusätzlich mit Symbol.
- 12 Wappen (rein kosmetisch) erscheinen auf Profilkarten, im eigenen Tableau und in der Rangliste.

## Spielvorbereitung

- Jede Delegation erhält 4 Kapital, 3 Industrie und 1 Wissen.
- In umgekehrter Zugreihenfolge wählt jede Delegation eine freie Starthauptstadt. Die Startsiedlung ist kostenlos.
- Zwei Startstädte dürfen nicht direkt verbunden sein.

## Ablauf eines Zuges

1. **Einnahmen**, nur zu Beginn des eigenen Zuges. Neue Gebäude liefern erst im nächsten eigenen Zug.
2. **Geschichtsfrage für alle**
   - Alle Delegationen beantworten gleichzeitig dieselbe Frage mit vier Antworten.
   - Jede richtige Antwort bringt +1 Diplomatie.
   - Die Frage endet, sobald alle geantwortet haben, spätestens nach genau 30 s. Die Zeit läuft erst, wenn die Fragekarte aufgedeckt ist (Aktion `showQuestion`).
   - Antworten bleiben bis zur Auflösung verdeckt.
   - Computer-Delegationen wissen je nach Schwierigkeit 45, 65 oder 80 % der Antworten. Das wird aus dem Spielzufall bestimmt.
3. **Europakompass:** einmal drehen und den Effekt ausführen.
4. **Freie Aktionen:** beliebig viele, begrenzt nur durch Ressourcen.
5. **Zug beenden:** nur per Klick. Es gibt keine Zugzeit und kein automatisches Zugende.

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

## Zeit (`src/core/clock.ts`)

- **Kein Gesamtzeitlimit, keine Zugzeit.** `clock.played` ist eine reine Stoppuhr (Anzeige `08:42`, ab einer Stunde `1:05:09`).
- **Fragezeit:** fest 30 s je Frage, gezählt in `clock.question` ab `showQuestion`. Danach meldet die Oberfläche fehlende Antworten als Option −1. Eine Antwort darf höchstens 1,5 s Übertragungsspielraum überschreiten.
- **Bewusste Bestätigung:** Epochenkarte („Epoche beginnen“) und Auswertung („Weiter“) schließen sich nicht selbst. Der Kompass dreht sich nicht von allein. Nur der Testmodus `?schnell` bestätigt automatisch.
- **Zeit festhalten:** Jede Aktion trägt die seit dem letzten Ereignis vergangene Zeit (`ms`). Alle 5 s wird ein `tick` gespeichert; Neuladen setzt die Uhr nicht zurück.
- **Pause:** Im Pausenmenü und in einem verborgenen Browser-Tab steht die Stoppuhr still.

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
