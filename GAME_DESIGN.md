# EUROLITY – Spielregeln und Gestaltung

Regelversion 4 (EUROLITY 1.0): wie Regelversion 3 (Europapunkte aus Siedlungen, ein gemeinsamer Ausbau, Spezialisierungen der Hauptstädte, Diplomatie nur aus richtigen Antworten und als Handelswährung), dazu zwei Änderungen für knappere Partien: In der zweiten Runde einer Epoche zahlt jede Siedlung nur ihre Spezialisierung, und Raub und Sabotage treffen nur Delegationen mit mindestens so vielen Europapunkten (Aufholregel). Spielstände der Vorabversionen lassen sich nur noch exportieren.

Alle Zahlen stehen in `src/core/balance.ts`. Regelheft, Vorschauen, Bots und Simulation lesen sie von dort, damit sie überall gleich sind.

## Überblick

- **Spieler:** 4 bis 6 Delegationen: ein Mensch und 3 bis 5 Computer-Delegationen. Es gibt nur einen Spielmodus.
- **Ablauf:** 5 Epochen mit je 2 Runden (`BALANCE.passes`). Die Epochen: 1945–1957 Die Anfänge Europas, 1958–1989 Gemeinsamer Markt und Erweiterungen, 1989–1993 Mauerfall, Wiedervereinigung und Maastricht, 1993–2026 Erweiterung der EU und Bulgariens Weg, 2016–heute Brexit und die EU heute. In jeder Runde ist jede Delegation genau einmal am Zug, in einer Epoche also zweimal. Der Startspieler rückt jede Runde um einen Platz weiter. Die obere Leiste zeigt „Epoche N von 5“ und darunter die Runde mit zwei Punkten; der Beginn der zweiten Runde wird angekündigt. Nach der zweiten Runde folgen Auswertung und Epochenkarte.
- **Dauer:** kein Zeitlimit. Eine Stoppuhr zählt die gespielte Zeit ab 00:00 hoch.
- **Ziel:** die meisten Europapunkte (EP) aus Siedlungen, Städten und geförderten Sehenswürdigkeiten.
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
- Bern, Athen, Sofia und Ljubljana haben mindestens zwei Gebirgsnachbarn (oder liegen selbst im Gebirge). In Regelversion 2 erhielten sie dafür den Gebirgsbonus; seit Regelversion 3 zählt nur die Spezialisierung (siehe unten).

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

1. **Einnahmen**, nur zu Beginn des eigenen Zuges. Neue Siedlungen liefern erst im nächsten eigenen Zug.
2. **Meldung „Du bist am Zug“** bzw. „X ist am Zug“ (etwa 1,4 s), dann die Ankündigung **„Geschichtsfrage“** (etwa 1,1 s), danach die **Geschichtsfrage für alle**
   - Die Frage wird zufällig aus der laufenden Epoche gezogen, ohne Wiederholung innerhalb der Partie. Nicht jede Frage kommt in jeder Partie vor.
   - Die vier Antworten werden je Frage aus dem Spielzufall gemischt.
   - Alle Delegationen beantworten gleichzeitig dieselbe Frage. Jede richtige Antwort bringt +1 Diplomatie – die einzige Quelle für Diplomatie.
   - Die Frage endet, sobald alle geantwortet haben, spätestens nach genau 30 s. Die Zeit läuft erst, wenn die Fragekarte aufgedeckt ist (Aktion `showQuestion`).
   - Antworten bleiben bis zur Auflösung verdeckt.
   - Computer-Delegationen wissen je nach Schwierigkeit 45, 65 oder 80 % der Antworten. Das wird aus dem Spielzufall bestimmt.
3. **Europakompass:** einmal drehen und den Effekt ausführen. Das Ergebnis erscheint erst, wenn die Scheibe stillsteht.
4. **Freie Aktionen:** beliebig viele, begrenzt nur durch Ressourcen.
5. **Zug beenden:** nur per Klick. Es gibt keine Zugzeit und kein automatisches Zugende.

## Einnahmen je Siedlung und Spezialisierungen

Jede eigene Siedlung bringt zu Beginn des eigenen Zuges in der **ersten Runde** einer Epoche 1 Kapital, 1 Industrie und 1 Wissen, dazu den Bonus ihrer Spezialisierung (+1 oder +2). In der **zweiten Runde** zahlt sie nur den Spezialisierungsbonus (`BALANCE.production.secondPassBase = false`). Der Ausbau zur Stadt erhöht den Bonus um 1. Siedlungen bringen nie Diplomatie.

Grund: Mit zwei Runden je Epoche (seit 3.2) verdoppelten sich die Einnahmen; die Partien endeten mit rund 65 EP beim Sieger und 16 EP Abstand. Mit der halben Grundproduktion in Runde 2 liegt der Sieger in der Simulation bei 26 EP, 4 EP vor dem Zweiten (siehe Testbericht).

Die Zuordnung (`src/data/cityProfiles.ts`) ist eine spielerische Vereinfachung nach dem wirtschaftlichen und kulturellen Profil der Stadt beziehungsweise ihres Landes, keine Statistik.

