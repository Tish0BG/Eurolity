# Änderungen

## 1.0.1 (9. Dezember 2026)

- **Europakompass am Tisch:** Wer dreht, steht wieder direkt über dem Kompass – jetzt als Beschriftung über dem Bild, die mit der Kamera mitwandert, statt als Fläche im Raum. Sie kann deshalb nicht mehr in die Kartenplatte ragen oder flackern. Nach dem Stillstand zeigt sie das Ergebnis.
- **Sehenswürdigkeiten:** neue Übersicht mit Größen-Kacheln (zugleich Filter, mit Anzahl und Punkten), Länderverzeichnis als Seitenleiste mit Anzahl je Land, das beim Blättern mitläuft, Spezialisierung der Hauptstadt mit Symbol, Karten mit Farbkante je Größe, Detailansicht mit 3D-Modell, Kosten, Voraussetzung und Verfügbarkeit als Kacheln, Suche mit Löschen-Knopf und leerem Zustand. Auf dem Telefon bleiben Suche und Länderleiste oben stehen.
- **Fehler behoben:** „1 richtige Antworten“ in der Wertung, „1 Bauwerke · 1 Länder“ in der Suche, heller Kasten hinter dem 3D-Modell im Archiv.

## 1.0.0 – offizielle Version (8. Dezember 2026)

Regelversion 4. Spielstände der Entwicklungsstände (Regelversion 3 und älter) werden erkannt und nur zum Export angeboten.

**Regeln und Balance**
- Zweite Runde einer Epoche: Jede Siedlung zahlt nur ihre Spezialisierung (+1/+2, Stadt +1 mehr), nicht mehr zusätzlich 1 Kapital, 1 Industrie und 1 Wissen.
- Aufholregel: Raub und Sabotage zielen nur auf Delegationen mit mindestens so vielen Europapunkten.
- Simulation (1.200 Partien, Seed 50001): Sieger Ø 26,3 EP (vorher 65,3), Abstand zum Zweiten Ø 4,2 EP (vorher 16,2), Streuung der Startstädte 10,0 Prozentpunkte (vorher 13,6).
- Alle Zahlen in Texten, Tutorial und Regelheft kommen aus `BALANCE`.

**Spielablauf in der Oberfläche**
- Handeln und Investieren sind nur im eigenen Zug möglich; offene Fenster schließen sich, wenn der Zug endet. Die Engine lehnt Aktionen ab, die nicht von der Delegation am Zug kommen.
- Der Knopf „Spielregeln“ im Dock entfällt; Spielregeln und Pause stehen im Menü oben rechts.
- In der Geschichtsfrage entfallen die kleinen Zeilen „Richtige Antwort: …“ und „Richtig: …“; die Farbmarken an den Antworten zeigen, wer richtig lag.
- Fremder Kompass am Tisch: Die schwebende Tafel, die in die Karte ragte, ist entfernt. Eine Einblendung oben zeigt „X dreht“ und danach das Ergebnis. Kamerawechsel durch eine sich ändernde Dockhöhe werden während Kamerafahrten zurückgehalten.

**Meldungen, Klang, Bewegung**
- Zugbeginn, Fragenankündigung, zweite Runde, Aussetzen, Bauwerke und Boni erscheinen als Karte in der Bildmitte mit Porträt oder Symbol, Fortschrittsleiste und eigenem Klang.
- Uhr der Geschichtsfrage: Tick/Tack je Sekunde, in den letzten 5 Sekunden schneller und heller, Signal bei Zeitablauf.
- Klang: gemeinsamer Bus mit Kompressor und Hall, neue Signale für Zugbeginn, Frage, Bau, Stadt, Handel, Raub, Sabotage, Kompass, Epoche und Spielende.
- Ressourcen und Punkte springen kurz bei Änderung; die Karte der aktiven Delegation leuchtet; „Zug beenden“ pulsiert im eigenen Zug.
- Alle Bewegungen folgen „Bewegungen reduzieren“ und der Systemeinstellung.

**Gestaltung**
- Schriften: Fraunces (Überschriften) und Inter (Text), statt Cormorant Garamond. Keine Schrift in der Oberfläche unter 11 px, Ziffern mit fester Breite.
- Neue Gestaltungsschicht: Kopfleiste mit Messinglinie und Porträt der Delegation am Zug, Spielerkarten mit Farbstreifen und „am Zug“, Dock und Fenster mit einheitlichem Glas, Meldungen mit Farbleiste, Fokusringe und dunkle Bildlaufleisten.
- Symbole der Kompassfelder in der Oberfläche als Vektor-Icons statt Schriftzeichen.
- Geschichte entdecken → Sehenswürdigkeiten: nach Ländern (alphabetisch) mit Hauptstadt und Spezialisierung, Suche, Filter nach Größe, Länderindex und aufklappbaren Karten mit 3D-Modell, Kosten, Voraussetzung und Quelle.

## Entwicklungsstände vor 1.0

- **3.2.0:** zwei Runden je Epoche, gleich große Kompassfelder, geführtes Tutorial, Regeln als PDF.
- **3.1.0:** neue Oberfläche, Online-Modus mit Raum-Code und QR-Code, Spieltisch, Smartphone und Tablet.
- **3.0 / 2.0 / 1.x:** Regelversionen 1 bis 3, siehe Git-Verlauf.
