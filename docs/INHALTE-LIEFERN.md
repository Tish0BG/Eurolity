# Endgültige Epochen und Fragen liefern

EUROLITY braucht genau **5 Epochen**. Jede Epoche ist eine JSON-Datei in `src/content/epochs/`, von `epoch-01.json` bis `epoch-05.json`.

Seit Version 3.0 sind alle fünf Epochen endgültig (`"status": "final"`). Sie enthalten 6, 6, 10, 10 und 8 Fragen aus den gelieferten Inhalten. Neue oder geänderte Dateien ersetzen die heutigen einfach; Programmcode muss dafür nicht geändert werden. Eine Epoche mit `"status": "test"` zeigt im Spiel das Abzeichen „Testinhalt“.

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
- **Wiederholungen:** Innerhalb einer Partie wiederholt sich keine Frage, solange die Epoche genug Fragen hat. Mit 6 Delegationen braucht eine Epoche 6 Fragen, eine je Zug.

## Prüfen

```sh
npm test
```

`validateContent` in `src/content/index.ts` meldet verständliche Fehler, zum Beispiel:
- weniger als 6 Fragen
- doppelte IDs
- falsche Antwortzahl
- fehlende Archiveinträge

## Sehenswürdigkeiten und Epochen

Eine Sehenswürdigkeit wird verfügbar, wenn `year <= period.to` der laufenden Epoche ist. Ändern sich die Epochengrenzen, ändert sich damit auch, ab wann eine Sehenswürdigkeit verfügbar ist. Die Liste steht in `src/data/landmarks.ts`.