| Spezialisierung | Bonus +2 | Bonus +1 |
|---|---|---|
| Kapital (Finanzplätze, Häfen, Handel) | London | Amsterdam, Dublin, Lissabon, Kopenhagen, Riga, Madrid, Athen, Oslo, Chișinău |
| Industrie | Berlin, Moskau | Prag, Warschau, Budapest, Bukarest, Belgrad, Minsk, Kyjiw, Stockholm, Ljubljana |
| Wissen (Universitäten, Kultur, Institutionen) | Paris, Rom | Wien, Brüssel, Bern, Helsinki, Tallinn, Vilnius, Sofia, Zagreb |

## Europapunkte

| Quelle | EP |
|---|---|
| Startsiedlung | 0 (nach dem Ausbau zur Stadt 1) |
| Weitere Siedlung | 1 |
| Stadt (ausgebaute Siedlung) | 2 |
| Sehenswürdigkeit | 2, 4 oder 6 |

Geht eine Siedlung durch Sabotage verloren, gehen ihre Siedlungspunkte mit verloren; Punkte aus Sehenswürdigkeiten bleiben.

## Kosten

| Aktion | Kosten | Bedingung |
|---|---|---|
| Straße (normal) | 1 Kapital, 2 Industrie | schließt an eigene Siedlung oder eigene Straße an |
| Straße (aufwendig oder Fähre) | 2 Kapital, 3 Industrie | wie oben |
| Siedlung | 2 Kapital, 2 Industrie, 2 Wissen | freie Hauptstadt am Ende einer eigenen Straße |
| Ausbau zur Stadt | 2 Kapital, 2 Industrie, 3 Wissen | einmal je Siedlung; +1 EP und +1 in der Spezialisierung |

Industrieanlage, Institut und Metropole aus Regelversion 2 gibt es nicht mehr.

## Sehenswürdigkeiten

Jede der 31 Hauptstädte hat 1 bis 3 Sehenswürdigkeiten, zusammen 65. Jahreszahlen und Quellen stehen in [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md).

**Regeln**
- Nur Sehenswürdigkeiten in eigenen Städten können gefördert werden, jede nur einmal.
- Eine Sehenswürdigkeit wird verfügbar, sobald die laufende Epoche ihr Fertigstellungsjahr erreicht.
- Eine Förderung ist symbolisch. Sie behauptet nicht, dass das Bauwerk in dieser Epoche entstand.
- Geht eine Stadt verloren, behält die Delegation die Punkte der Sehenswürdigkeiten.

| Größe | Kosten | EP | Mindeststufe |
|---|---|---|---|
| Klein | 2 Kapital, 1 Industrie, 3 Wissen | 2 | Siedlung |
| Bedeutend | 3 Kapital, 2 Industrie, 4 Wissen | 4 | Stadt |
| Europäisches Wahrzeichen | 4 Kapital, 3 Industrie, 5 Wissen | 6 | Stadt |

## Europakompass

Alle sieben Felder sind gleich groß und gleich wahrscheinlich (je 1/7 ≈ 14 %). Das Ergebnis zieht die Engine, bevor die Animation startet; gezeigt wird es erst, wenn die Scheibe stillsteht (`onStop`). Bis dahin halten Computer-Delegationen an, und Meldungen zum Ergebnis warten.

| Feld | Gewicht | Wirkung |
|---|---|---|
| Kapitalbonus | 1 | +2 Kapital |
| Industriebonus | 1 | +2 Industrie |
| Wissensbonus | 1 | +2 Wissen |
| Freie Wahl | 1 | 2 Kapital, Industrie oder Wissen nach Wahl |
| Ressourcenraub | 1 | Nimm einer Delegation mit mindestens so vielen EP bis zu 3 Kapital, Industrie oder Wissen (keine Diplomatie) |
| Sabotage | 1 | Eine Siedlung einer Delegation mit mindestens so vielen EP wird beschädigt |

**Aufholregel** (`BALANCE.compass.onlyAhead`): Raub und Sabotage zielen nur auf Delegationen, die mindestens so viele Europapunkte haben wie die drehende. Wer vorne liegt, kann die Verfolger damit nicht weiter zurückwerfen.
| Aussetzen | 1 | Die Aktionsphase entfällt |

**Aussetzen:** Der Zug endet nicht sofort. Die Engine geht in die Phase `effect`; der Mensch sieht das Ergebnis und bestätigt mit „Verstanden – Zug beenden“ (Aktion `skip`), erst dann ist die nächste Delegation am Zug. Computer-Delegationen bestätigen nach einer kurzen Pause, online bestätigt der Gastgeber für abwesende Menschen nach 9 s. Setzt eine andere Delegation aus, erscheint ein Banner.

**Bis zum Ergebnis ist nichts möglich:** Solange der eigene Kompass dreht oder sein Ergebnis noch nicht gezeigt wurde, sind Bauen, Handeln, Investieren und „Zug beenden“ gesperrt, und ein Kompassbonus erscheint erst danach im Vorrat.

