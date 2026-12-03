# EUROPA 3.0 im Spieltest

## Regeln und Speicherstände

55 automatisierte Regelfälle prüfen die Spielregeln und die Übergänge zwischen Zügen. Dazu gehören die Erreichbarkeit aller Städte, freie Bauplätze, Lagergrenzen, die Reihenfolge der manuellen Aufstellung, die drei Brettformen, der Netzbonus, tatsächliche Kosten und Erträge, Kompassrabatte, Herausforderungen, Verhandlungsgrenzen, Beschaffung und Projektmehrheiten. Die Tests laden Originalspielstände der ersten und zweiten Ausgabe. Eine Sechserpartie lässt sich aus einem gespeicherten Zustand bis zum identischen Ergebnis fortsetzen.

## Browser und Darstellung

Elf Playwright-Szenarien prüfen den lokalen Entwicklungsstand und den gebauten Offline-Modus mit Chrome. Klassik und Strategie liefen über die reguläre Oberfläche bis zur Endwertung. Die Lernpartie umfasste Routenausbau, eine neue Vertretung, Handel und Projektbeitrag. Weitere Prüfungen galten Technologien, der Versammlung, der Eingabe per Tastatur, Speicherplätzen, Export, Import und dem Wiederladen ohne Netzverbindung. Der Produktionsbuild enthält 50 lokal zwischenspeicherbare Dateien.

Die drei Spielerzahlen wurden in der Spielauswahl eingestellt und als eigene WebGL-Bretter gestartet. Ein simulierter Verlust des WebGL-Kontexts wechselte auf die flache Karte. Der gespeicherte Spielzustand blieb dabei identisch. Der Kompass öffnete das zugehörige Kapitel. Der Querverweis führte zur Handelsseite. Alle zwölf Kapitel ließen sich bei 390 Pixeln Fensterbreite ohne seitlichen Seitenüberlauf öffnen.

## Bildschirmaufnahmen

| Thema | Aufnahmen aus der laufenden Anwendung |
|---|---|
| Einstieg und Abschluss | [Hauptmenü](bilder-3.0/01-hauptmenue-1366.png) · [Spielauswahl](bilder-3.0/02-spielauswahl.png) · [Siegpräsentation](bilder-3.0/09-endwertung.png) |
| Spieltische | [Quadrat](bilder-3.0/16-brett-4.png) · [Fünfeck](bilder-3.0/16-brett-5.png) · [Sechseck](bilder-3.0/16-brett-6.png) |
| Miniaturen und Landschaft | [Paris](bilder-3.0/20-paris.png) · [Baltikum](bilder-3.0/21-baltikum.png) · [Alpen und Donau](bilder-3.0/22-alpen-donau.png) · [Eigene Figuren](bilder-3.0/23-eigene-figuren.png) |
| Aktionen | [Bauvorschau](bilder-3.0/07-stadt-bauvorschau.png) · [Gebäude](bilder-3.0/29-gebaeude.png) · [Handel](bilder-3.0/08-handelsfenster.png) · [Baustelle](bilder-3.0/27-baustelle.png) · [Fertiges Projekt](bilder-3.0/28-projekt-fertig.png) |
| Geschichte | [1945](bilder-3.0/19-spieltisch-1945.png) · [1989](bilder-3.0/25-spieltisch-1989.png) · [2020](bilder-3.0/26-spieltisch-2020.png) |
| Kompass und Heft | [Kompass auf dem Brett](bilder-3.0/24-europakompass.png) · [Illustrierte Regelseite](bilder-3.0/17-regelheft-kompass.png) · [Regelheft auf dem Smartphone](bilder-3.0/18-regelheft-mobil.png) |

Die erste Bildserie zeigte einen angeschnittenen vorderen Figurenplatz am Sechsertisch. Die Standardkamera berücksichtigt nun die äußeren Ecken aller Tableaus. Die Lupe macht auch dicht beieinanderliegende Orte einzeln anwählbar. Das Bild der Karte verwendet moderne Grenzen zur Orientierung. Einzelne Bauten und das Licht wechseln mit der Epoche.

