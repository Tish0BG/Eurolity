# Weiterentwicklung

Stand: EUROLITY 2.0.0-beta.1 (Regelversion 2, Diorama-Darstellung).

## Inhalte

- **Endgültige Epochen und Fragen**
  - Heute stehen in den fünf Epochen Testinhalte: 38 Fragen aus EUROPA 4.0, verteilt auf 6–10 Fragen je Epoche.
  - Die endgültigen Inhalte werden im Format aus [docs/INHALTE-LIEFERN.md](docs/INHALTE-LIEFERN.md) geliefert.
  - Empfohlen sind mindestens 10 Fragen je Epoche, damit sich bei 6 Delegationen über mehrere Partien weniger wiederholt.
- **Antworten mischen**
  - Bei den Testfragen steht die richtige Antwort oft an zweiter Stelle.
  - Die endgültigen Inhalte sollten die Position verteilen, oder die Engine mischt die Antworten mit dem Spiel-Seed.
- **Freischaltung der Sehenswürdigkeiten**
  - 61 von 65 Sehenswürdigkeiten sind schon in Epoche 1 verfügbar, weil die meisten Bauwerke vor 1956 fertig waren.
  - Ist eine stärkere Staffelung über die Epochen gewünscht, braucht es eine spielerische Freischaltung, etwa „ab Epoche n förderbar“. Sie muss getrennt vom Baujahr dokumentiert werden.
- **`mapChanges` je Epoche:** Das Feld ist vorgesehen, hat aber noch keine Wirkung.

## Balance

- **Startstädte**
  - Die Siegquote schwankt je nach Startstadt deutlich, wenn die Startstädte zufällig verteilt werden.
  - Zentrale Städte mit vielen Nachbarn schneiden schwächer ab.
  - Zahlen im [Testbericht](docs/TESTBERICHT-EUROLITY.md).
  - Mögliche Ausgleiche: ein kleiner Startbonus für umkämpfte Städte oder eine Startwahl mit Vorschlägen.
- **Menschliche Spieltests:** Die Balance beruht bisher nur auf Bot-Simulationen. Eine Vorlage für Spieltests liegt in [docs/SPIELTEST-PROTOKOLL.md](docs/SPIELTEST-PROTOKOLL.md).

## Bedienung und Darstellung

- **Barrierefreiheit:** Die Tastaturbedienung reicht für Fragen (Tasten 1–4) und Dialoge. Auf der 3D-Karte wird per Maus oder Touch gewählt. Eine Auswahl der Ziele per Tastatur fehlt noch.
- **2D-Karte:** Zoomen und Verschieben sind möglich. Die Kamera folgt aber nicht automatisch den Ereignissen.
- **Animationen**
  - Vorhanden sind:
    - Straßenbau vom Start zum Ziel, gestaffelter Siedlungsbau, Bauwachstum bei Ausbau und Gebäuden
    - Leuchten bei Sehenswürdigkeiten, Erschütterung bei Sabotage
    - fliegende Ressourcen bei Einnahmen und Raub
    - Autos auf Landstraßen (nicht in der Grafikstufe niedrig)
    - 3D-Kompass mit Trägheit und Ratschenklicks
    - Kamerafahrt zum Spielende vor der Rangliste
  - Noch nicht umgesetzt:
    - Fabrikrauch, Wolkenschatten, Fähren in Bewegung
    - Flugweg der Ressourcen beim Handel
    - eigene Bausequenzen je Gebäudetyp (heute ein gemeinsames Wachstum)
- **Darstellung, noch offen**
  - Die Modelle sind stilisierte Miniaturen aus Grundkörpern, keine detaillierten 3D-Modelle.
  - Umkämpfte Felder zeigen eine neutrale Kontur statt getrennter Konturen je Delegation.
  - Archiv und Regelheft sind nicht als illustriertes Buch mit Blätteranimation gestaltet.
  - Das Logo wurde nicht neu entworfen.
  - Lichtstimmungen (Abendsonne, Abend) fehlen.
- **Mehr Browser-Abdeckung:** Raub- und Sabotage-Meldungen sind nur in Regeltests (Vitest) geprüft, nicht in einem Browser-Test. Die Kamerafahrt der Siegerehrung wurde nicht in einem Bildschirmfoto geprüft.
- **Smartphone:** spielbar im Hochformat. Auf sehr kleinen Bildschirmen verdecken Dialoge die Karte.

## Technik

- **Online-Mehrspieler:** im Hauptmenü als „In Entwicklung“ gekennzeichnet. Die Engine ist dafür vorbereitet (reine Funktionen, serialisierbare Aktionen). Server, Lobby und Synchronisierung fehlen.
- **Bots im Web Worker:** Die Bots rechnen heute im Hauptthread. Bei schwacher Hardware könnten sie in einen Worker verlegt werden.
- **Wiederholung:** Eine Partie lässt sich aus den gespeicherten Aktionen nachspielen. Eine Ansicht dafür fehlt noch.
