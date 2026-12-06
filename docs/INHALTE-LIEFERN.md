# Endgültige Epochen und Fragen liefern

EUROLITY braucht genau **5 Epochen**. Jede Epoche ist eine JSON-Datei in `src/content/epochs/`, von `epoch-01.json` bis `epoch-05.json`.

Die heutigen Dateien sind Testinhalte. Daran erkennt man sie:
- Sie haben `"status": "test"`.
- Das Spiel zeigt die Abzeichen „Testinhalt“ und „Testfrage“.

Mit den gelieferten Dateien werden die heutigen einfach ersetzt. Programmcode muss dafür nicht geändert werden.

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
- **Antworten:** genau 4. `correctAnswerIndex` zählt ab 0. Das Spiel mischt die Antworten nicht; die richtige Antwort sollte deshalb nicht immer an derselben Stelle stehen.
- **Länge:** Eine Frage sollte in höchstens 15 Sekunden lesbar sein. Bei 6 Delegationen sinkt die Fragezeit auf bis zu 15 Sekunden.
- **`year`:** das Jahr, auf das sich die Frage bezieht. Es muss im Zeitraum der Epoche liegen. Das Feld ist optional, wird aber geprüft, wenn es vorhanden ist.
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
- ein Fragejahr außerhalb der Epoche

## Sehenswürdigkeiten und Epochen

Eine Sehenswürdigkeit wird verfügbar, wenn `year <= period.to` der laufenden Epoche ist. Ändern sich die Epochengrenzen, ändert sich damit auch, ab wann eine Sehenswürdigkeit verfügbar ist. Die Liste steht in `src/data/landmarks.ts`.
