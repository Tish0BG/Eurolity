# Architektur

## Programmteile

| Bereich | Verantwortung |
|---|---|
| `src/engine/model.ts` | Typen, Ressourcen, Kosten, Punkte, Projekte, Zufallsfolge und Epochenzugriff |
| `src/engine/rules.ts` | Anfangszustand, Aktionsvalidierung, legaler Aktionsraum, Phasenübergänge, Ökonomie und Import |
| `src/engine/missions.ts` | Netzkomponenten, Missionsbedingungen, Punktquellen, Preise und Gleichstände |
| `src/engine/balance.ts` | Versionierte Spielwerte (`BALANCE_V3` eingefroren, `BALANCE_V4`) und `balanceFor(s)` |
| `src/engine/v4.ts` | Module, Hauptbuch, Aufträge, Bauwerke, Rollen, Entscheidungen, Aufholhilfe, Regionen und die gemeinsame Bewertungsfunktion `stockDelta` |
| `src/engine/bots.ts` | Wertung legaler Aktionen, begrenzte Vorausberechnung und kopflose Spielsteuerung |
| `src/data/` | Lokale Geometrie, Stadtspezialitäten, Routen, Ereignisse, Archiv und Fragen |
| `src/game/` | Zweidimensionale Brettansicht, Eingabe, Spiel-HUD, Aktionen und Phasenfenster |
| `src/rendering/` | Three.js-Szene, Kameras, Miniaturen und räumliche Bedienung |
| `src/ui/` | Hauptmenü, Konfiguration, Regelbuch, Archiv, Dialoge, Speicherplätze, Audio und Einstellungen |
| `scripts/` | Bot-Simulation und Aufbau des versionsgebundenen Offline-Cache |
| `tests/` | Vitest-Regeltests und Playwright-Szenarien |

React rendert aus dem Spielzustand und verwaltet kurzfristige Ansichtsentscheidungen. Die Engine hat keine Abhängigkeit von React, Browserzeit, Netzwerk oder DOM. Vite und TypeScript mit Strict Mode erzeugen die statische Anwendung. Brett, Archiv, Regelbuch und Speicherdialog werden bei Bedarf geladen. SVG-Pfade liegen bereits in der verwendeten Kartenprojektion vor.

## Aktionsweg

`createGame(config, seed)` erzeugt den Anfangszustand. `validateAction` liefert eine deutsche Begründung oder erlaubt die Aktion. `applyAction` validiert erneut und gibt einen neuen Zustand zurück. Der Eingabezustand bleibt unverändert. Bot-Züge und UI verwenden denselben Übergang. Produktion, Handel und Projektauflösung laufen innerhalb eines Übergangs vollständig ab.

Der Seed stammt an der Oberfläche aus dem Browser-Zufallsgenerator. Der Kern erzeugt daraus eine reproduzierbare Folge. Die Priorisierung gleichwertiger Bot-Aktionen verwendet einen stabilen Hash. Bot-Entscheidungen berücksichtigen eigene Missionen, öffentliche Netze, Bestände, Projektmarker und Punkte. Auf den höheren Stufen bewertet die Suche kurze Alternativfolgen. Auf der schweren Stufe berücksichtigt sie außerdem bevorstehende Regeländerungen und konkurrierende Infrastrukturpreise.

## Preise, Einnahmen und Regelversion

Die Engine berechnet in `actionPrice` den Grundpreis und jeden tatsächlich angewendeten Modifikator. `previewAction` führt eine gültige Aktion zur Probe auf einer Kopie aus und vergleicht Punkte, Ressourcen und Folgeertrag. Handelsangebote zeigen die bedingte Gegenleistung. `economy.ts` sammelt die Quellen jeder Produktion. Die Auszahlung speichert Herkunft, Lager davor und tatsächlichen Nettozugang, auch bei vollen Lagern. UI-Effekte verändern den Spielzustand nicht.

## Der dreidimensionale Spieltisch

React lädt die räumliche Ansicht bei Bedarf. Three.js verwaltet Geometrie, Materialien, Schatten, OrbitControls und die zwei Kameras. Ein Raycast erkennt Städte, Routen, Projektmodelle, Figurenvorräte, Kompass, Kartenstapel und Spielertableaus. Tastatur und Aktionslisten erreichen dieselben Regeln. Ein Wechsel der Ansicht sowie ein verlorener WebGL-Kontext lassen den Spielzustand intakt.

Die brettseitigen Koordinaten stammen aus derselben Projektion wie das Kartenbild. Die Zahl der Delegationen bestimmt die Grundfläche und Sitzwinkel. Farbige Stadtmodelle bestehen aus zusammengefasster Geometrie. Berge und Baumgruppen nutzen instanzierte Objekte. Der Renderer begrenzt die Pixeldichte und zeichnet Änderungen, Kamerafahrten und sichtbare Animationen. Nach dem Wiederherstellen eines Spielstands entstehen Gebäude und Baustufen aus dem gespeicherten Zustand.