## Wirtschaft mit und ohne Kompasseffekte

Je 600 vollständige Botpartien verwenden die Startwerte 30001 bis 30600. Jede Kombination aus Modus und Delegationszahl kommt hundertmal vor. Beide Läufe nutzen dieselben Aufstellungen, Schwierigkeitsgrade und Entscheidungsregeln. Im Kontrolllauf wird nach jeder Drehung der unmittelbare Gewinn zurückgenommen und für diesen Zug ein Sektor ohne weiteren Preiseffekt gesetzt. Die folgenden Entscheidungen dürfen dadurch voneinander abweichen.

| Messwert | Mit Kompass | Neutraler Vergleich |
|---|---:|---:|
| Delegationszüge | 30.000 | 30.000 |
| Handelsangebote | 21.992 | 22.203 |
| Abgeschlossene Geschäfte | 20.222 | 20.497 |
| Annahmequote inklusive Gegenvorschlägen | 92,0 % | 92,3 % |
| Markttausch | 609 | 591 |
| Gebäude einschließlich Ausbauten | 14.959 | 14.113 |
| Neue Verbindungen | 15.156 | 14.351 |
| Fertige Projekte | 2.558 | 2.479 |
| Erfüllte Ziele | 3.335 | 3.093 |
| Europapunkte gesamt | 86.908 | 83.486 |
| Ø Lagerbestand nach dem Drehen, alle vier Güter | 16,29 | 15,08 |
| Über die Lagergrenze hinaus produzierte Einheiten | 39.887 | 34.302 |
| Leere Lagerfächer nach dem Drehen | 6.283 | 6.833 |
| Züge anfangs ohne verfügbares Bau-, Forschungs-, Missions- oder Projektvorhaben | 1.778 | 2.132 |
| Züge mit mindestens zwei solchen Optionen | 24.575 | 23.707 |
| Beschaffungsaktionen | 9.027 | 10.867 |
| Beendete Züge ohne Aktion oder gelungenen Handel | 0 | 0 |
| Eintritte in den Krisenbereich | 132 | 152 |
| Gemeinsame Niederlagen | 0 | 0 |
| Gespielte Runden | 6.000 | 6.000 |
| Bot-Rechenzeit je Entscheidung, Millisekunden | 0,077 | 0,076 |

Alle 3.000 Delegationsteilnahmen verzeichneten mindestens zwei abgeschlossene Geschäfte. Mit aktivem Kompass waren zu Zugbeginn etwas mehr Güter verfügbar. Es entstanden mehr Verbindungen und Projekte. Die Delegationen nutzten die Beschaffung seltener. Die Spielmodi setzen acht beziehungsweise zwölf Runden fest. Die Simulation misst Bot-Entscheidungen und Runden. Menschliche Lese-, Überlegungs- und Verhandlungszeit ist darin nicht enthalten.

## Veränderung gegenüber EUROPA 2.0

| Messwert | 2.0 | 3.0 |
|---|---:|---:|
| Angebote je Delegationszug | 0,058 | 0,733 |
| Abschlüsse je Delegationszug | 0,058 | 0,674 |
| Marktgeschäfte je Delegationszug | 0,003 | 0,020 |
| Güter im Lager bei Zugbeginn | 34,995 | 16,286 |
| Anteil mit mindestens zwei unmittelbar legalen Vorhaben | 1,000 | 0,819 |

Die Vergleichswerte stammen aus 320 Partien der zweiten Ausgabe mit 8.622 Delegationszügen. Die zusätzliche Auswertung im damaligen Quellstand zählt tatsächliche Warenbewegungen und mögliche Vorhaben beim Zugwechsel. In 3.0 erfolgt diese Erhebung unmittelbar nach dem Kompass. Die Werte gewichten Delegationszüge gleich. Zwei legale Orte für denselben Gebäudetyp zählen als zwei Wahlmöglichkeiten.