**Sabotage im Einzelnen**
- Der Besitzer zahlt sofort 2 Ressourcen zur Reparatur, bevorzugt 1 Kapital und 1 Industrie, sonst Kapital, Industrie oder Wissen (nie Diplomatie).
- Kann er nicht zahlen, verliert er die Siedlung und ihre Europapunkte. Straßen und Punkte aus Sehenswürdigkeiten bleiben ihm.
- Die letzte Siedlung einer Delegation ist geschützt.
- Gibt es kein gültiges Ziel, entfällt der Effekt.

## Handel und Bank

- In der eigenen Aktionsphase kann eine Delegation anderen Delegationen Angebote machen, aufgeteilt in „Du gibst“ und „Du bekommst“. Gehandelt werden nur Kapital, Industrie und Wissen.
- **Gebühr:** Wer das Angebot macht, zahlt 1 Diplomatie je erhaltener Ressource an die Bank (2 Ressourcen = 2 Diplomatie). Bei einem Gegenvorschlag zählt das endgültige „Du bekommst“. Die Diplomatie muss beim Annehmen vorhanden sein.
- Die Empfänger nehmen an, lehnen ab oder machen einen einfachen Gegenvorschlag. Ketten von Gegenvorschlägen gibt es nicht.
- Computer-Delegationen bewerten Angebote nach ihrem eigenen Bedarf und rechnen die Gebühr ein.
- **Bank:** 4 Diplomatie gegen 1 Kapital, Industrie oder Wissen – immer. Kapital, Industrie und Wissen tauscht die Bank erst ab 5 eigenen Siedlungen (Stufe egal) im Verhältnis 3:1; vorher gar nicht.

## Zeit (`src/core/clock.ts`)

- **Kein Gesamtzeitlimit, keine Zugzeit.** `clock.played` ist eine reine Stoppuhr (Anzeige `08:42`, ab einer Stunde `1:05:09`).
- **Fragezeit:** fest 30 s je Frage, gezählt in `clock.question` ab `showQuestion`. Danach meldet die Oberfläche fehlende Antworten als Option −1. Eine Antwort darf höchstens 1,5 s Übertragungsspielraum überschreiten.
- **Bewusste Bestätigung:** Epochenkarte („Epoche beginnen“) und Auswertung („Weiter“) schließen sich nicht selbst. Der Kompass dreht sich nicht von allein. Nur der Testmodus `?schnell` bestätigt automatisch.
- **Zeit festhalten:** Jede Aktion trägt die seit dem letzten Ereignis vergangene Zeit (`ms`). Alle 5 s wird ein `tick` gespeichert; Neuladen setzt die Uhr nicht zurück.
- **Pause:** Im Pausenmenü und in einem verborgenen Browser-Tab steht die Stoppuhr still.

## Computer-Delegationen (`src/core/bots.ts`)

**Fairness**
- Bots nutzen dieselben Regeln und Prüfungen wie der Mensch.
- **Tempo:** Bots handeln Schritt für Schritt wie ein Mensch: Grundabstand 1,5 s je Aktion (Einstellung „schnell“: 0,6 s), mit zufälliger Streuung von 0,85- bis 1,3-fach. Vor dem Kompass zeigt ein Hinweis „X dreht den Europakompass …“.
- Sie haben keine versteckten Ressourcen und sehen keine Antworten.

**Vorgehen**
- Sie bewerten alle gültigen Aktionen nach Ertrag bis zum Spielende.
- Ein Europapunkt entspricht dabei etwa 4,2 Ressourcen. Siedlungen zählen mit ihrem Punkt und ihrem Ertrag bis zum Spielende, der Ausbau mit Punkt und Spezialisierung.

**Persönlichkeiten** (Alexander, Clara, Emil, Sofia, Helena)
- Sie ändern nur Gewichte: Bauen, Wissen, Handel und Aggression. Die Investitionsbereitschaft ist bei allen gleich.
- Die Gewichte liegen zwischen 0,85 und 1,15.

**Schwierigkeit**
- **Einfach:**
  - Die Startstadt wird zufälliger gewählt.
  - Bots handeln seltener.
  - Sabotageziele werden zufällig gewählt.
- **Normal und schwer:** Ab Epoche 3 halten Bots Ressourcen für die beste in Kürze erreichbare Sehenswürdigkeit zurück.
- **Schwer:**
  - Die Bots schauen weiter voraus.
  - Sie richten Sabotage stärker gegen Führende.
- Dazu kommt auf jeder Stufe die Wissensquote bei Fragen.

## Bewusste Vereinfachungen

- Keine Aufträge, Missionen, Rollen, Stabilität, Abstimmungen oder Aktionspunkte.
- Online-Mehrspieler ist nicht umgesetzt und erscheint im Hauptmenü als „In Entwicklung“.
- **Bekannte Schwäche: Startstädte.** Zentrale Startstädte mit vielen Nachbarn sind etwas schwächer, weil dort mehr Konkurrenz um freie Städte herrscht (Zahlen im Testbericht).