Ein lokaler Web Worker berechnet den nächsten Bot-Schritt. Der Hauptthread prüft die Aktion vor ihrer Ausführung. WebGL, Kameraposition, Bewegungsdauer und Grafikqualität sind von Regelzustand und Zufallsfolge unabhängig.

## Speicherformate 1 bis 3

Alte Moduskennungen verwenden Regelversion 1. Konfigurationen der zweiten Ausgabe erhalten Version 2 und ein zusätzliches Feld für Technologien, bereits gezogene Karten, Rundennutzung, Programme und Produktionsbelege. Der Versionsprüfer rekonstruiert mit den zum Modus gehörenden Regeln und vergleicht sämtliche Zustandsfelder. Eine frühere Datei wird erst durch ausdrückliches Importieren oder Fortsetzen wieder zur aktiven Partie.

Neue Partien tragen die Regelversion 3 in ihrer Konfiguration. Der zusätzliche Tischzustand enthält den aktiven Kompasssektor, die letzte Drehung jeder Delegation, eingehende Geschäfte und die Zahl der Handelsabschlüsse. Ein Spielstand der ersten oder zweiten Ausgabe bleibt an seine ursprüngliche Wirtschaft und Karte gebunden.

Gespeichert werden Konfiguration, ursprünglicher Seed, Zufallszustand, Runde und Phase, Spielerreihenfolge, Aktionspunkte, Gebäude, Routen, Missionen, Projektmarker, offene Angebote, Abstimmungen, Fragen, Punkteverlauf und alle akzeptierten Aktionen. Datum und Kurzbeschreibung liegen im Umschlag des jeweiligen lokalen Speicherplatzes.

Beim Import begrenzt das Spiel die Dateigröße und Anzahl der Aktionen, prüft die Konfiguration und spielt jede Aktion durch die Regelprüfung. Der rekonstruierte Zustand muss zum gespeicherten Snapshot passen. Der Import ersetzt die Partie erst nach erfolgreicher Prüfung. Die Oberfläche speichert auch Zwischenphasen, sodass Neuladen einen ausstehenden Handel oder eine Einkommensphase exakt wiederherstellt.

## Späterer Mehrspielermodus

Ein Server kann die reine Engine als Autorität ausführen. Dafür werden authentifizierte Spielerzuordnung, Raum- und Sitzverwaltung, private Ansichten der Missionskarten, Sequenznummern und idempotente Aktions-IDs benötigt. Ein Server muss die handelnde Person aus der Verbindung bestimmen. Bei Wiederverbindung liefert er einen für die Person gefilterten Snapshot. In der Beta läuft die gesamte Partie lokal. Die Netzwerkfunktionen gehören zur Roadmap.


## Regelversion 4

`createGame` erzeugt neue Partien mit `version: 4` und dem zusätzlichen Feld `v4`. Alle Pfade, die früher `s.table` oder `s.version === 3` prüften, gelten für Version 3 und 4. Neue Regeln hängen an `s.version >= 4` oder an einem Modulschalter (`s.v4.modules`). Werte werden nie direkt im Code geschrieben, sondern über `balanceFor(s)` gelesen. Für Simulationen kann `setExperiment` einzelne Werte für einen Messlauf ersetzen; die Oberfläche ruft diese Funktion nie auf.

Das Hauptbuch `s.v4.ledger` protokolliert Bauten, Verbindungen, Geschäfte, Beiträge, Projekte, Technologien, Bauwerke, Aufträge und Entscheidungen mit Runde, Position in der Historie und Delegation. Aufträge mit „seit“ zählen Einträge ab der Position ihres Aufdeckens. Statistik und Endwertung lesen dieselben Daten. Das Feld ist Teil des Spielstands; `deserializeGame` rekonstruiert es durch Replay und vergleicht es mit der gespeicherten Fassung.

Handelsantworten, Bot-Angebote und Entscheidungen verwenden dieselbe Bewertung `stockDelta`: ein abnehmender Grenznutzen je Gut, abgeleitet aus den zwei nächstliegenden bezahlbaren Vorhaben der Delegation (nur öffentliche Daten). Rücktauschgeschäfte zwischen demselben Paar in derselben Runde werden abgelehnt.

Die Oberfläche bezieht Zugstatus und Aufforderung aus `turnGuide` (`src/game/guide.ts`). Ungültige Eingaben zeigen die deutsche Begründung aus `validateAction`. Der Kompass zeichnet seine Felder aus `sectorWeights(s)`; `sectorSpans` und `sectorAngle` in `tableObjects.ts` sind getestet, damit Anzeige und Ziehung übereinstimmen.

## Speicherformat 4

Version 4 ergänzt `config.rules = 4`, optional `config.modules` und `config.role`. Ältere Dateien behalten ihre Version. Eine Datei der Version 4 wird wie die älteren durch Replay geprüft.