## Verteilung der Kompassfelder

| Feld | Drehungen | Anteil | Handelsangebote | Bau und Verbindungen | Projektbeiträge |
|---|---:|---:|---:|---:|---:|
| Kapitalschub | 4.196 | 14,0 % | 3.217 | 4.258 | 1.675 |
| Industrieimpuls | 4.290 | 14,3 % | 2.815 | 5.320 | 1.481 |
| Wissensförderung | 4.337 | 14,5 % | 3.310 | 4.260 | 2.000 |
| Diplomatische Öffnung | 4.263 | 14,2 % | 3.285 | 4.233 | 1.948 |
| Handelsfenster | 4.218 | 14,1 % | 3.119 | 4.080 | 1.959 |
| Europa-Initiative | 4.333 | 14,4 % | 3.040 | 4.022 | 2.638 |
| Versorgungsengpass | 2.175 | 7,2 % | 1.618 | 1.814 | 1.044 |
| Bürokratische Verzögerung | 2.188 | 7,3 % | 1.588 | 2.128 | 994 |

Die beiden herausfordernden Felder sind seltener gewichtet. Die Regel schließt zwei Herausforderungen derselben Delegation in Folge aus. Die Häufigkeiten nach Feld beschreiben das Botverhalten in den jeweiligen Situationen.

## Entscheidungen aus den Probeläufen

In einem Vorlauf standen 1.595 Angebote in 1.800 Zügen. Bots bieten jetzt bevorzugt einen Überschuss gegen eine tatsächlich knappe Ware. Die Lagergrenze von acht und die Kosten für Gebäude blieben nach dem ersten großen Lauf bestehen. Die späte Technologie „Digitale Buchhaltung“ brachte bei bereits häufig vollen Lagern dauerhaft zwei Kapital. In der ausgelieferten Fassung kostet sie ein Wissen und eine Industrie und bringt ein Kapital je Runde. Der mittlere Vorrat sank von 16,31 auf 16,29 Güter. Der Gesamtüberlauf stieg von 39.700 auf 39.887 Einheiten. Die Änderung begrenzt den Ertrag dieser Technologie, hat aber nur geringen Einfluss auf den Gesamtüberschuss.

Die Simulation unterscheidet fünf Bot-Persönlichkeiten und die Startregion des ersten Standorts. Bei einem geteilten Sieg wird der Sieganteil aufgeteilt.

| Persönlichkeit | Teilnahmen | Anteilige Siege | Siegquote |
|---|---:|---:|---:|
| Alexander | 600 | 132,0 | 22,0 % |
| Clara | 600 | 168,0 | 28,0 % |
| Emil | 600 | 104,0 | 17,3 % |
| Helena | 600 | 89,0 | 14,8 % |
| Sofia | 600 | 107,0 | 17,8 % |

Die genauen Startregionen, Rundenzustände und Sektordaten stehen in den [Messdaten mit Kompass](SIMULATION-3.json). Für den Vergleich stehen der [neutrale Lauf](SIMULATION-3-KONTROLLE.json), der [erste Wirtschaftslauf](SIMULATION-3-ERSTLAUF.json) und der [Bericht der zweiten Ausgabe](TESTBERICHT-2.md) bereit.

## Grenzen dieser Prüfung

Getestet wurden automatisierte Browserbedienung und verschiedene Fenstergrößen. Eine beobachtete Erstpartie mit Schülerinnen und Schülern, eine Zeitmessung auf realen Mobilgeräten und Prüfungen mit Screenreadern stehen aus. Die Spielzeit und die Verständlichkeit für die Zielgruppe bleiben deshalb offene Fragen. Die Bots kooperierten häufig. Der gemeinsame Verlust ist durch Regeltests abgedeckt und trat in diesen Läufen keinmal ein.
