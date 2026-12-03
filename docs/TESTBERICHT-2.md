# Prüfung von EUROPA 2.0

## Regeln, Kompatibilität und Produktion

39 automatisierte Regelfälle sind bestanden. Die 30 ursprünglichen Fälle prüfen unter anderem Inventargrenzen, freie Plätze, Handel, Projekte, Missionen, gemeinsame Rettung, Niederlage, Endpreise und reproduzierbare Ergebnisse. Die neun neuen Fälle prüfen die beiden neuen Startaufstellungen, die Aktionsvorschau gegen die tatsächliche Durchführung, begrenzte Auszahlungen, kombinierte Preisänderungen, Programmabstimmungen, Ereignisdecks und Speicherstände. Ein mit dem Originalcode erzeugtes Schnellspiel aus Runde drei ließ sich unter seinen ursprünglichen Regeln bis Runde sechs fortsetzen.

Ereignis, Einnahmenphase, menschlicher Zug, Bot-Zug, ausstehendes Handelsangebot und Abstimmung wurden jeweils gespeichert, neu geladen und mit dem nächsten gültigen Schritt verglichen. Der Produktionsbuild bestand die TypeScript-Prüfung. Der Service Worker bereitete 45 lokale Anwendungsdateien einschließlich nachladbarer Ansichten für Offline-Partien vor.

## Browser und Bedienung

Sechs Playwright-Szenarien in Chrome sind bestanden. Klassik und Strategie wurden von der Spielauswahl bis zur Endwertung bedient. Zu den Prüfungen gehörten ein Erststart ohne Regelbuch, Herkunft und Beleg der Einnahmen, Status des eigenen und fremden Zuges, Ziele und Siegbedingungen, eine per Tastatur gewählte Stadt, das Bauen einer Route und einer Vertretung, ein Handelsangebot, Technologie, Versammlung, Speicherplatz, JSON-Export, beschädigter und gültiger Import sowie Fortsetzen nach Neuladen. Ein eigenes Szenario ließ Bots während eines geöffneten Regelbuchs weiterspielen.

Die geführte Lernpartie wurde in zwei Runden einschließlich Handel und Projekt durchgespielt. Der Präsentationsspielstand erreichte 1989. Der Offline-Test trennte die Netzwerkverbindung nach der ersten Installation, lud den Produktionsbuild neu und öffnete Archiv und Lernpartie.

## Sichtprüfung

15 Bildschirmaufnahmen dokumentieren die Oberfläche bei 1920 × 1080, 1366 × 768, 1280 × 800, 820 × 1180 und 390 × 844. Die Prüfung führte zu einer zweizeiligen Zuganzeige auf dem Smartphone, größeren Aktionsflächen und einer beim Scrollen erreichbaren Phasenbestätigung. Auf schmalen Geräten ist die Karte verschiebbar. Bau- und Routenaktionen haben zusätzlich eine Auswahlliste.

| Spielbereich | Aufnahmen |
|---|---|
| Einstieg | [Hauptmenü](bilder-2.0/01-hauptmenue-1366.png) · [Spielauswahl](bilder-2.0/02-spielauswahl.png) |
| Erste Runde | [Geschichte](bilder-2.0/03-ereignis.png) · [Produktion](bilder-2.0/04-einnahmen.png) · [Eigener Zug](bilder-2.0/05-eigener-zug.png) |
| Aktionen | [Routen](bilder-2.0/06-routenauswahl.png) · [Stadt und Bauvorschau](bilder-2.0/07-stadt-bauvorschau.png) · [Handel](bilder-2.0/08-handelsfenster.png) |
| Strategie und Abschluss | [Technologien](bilder-2.0/10-technologie-1920.png) · [Spielbrett](bilder-2.0/11-spielbrett-1280.png) · [Versammlung](bilder-2.0/12-abstimmung.png) · [Endwertung](bilder-2.0/09-endwertung.png) |
| Kleinere Geräte | [Präsentation auf dem Tablet](bilder-2.0/13-praesentation-tablet.png) · [Smartphone](bilder-2.0/14-smartphone.png) · [Stadtfenster auf dem Smartphone](bilder-2.0/15-stadtfenster-mobil.png) |

