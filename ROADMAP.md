# Weiterentwicklung

Stand: EUROLITY 3.1.0 (Regelversion 3, Spieltisch aus Sicht der eigenen Delegation, Online-Modus).

## Inhalte

- **Fragenzahl:** Die fünf Epochen haben jetzt die gelieferten 6, 6, 10, 10 und 8 Fragen. Bei 6 Delegationen und 6 Fragen in Epoche 1 und 2 kommt dort jede Frage einmal dran; mehr Fragen je Epoche verringern Wiederholungen über mehrere Partien.
- **Falsche Antwortmöglichkeiten:** Die drei falschen Antworten je Frage wurden ergänzt (die richtige ist jeweils der gelieferte Text). Sie sollten fachlich gegengelesen werden.
- **Freischaltung der Sehenswürdigkeiten**
  - 61 von 65 Sehenswürdigkeiten sind schon in Epoche 1 verfügbar, weil die meisten Bauwerke vor 1956 fertig waren.
  - Ist eine stärkere Staffelung über die Epochen gewünscht, braucht es eine spielerische Freischaltung, etwa „ab Epoche n förderbar“. Sie muss getrennt vom Baujahr dokumentiert werden.
- **`mapChanges` je Epoche:** Das Feld ist vorgesehen, hat aber noch keine Wirkung.

## Balance

- **Startstädte**
  - Die Siegquote schwankt je Startstadt deutlich (Simulation: 5–46 % bei Städten mit mindestens 30 Starts).
  - Bots wählen Paris fast immer zuerst (Wissen +2); Wien schneidet als häufige Startstadt schwach ab.
  - Mögliche Ausgleiche: Spezialisierungen nachjustieren, ein kleiner Startbonus für umkämpfte Städte oder eine Startwahl mit Vorschlägen.
  - Zahlen im [Testbericht](docs/TESTBERICHT-EUROLITY.md).
- **Restvorrat:** Am Spielende bleiben im Mittel rund 15 Ressourcen ungenutzt. Etwas höhere Kosten für Sehenswürdigkeiten oder ein späteres Ziel für überschüssige Ressourcen könnten das ändern.
- **Sabotage:** Etwa die Hälfte der Sabotagen kostet die Siedlung (Reparatur 2 Ressourcen fehlt). Das trifft vor allem Delegationen mit leerem Vorrat.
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
    - Kompass am Spieltisch mit Kamerafahrt, Ratschenklicks, federndem Zeiger und Schild mit Name und Ergebnis
    - Bauen: Die Figur fliegt vom eigenen Vorrat bzw. vom Platz der anderen Delegation auf das Brett
    - animierte Epochenillustrationen, Zugbanner mit Porträt, schaukelnde Boote
    - Kamerafahrt zum Spielende vor der Rangliste
  - Noch nicht umgesetzt:
    - Wolkenschatten
    - Ausblend-Animation beim Schließen von Fenstern (heute nur Einblenden)
    - Flugweg der Ressourcen beim Handel
    - eigene Bausequenzen je Gebäudetyp (heute ein gemeinsames Wachstum)
- **Darstellung, noch offen**
  - Die Modelle sind stilisierte Miniaturen aus Grundkörpern, keine detaillierten 3D-Modelle. Die Figuren am Tisch sind einfache Spielsteine.
  - Die Aufsteller ganz im Norden liegen bei kleinen Fenstern teilweise unter der Delegationsleiste.
  - Die Stadtstufe nutzt bewusst das größere Modell (früher Stufe 3), damit der Ausbau auf der Karte deutlich sichtbar ist. Das kleinere Stufe-2-Modell wird nicht verwendet.
  - Die 60 Sehenswürdigkeiten-Modelle wurden in Version 3.1 nicht überarbeitet; Häuser, Gärten und Plätze der Siedlungen haben mehr Details erhalten.
  - Umkämpfte Felder zeigen eine neutrale Kontur statt getrennter Konturen je Delegation.
  - Archiv und Regelheft sind nicht als illustriertes Buch mit Blätteranimation gestaltet.
  - Das Logo wurde nicht neu entworfen.
  - Lichtstimmungen (Abendsonne, Abend) fehlen.
- **Mehr Browser-Abdeckung:** Raub- und Sabotage-Meldungen sind nur in Regeltests (Vitest) geprüft, nicht in einem Browser-Test. Die Kamerafahrt der Siegerehrung wurde nicht in einem Bildschirmfoto geprüft.
- **Smartphone und Tablet:** spielbar im Hochformat, geprüft nur mit der Gerätesimulation von Chrome (nicht auf echten Geräten, Safari auf iOS ungeprüft).
  - Auf dem Telefon zeigt die Startansicht nur das Brett; der Kompass dreht im Fenster statt am Tischrand.
  - Die Stadtnamen in Mitteleuropa überdecken sich auf dem Telefon, bis man hineinzoomt. Eine automatische Ausdünnung der Beschriftungen fehlt.
  - Dialoge verdecken die Karte, solange sie offen sind.

## Technik

- **Online-Mehrspieler:** umgesetzt mit Supabase (Gastgeber-Prinzip, siehe [ARCHITECTURE.md](ARCHITECTURE.md)). Offen:
  - Test gegen einen echten Supabase-Server (anonyme Anmeldung, Realtime-Kanal); geprüft ist bisher die Datenbank in PGlite und der Ablauf mit der lokalen Datenschicht.
  - Gastgeberwechsel, wenn der Gastgeber die Partie endgültig verlässt.
  - Automatisches Löschen alter Räume: `eurolity_cleanup()` gibt es, der tägliche Lauf per pg_cron muss von Hand eingeschaltet werden.
  - Chat oder Schnellnachrichten zwischen den Spielern.
  - Prüfung der Spielregeln auf dem Server (heute vertrauen alle dem Gastgeber-Browser).
- **Bots im Web Worker:** Die Bots rechnen heute im Hauptthread. Bei schwacher Hardware könnten sie in einen Worker verlegt werden.
- **Wiederholung:** Eine Partie lässt sich aus den gespeicherten Aktionen nachspielen. Eine Ansicht dafür fehlt noch.
