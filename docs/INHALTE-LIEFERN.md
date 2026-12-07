# Endgültige Epochen und Fragen liefern

EUROLITY braucht genau **5 Epochen**. Jede Epoche ist eine JSON-Datei in `src/content/epochs/`, von `epoch-01.json` bis `epoch-05.json`.

Seit Version 3.0 sind alle fünf Epochen endgültig (`"status": "final"`). Seit Version 3.2 hat jede Epoche **12 Fragen** (zusammen 60): 40 aus den gelieferten Inhalten (6, 6, 10, 10, 8) und 20 ergänzte (siehe unten). Neue oder geänderte Dateien ersetzen die heutigen einfach; Programmcode muss dafür nicht geändert werden. Eine Epoche mit `"status": "test"` zeigt im Spiel das Abzeichen „Testinhalt“.

Die drei falschen Antworten je Frage wurden ergänzt, die richtige Antwort steht so in den gelieferten Inhalten. Die falschen Antworten sollten fachlich gegengelesen werden.

## Aufbau einer Epoche

```json
{
  "id": "epoch-01",
  "status": "final",
  "title": "Wiederaufbau und erste Gemeinschaften",
  "period": { "from": 1945, "to": 1956, "label": "1945–1956" },
  "intro": "Zwei bis drei Sätze, die beim Epochenwechsel angezeigt werden.",
  "illustration": "epoch-1",
  "archive": [ … ],
  "sources": ["https://…"],
  "questions": [ … ],
  "mapChanges": []
}
```

| Feld | Bedeutung |
|---|---|
| `id` | `epoch-01` bis `epoch-05`, passend zum Dateinamen |
| `status` | `"final"` für geprüfte Inhalte; ohne `"final"` zeigt das Spiel das Abzeichen „Testinhalt“ |
| `title` | Titel der Epoche, kurz |
| `period` | Anfangs- und Endjahr; `label` wird so angezeigt |
| `intro` | Einleitung beim Epochenwechsel |
| `illustration` | Kennung der gezeichneten Szene in `src/ui/epochArt.tsx` (`epoch-1` bis `epoch-5`) |
| `archive` | Archiveinträge, siehe unten |
| `sources` | Liste aller verwendeten Quellen-URLs |
| `questions` | mindestens 6 Fragen, empfohlen 10 oder mehr |
| `mapChanges` | vorerst leer lassen; Kartenänderungen je Epoche sind noch nicht umgesetzt |

## Archiveintrag

```json
{
  "id": "epoch-01-archiv-01",
  "year": 1950,
  "date": "9. Mai 1950",
  "title": "Die Schuman-Erklärung",
  "text": "Zwei bis vier Sätze in eigenen Worten.",
  "source": "https://…"
}
```

## Frage

```json
{
  "id": "epoch-01-question-01",
  "epochId": "epoch-01",
  "status": "final",
  "question": "Was wollte Robert Schuman 1950 gemeinsam verwalten lassen?",
  "answers": ["Kohle und Stahl", "Eisenbahnen", "Häfen", "Banken"],
  "correctAnswerIndex": 0,
  "explanation": "Ein bis zwei Sätze, die nach der Auflösung erscheinen.",
  "archiveEntryId": "epoch-01-archiv-02",
  "source": "https://…",
  "difficulty": "Leicht",
  "year": 1950
}
```

Regeln für Fragen:
- **Antworten:** genau 4, alle verschieden. `correctAnswerIndex` zählt ab 0. Das Spiel mischt die Antworten in jeder Partie mit dem Seed der Partie; die Reihenfolge in der Datei spielt deshalb keine Rolle.
- **Auswahl:** Jeder Zug zieht zufällig eine noch nicht gestellte Frage der laufenden Epoche.
- **Länge:** Die Fragezeit beträgt immer 30 Sekunden ab dem Aufdecken. Frage und Antworten sollten in etwa 15 Sekunden lesbar sein.
- **`year`:** das Jahr, auf das sich die Frage bezieht (optional, nur zur Anzeige). Es muss nicht im Zeitraum der Epoche liegen, weil sich die Epochen thematisch überschneiden – etwa der Mauerbau 1961 als Vorgeschichte in Epoche 3.
- **`archiveEntryId`:** verweist auf einen Archiveintrag derselben Epoche oder ist `null`.
- **Wiederholungen:** Innerhalb einer Partie wiederholt sich keine Frage, solange die Epoche genug Fragen hat. Jede Epoche hat 2 Runden; mit 6 Delegationen braucht sie deshalb 12 Fragen, eine je Zug.

## Prüfen

```sh
npm test
```

`validateContent` in `src/content/index.ts` meldet verständliche Fehler, zum Beispiel:
- weniger als 12 Fragen (`MIN_QUESTIONS_PER_EPOCH`)
- doppelte IDs
- falsche Antwortzahl
- fehlende Archiveinträge

## Sehenswürdigkeiten und Epochen

Eine Sehenswürdigkeit wird verfügbar, wenn `year <= period.to` der laufenden Epoche ist. Ändern sich die Epochengrenzen, ändert sich damit auch, ab wann eine Sehenswürdigkeit verfügbar ist. Die Liste steht in `src/data/landmarks.ts`.

## Ergänzte Fragen (Dezember 2026) – noch von einem Menschen zu prüfen