## Balancing

Zwei vollständige Läufe mit jeweils 320 Partien verwendeten dieselben 320 unterschiedlichen Seeds (1001–1320), alle fünf Persönlichkeiten, drei Schwierigkeitsgrade und zwei bis vier Delegationen. Je Lauf entfielen 160 Partien auf jeden Modus. Die Sitzreihenfolge und die Zahl der Gegner variieren. Geteilte Siege zählen anteilig.

| Messwert im abschließenden Lauf | Klassisch | Strategie |
|---|---:|---:|
| Beendete Partien | 160 | 160 |
| Gespielte Runden | 960 | 1.920 |
| Delegationszüge | 2.874 | 5.748 |
| Verbrauchte Aktionen | 5.748 | 11.496 |
| Mittlere Endpunkte je Delegation | 24,91 | 41,78 |

Handelszentren kosteten früher 3 Kapital und 2 Industrie für einen zusätzlichen Europapunkt. Die zweite Ausgabe verlangt 2 Kapital und 1 Industrie und belohnt den Ausbau mit zwei Punkten. Die erste Ausgabe verzeichnete 0,33 Zentren und 7,94 Routen je Delegation. Im neuen Schlusslauf waren es 2,97 Zentren und 5,47 Routen. Unterschiede im Modus- und Teilnehmermix beeinflussen diesen Vergleich. Insgesamt entstanden 1.692 neue Vertretungen, 1.818 Forschungs- und 788 Kulturzentren.

Nach dem ersten 2.0-Lauf gewichtet Emil bereits volle Lager beim Ausbau geringer, Alexander nutzt erreichbare neue Standorte stärker und Sofia priorisiert ein drittes Forschungszentrum gegen Spielende seltener. Die Spanne der Siegquoten sank von 29,2–40,9 % auf 29,8–38,5 %. Emil erreichte 33,5 %, Clara 29,8 %, Sofia 38,5 %, Helena 32,3 % und Alexander 32,8 %. Westliche erste Startstädte kamen auf 27,6 %, südliche auf 35,8 %. Die Werte sind Beobachtungen über den gesamten Teilnehmermix.

In Strategie wurden 958 Technologien erforscht. Industrielle Modernisierung kam 310-mal zum Einsatz und erzeugte 2.708 Einheiten Bruttoindustrie vor Lagergrenzen. Gemeinsame Frachtplanung sparte 219 Einheiten beim Bau. Alle 16 fiktiven Ereignisse kamen vor. Wirtschaftlicher Aufschwung steuerte 182 Einheiten Bruttoertrag bei, höhere Energiekosten verursachten 127 zusätzliche Preiseinheiten. Der Report enthält die einzelnen Häufigkeiten und vorzeichenbehafteten Preis- und Ertragseffekte.

Über beide Modi wurden 832 Projekte und 1.496 Ziele abgeschlossen. Kein Bot beendete einen Zug mit beiden ungenutzten Aktionen. 109 Übergänge führten in den Krisenbereich bei höchstens zwei Stabilität. Alle wurden rechtzeitig überwunden. Im ursprünglichen Lauf lag das Minimum bei fünf. Direkthandel kam 504-mal vor, der Banktausch 23-mal. Gegenseitig kooperierende Bots sind deshalb nur eingeschränkt repräsentativ für Gruppen, die wenig handeln oder Fonds ablehnen.

[Originalmessung](SIMULATION-1.0.json) · [Erster Lauf der zweiten Ausgabe](SIMULATION-2-ERSTLAUF.json) · [Ergebnis nach Anpassung](SIMULATION.json)

## Grenzen der Abnahme

Es standen keine menschlichen Testpersonen zur Verfügung. Leseverständnis, Spielspaß, Bedienung mit Screenreader und die Zielzeiten von 15–25 beziehungsweise 30–50 Minuten erfordern praktische Tests. Die automatisierten Browserläufe benötigten jeweils etwa sieben Sekunden für ein Szenario bis zur Endwertung bei Soforttempo und übersprangen zahlreiche optionale Züge. Sie messen technische Bedienbarkeit. Online-Mehrspieler ist als „In Entwicklung“ gekennzeichnet.