Für zwei Runden je Epoche reichten die gelieferten 40 Fragen nicht. Claude (KI-Assistent) hat deshalb 20 Fragen ergänzt. Jede Angabe wurde mit der genannten Quelle abgeglichen (vor allem deutschsprachige Wikipedia-Artikel und die Europäische Zentralbank); Behauptungen, die sich dort nicht bestätigen ließen, wurden weggelassen. Die Fragen sind trotzdem **nicht fachlich lektoriert**. Im Feld `source` steht deshalb der Zusatz „(ergänzt Dezember 2026, von einem Menschen zu prüfen)“. Bitte Frage, richtige Antwort, die drei falschen Antworten und die Erklärung gegenlesen und den Zusatz danach entfernen.

| ID | Frage | Richtige Antwort | Quelle |
|---|---|---|---|
| `epoch-01-frage-07` | Wer stellte am 9. Mai 1950 die Schuman-Erklärung vor? | Der französische Außenminister Robert Schuman | https://de.wikipedia.org/wiki/Schuman-Plan |
| `epoch-01-frage-08` | Wer entwickelte 1950 die Idee der Europäischen Gemeinschaft für Kohle und Stahl und leitete ab 1952 ihre Hohe Behörde? | Jean Monnet | https://de.wikipedia.org/wiki/Jean_Monnet |
| `epoch-01-frage-09` | Durch welchen Vertrag wurde die Europäische Gemeinschaft für Kohle und Stahl 1951 gegründet? | Durch den Vertrag von Paris | https://de.wikipedia.org/wiki/Europäische_Gemeinschaft_für_Kohle_und_Stahl |
| `epoch-01-frage-10` | Für welchen Zeitraum wurde der Vertrag über die Europäische Gemeinschaft für Kohle und Stahl geschlossen? | Für 50 Jahre | https://de.wikipedia.org/wiki/Europäische_Gemeinschaft_für_Kohle_und_Stahl |
| `epoch-01-frage-11` | An welchem Tag wird heute der Europatag der Europäischen Union gefeiert? | Am 9. Mai | https://de.wikipedia.org/wiki/Europatag |
| `epoch-01-frage-12` | Wann wurden die Römischen Verträge unterzeichnet? | Am 25. März 1957 | https://de.wikipedia.org/wiki/Römische_Verträge |
| `epoch-02-frage-07` | Seit welchem Jahr besteht die Zollunion der Europäischen Gemeinschaft? | Seit 1968 | https://de.wikipedia.org/wiki/Europäische_Zollunion |
| `epoch-02-frage-08` | Wann wählten die Bürgerinnen und Bürger das Europäische Parlament zum ersten Mal direkt? | Im Juni 1979 | https://de.wikipedia.org/wiki/Europawahl_1979 |
| `epoch-02-frage-09` | Wo und wann wurde das Schengener Abkommen unterzeichnet? | 1985 in Schengen (Luxemburg) | https://de.wikipedia.org/wiki/Schengener_Abkommen |
| `epoch-02-frage-10` | Was ist das Erasmus-Programm, das 1987 beschlossen wurde? | Ein Austauschprogramm für Studierende in Europa | https://de.wikipedia.org/wiki/Erasmus-Programm |
| `epoch-02-frage-11` | Was legte der Fusionsvertrag von 1965 zusammen? | Die Organe der drei Gemeinschaften EGKS, EWG und Euratom, etwa ihre Kommissionen | https://de.wikipedia.org/wiki/Römische_Verträge |
| `epoch-02-frage-12` | Seit wann verwenden die Europäischen Gemeinschaften die blaue Flagge mit zwölf goldenen Sternen? | Seit 1986 | https://de.wikipedia.org/wiki/Europaflagge |
| `epoch-03-frage-11` | An welchem Tag wurde die deutsche Wiedervereinigung vollzogen? | Am 3. Oktober 1990 | https://de.wikipedia.org/wiki/Deutsche_Wiedervereinigung |
| `epoch-03-frage-12` | Wann trat der Vertrag von Maastricht in Kraft? | Am 1. November 1993 | https://de.wikipedia.org/wiki/Vertrag_von_Maastricht |
| `epoch-04-frage-11` | Welche drei Länder traten 1995 der Europäischen Union bei? | Österreich, Finnland und Schweden | https://de.wikipedia.org/wiki/Erweiterung_der_Europäischen_Union |
| `epoch-04-frage-12` | Seit wann gibt es Euro-Banknoten und -Münzen als Bargeld? | Seit dem 1. Januar 2002 | https://www.ecb.europa.eu/euro/changeover/2002/html/index.en.html |
| `epoch-05-frage-09` | Wann fand im Vereinigten Königreich die Volksabstimmung über den Austritt aus der EU statt? | Am 23. Juni 2016 | https://de.wikipedia.org/wiki/EU-Austritt_des_Vereinigten_Königreichs |
| `epoch-05-frage-10` | Wie viele Abstimmende stimmten 2016 für den Austritt des Vereinigten Königreichs aus der EU? | Rund 52 Prozent | https://de.wikipedia.org/wiki/EU-Austritt_des_Vereinigten_Königreichs |
| `epoch-05-frage-11` | Was ist NextGenerationEU? | Ein Wiederaufbaufonds der EU nach der Corona-Pandemie | https://de.wikipedia.org/wiki/Wiederaufbaufonds_(EU) |
| `epoch-05-frage-12` | In welchem Jahr beschloss der Europäische Rat den Wiederaufbaufonds NextGenerationEU? | 2020 | https://de.wikipedia.org/wiki/Wiederaufbaufonds_(EU) |
