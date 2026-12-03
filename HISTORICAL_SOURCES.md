# Historische Quellen

**Grundsätze**
- Historische und geografische Angaben in EUROLITY sind nicht erfunden.
- Jede Testfrage, jeder Archiveintrag und jede Sehenswürdigkeit verweist im Spiel auf ihre Quelle.
- Die Texte sind auf Deutsch eigenständig formuliert.

## Testinhalte der fünf Epochen

**Herkunft**
- Die Epochen in `src/content/epochs/` sind **Testinhalte**.
- Sie verwenden die Archivtexte und 38 Wissensfragen aus EUROPA 4.0 (`src/data/history.ts`).
- `scripts/content/convert-test-epochs.ts` überträgt sie ins neue Format.
- Die endgültigen Epochen werden später geliefert, das Format beschreibt [docs/INHALTE-LIEFERN.md](docs/INHALTE-LIEFERN.md).

**Zuordnung**
- Jede Frage liegt in der Epoche, deren Zeitraum das Jahr enthält, auf das sie sich bezieht.
- Meist steht das Jahr in der Frage, der Antwort oder der Erklärung.
- Bei Fragen ohne Jahreszahl ist das belegte Ereignisjahr im Umwandlungsskript eingetragen:

| Frage | Jahr | Begründung |
|---|---|---|
| Gründerstaaten der Montanunion | 1951 | Vertrag von Paris, 18. April 1951 |
| Abkürzung EWG | 1957 | Römische Verträge, 25. März 1957 |
| Sitz des Europäischen Parlaments | 1952 | Die Gemeinsame Versammlung der EGKS tagte ab 1952 in Straßburg |
| Europarat unabhängig von der EU | 1949 | Gründung des Europarates am 5. Mai 1949 |
| Kommission schlägt Gesetze vor | 1958 | Kommission der EWG ab 1958 |
| Rat vertritt die Mitgliedstaaten | 1958 | Rat der EWG ab 1958 |
| Aufgabe des Europäischen Rates | 1974 | Beschluss des Pariser Gipfels, Dezember 1974 |
| Vier Freiheiten des Binnenmarkts | 1993 | Binnenmarkt ab 1. Januar 1993 |
| Motive der Euro-Banknoten | 2002 | Euro-Bargeld ab 1. Januar 2002 |

**Ergebnis**
- 6, 6, 7, 10 und 9 Fragen je Epoche.
- `validateContent` prüft, dass jedes Fragejahr im Zeitraum seiner Epoche liegt. Ein Test sichert das ab.

## Zeitleiste

| Zeitraum | Geprüfte Themen | Quelle |
|---|---|---|
| 1945–1959 | Kriegsende, Schuman-Erklärung, Montanunion und Römische Verträge | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/1945-59_de) |
| 1960–1969 | Mauerbau und Zollunion | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/1960-69_de) |
| 1970–1979 | Erste Erweiterung und erste Direktwahl | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/1970-79_de) |
| 1980–1989 | Griechenland, Spanien, Portugal und Erasmus | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/1980-89_de) |
| 1985 | Unterzeichnung des Schengener Abkommens | [Rat der EU](https://www.consilium.europa.eu/de/history/?taxonomyId=6b7901c5-1094-4713-add8-3364400eee98) |
| 1989 und 1990 | Öffnung der Berliner Grenzübergänge und Wiedervereinigung | [Bundesregierung über den 9. November](https://www.bundesregierung.de/breg-de/schwerpunkte/deutsche-einheit/die-mauer-ist-offen--403858) und [über den 3. Oktober](https://www.bundesregierung.de/breg-de/schwerpunkte/deutsche-einheit/die-einheit-ist-wirklichkeit-432814) |
| 1990–1999 | Maastricht, Binnenmarkt, Erweiterung, Schengen und Euro als Buchgeld | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/1990-99_de) |
| 1999 und 2002 | Einführung des Euro und der ersten Euro-Banknoten und -Münzen | [EZB über den Euro](https://www.ecb.europa.eu/euro/intro/html/index.de.html), [Bargeldumstellung](https://www.ecb.europa.eu/euro/changeover/2002/html/index.de.html) und [Banknotenmotive](https://www.ecb.europa.eu/euro/banknotes/current/html/index.de.html) |
| 2000–2009 | Erweiterungen 2004 und 2007, Lissabon-Vertrag | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/2000-09_de) |
| Bulgarien | Beitritt, Sprache, Beteiligung und Mitgliedschaften | [Länderprofil](https://european-union.europa.eu/principles-countries-history/eu-countries/bulgaria_de) und [Amtssprachen](https://european-union.europa.eu/principles-countries-history/languages_de?prefLang=de) |
| 2010–2019 | Schuldenkrise, Kroatiens Beitritt und britisches Referendum | [Europäische Union](https://european-union.europa.eu/principles-countries-history/history-eu/2010-19_de) |
| 2019 | Vorstellung des Grünen Deals und das Ziel für 2050 | [Mitteilung der Kommission vom 11. Dezember 2019](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX%3A52019DC0640) |
| 2020 | Austritt des Vereinigten Königreichs | [Rat der EU zum Austrittsabkommen](https://www.consilium.europa.eu/de/policies/the-eu-uk-withdrawal-agreement/) |

## Institutionen

- Die Kommission entwickelt Vorschläge für die Gesetzgebung und überwacht die Anwendung des EU-Rechts. [Aufgaben der Europäischen Kommission](https://european-union.europa.eu/institutions-law-budget/institutions-and-bodies/search-all-eu-institutions-and-bodies/european-commission_de)
- Das Europäische Parlament vertritt die Bürgerinnen und Bürger. Sein offizieller Sitz ist Straßburg. [Aufgaben des Parlaments](https://european-union.europa.eu/institutions-law-budget/institutions-and-bodies/search-all-eu-institutions-and-bodies/european-parliament_de) und [Besuch im Straßburger Parlament](https://visiting.europarl.europa.eu/de/visitor-offer/strasbourg/hemicycle)
- Im Rat der EU beraten Fachministerinnen und Fachminister über Gesetze. Im Europäischen Rat entscheiden die Staats- und Regierungschefs über politische Prioritäten. [Vergleich durch den Rat](https://www.consilium.europa.eu/de/council-eu/european-council-and-council-of-the-eu-what-s-the-difference/)
- Der Europarat ist eine eigenständige internationale Organisation mit Sitz in Straßburg. [Erläuterung des Europarates](https://www.coe.int/de/web/about-us/do-not-get-confused)

## Sehenswürdigkeiten

**Zahlen**
- 65 Sehenswürdigkeiten, je Hauptstadt 1 bis 3.
- Kategorie und Kosten sind Spielregeln. Name, Ort und Jahr sind belegt.

**Wann eine Sehenswürdigkeit verfügbar wird**
- Sobald die laufende Epoche ihr Fertigstellungs- oder Eröffnungsjahr erreicht. Das gilt nach der Testeinteilung der Epochen.
- Die Förderung ist symbolisch. Sie behauptet nicht, dass die Spielenden das Bauwerk errichteten.

**Bauwerke**
- Zu jedem Bauwerk gibt es ein eigenes, vereinfachtes 3D-Modell. Es ist keine maßstabsgetreue Nachbildung.
- Neu in EUROLITY sind das Rote Rathaus (Berlin), die Sainte-Chapelle (Paris) und das Wiener Riesenrad.

| Hauptstadt | Sehenswürdigkeit | Kategorie | Jahr | ab Epoche | Quelle |
|---|---|---|---|---|---|
| London | Tower Bridge | klein (2 EP) | eröffnet 1894 | 1 | [Quelle](https://de.wikipedia.org/wiki/Tower%20Bridge) |
| London | Palast von Westminster | Wahrzeichen (6 EP) | Neubau 1840–1870 | 1 | [Quelle](https://whc.unesco.org/en/list/426/) |
| Dublin | Old Library im Trinity College | klein (2 EP) | fertig 1732 | 1 | [Quelle](https://de.wikipedia.org/wiki/Trinity%20College%20(Dublin)) |
| Dublin | Custom House | bedeutend (4 EP) | fertig 1791 | 1 | [Quelle](https://de.wikipedia.org/wiki/Custom%20House%20(Dublin)) |
| Paris | Sainte-Chapelle | klein (2 EP) | geweiht 1248 | 1 | [Quelle](https://de.wikipedia.org/wiki/Sainte-Chapelle) |
| Paris | Louvre | bedeutend (4 EP) | Museum seit 1793 | 1 | [Quelle](https://de.wikipedia.org/wiki/Louvre) |
| Paris | Eiffelturm | Wahrzeichen (6 EP) | eröffnet 1889 | 1 | [Quelle](https://de.wikipedia.org/wiki/Eiffelturm) |
| Brüssel | Atomium | bedeutend (4 EP) | eröffnet 1958 | 2 | [Quelle](https://www.atomium.be/) |
| Brüssel | Rathaus am Grand-Place | klein (2 EP) | Turm fertig 1455 | 1 | [Quelle](https://whc.unesco.org/en/list/857/) |
| Amsterdam | Rijksmuseum | bedeutend (4 EP) | eröffnet 1885 | 1 | [Quelle](https://de.wikipedia.org/wiki/Rijksmuseum) |
| Amsterdam | Königlicher Palast | klein (2 EP) | fertig 1665 | 1 | [Quelle](https://de.wikipedia.org/wiki/K%C3%B6niglicher%20Palast%20(Amsterdam)) |
| Berlin | Brandenburger Tor | Wahrzeichen (6 EP) | fertig 1791 | 1 | [Quelle](https://de.wikipedia.org/wiki/Brandenburger%20Tor) |
| Berlin | Rotes Rathaus | klein (2 EP) | fertig 1869 | 1 | [Quelle](https://de.wikipedia.org/wiki/Rotes%20Rathaus) |
| Berlin | Berliner Fernsehturm | klein (2 EP) | eröffnet 1969 | 2 | [Quelle](https://de.wikipedia.org/wiki/Berliner%20Fernsehturm) |
| Bern | Zytglogge | klein (2 EP) | um 1220 | 1 | [Quelle](https://whc.unesco.org/en/list/267/) |
| Bern | Bundeshaus | bedeutend (4 EP) | fertig 1902 | 1 | [Quelle](https://de.wikipedia.org/wiki/Bundeshaus%20(Bern)) |
| Wien | Wiener Riesenrad | klein (2 EP) | eröffnet 1897 | 1 | [Quelle](https://de.wikipedia.org/wiki/Wiener%20Riesenrad) |
| Wien | Stephansdom | bedeutend (4 EP) | Südturm fertig 1433 | 1 | [Quelle](https://de.wikipedia.org/wiki/Stephansdom%20(Wien)) |
| Wien | Schloss Schönbrunn | Wahrzeichen (6 EP) | Umbau 1743–1763 | 1 | [Quelle](https://whc.unesco.org/en/list/786/) |
| Prag | Karlsbrücke | klein (2 EP) | Baubeginn 1357 | 1 | [Quelle](https://de.wikipedia.org/wiki/Karlsbr%C3%BCcke) |
| Prag | Prager Burg | Wahrzeichen (6 EP) | gegründet im 9. Jh. | 1 | [Quelle](https://whc.unesco.org/en/list/616/) |
| Warschau | Kulturpalast | bedeutend (4 EP) | eröffnet 1955 | 1 | [Quelle](https://de.wikipedia.org/wiki/Kulturpalast%20(Warschau)) |
| Warschau | Sigismundsäule | klein (2 EP) | errichtet 1644 | 1 | [Quelle](https://de.wikipedia.org/wiki/Sigismunds%C3%A4ule) |
| Budapest | Parlamentsgebäude | bedeutend (4 EP) | fertig 1904 | 1 | [Quelle](https://de.wikipedia.org/wiki/Parlamentsgeb%C3%A4ude%20(Budapest)) |
| Budapest | Kettenbrücke | klein (2 EP) | eröffnet 1849 | 1 | [Quelle](https://de.wikipedia.org/wiki/Kettenbr%C3%BCcke%20(Budapest)) |
| Rom | Kolosseum | Wahrzeichen (6 EP) | eingeweiht 80 n. Chr. | 1 | [Quelle](https://whc.unesco.org/en/list/91/) |
| Rom | Pantheon | klein (2 EP) | um 125 n. Chr. | 1 | [Quelle](https://de.wikipedia.org/wiki/Pantheon%20(Rom)) |
| Madrid | Königspalast | bedeutend (4 EP) | gebaut 1738–1755 | 1 | [Quelle](https://de.wikipedia.org/wiki/K%C3%B6nigspalast%20(Madrid)) |
| Madrid | Museo del Prado | klein (2 EP) | eröffnet 1819 | 1 | [Quelle](https://de.wikipedia.org/wiki/Museo%20del%20Prado) |
| Lissabon | Torre de Belém | klein (2 EP) | fertig um 1519 | 1 | [Quelle](https://whc.unesco.org/en/list/263/) |
| Lissabon | Hieronymus-Kloster | bedeutend (4 EP) | gebaut 1501 bis um 1601 | 1 | [Quelle](https://whc.unesco.org/en/list/263/) |
| Athen | Parthenon | Wahrzeichen (6 EP) | fertig 438 v. Chr. | 1 | [Quelle](https://whc.unesco.org/en/list/404/) |
| Athen | Odeon des Herodes Atticus | klein (2 EP) | um 161 n. Chr. | 1 | [Quelle](https://de.wikipedia.org/wiki/Odeon%20des%20Herodes%20Atticus) |
| Sofia | Alexander-Newski-Kathedrale | bedeutend (4 EP) | fertig 1912 | 1 | [Quelle](https://de.wikipedia.org/wiki/Alexander-Newski-Kathedrale%20(Sofia)) |
| Sofia | Nationaltheater Iwan Wasow | klein (2 EP) | eröffnet 1907 | 1 | [Quelle](https://de.wikipedia.org/wiki/Nationaltheater%20Iwan%20Wasow) |
| Bukarest | Rumänisches Athenäum | bedeutend (4 EP) | eröffnet 1888 | 1 | [Quelle](https://de.wikipedia.org/wiki/Rum%C3%A4nisches%20Athen%C3%A4um) |
| Bukarest | Triumphbogen | klein (2 EP) | heutige Form 1936 | 1 | [Quelle](https://de.wikipedia.org/wiki/Arcul%20de%20Triumf%20(Bukarest)) |
| Belgrad | Festung Belgrad | bedeutend (4 EP) | heutige Form im 18. Jh. | 1 | [Quelle](https://de.wikipedia.org/wiki/Belgrader%20Festung) |
| Belgrad | Haus der Nationalversammlung | klein (2 EP) | fertig 1936 | 1 | [Quelle](https://de.wikipedia.org/wiki/Haus%20der%20Nationalversammlung%20(Belgrad)) |
| Zagreb | Kathedrale von Zagreb | bedeutend (4 EP) | neugotisch 1902 | 1 | [Quelle](https://de.wikipedia.org/wiki/Kathedrale%20von%20Zagreb) |
| Zagreb | Markuskirche | klein (2 EP) | Ziegeldach 1880 | 1 | [Quelle](https://de.wikipedia.org/wiki/Markuskirche%20(Zagreb)) |
| Ljubljana | Drei Brücken | klein (2 EP) | erweitert 1932 | 1 | [Quelle](https://whc.unesco.org/en/list/1643/) |
| Ljubljana | Burg Ljubljana | bedeutend (4 EP) | erneuert nach 1511 | 1 | [Quelle](https://de.wikipedia.org/wiki/Burg%20Ljubljana) |
| Kopenhagen | Rundetaarn | klein (2 EP) | fertig 1642 | 1 | [Quelle](https://de.wikipedia.org/wiki/Rundet%C3%A5rn) |
| Kopenhagen | Schloss Christiansborg | bedeutend (4 EP) | heutiges Schloss 1928 | 1 | [Quelle](https://de.wikipedia.org/wiki/Schloss%20Christiansborg) |
| Oslo | Festung Akershus | klein (2 EP) | Baubeginn um 1299 | 1 | [Quelle](https://de.wikipedia.org/wiki/Festung%20Akershus) |
| Oslo | Oper Oslo | bedeutend (4 EP) | eröffnet 2008 | 5 | [Quelle](https://de.wikipedia.org/wiki/Opernhaus%20Oslo) |
| Stockholm | Stadthaus | bedeutend (4 EP) | fertig 1923 | 1 | [Quelle](https://de.wikipedia.org/wiki/Stockholmer%20Stadshus) |
| Stockholm | Königliches Schloss | klein (2 EP) | bezogen 1754 | 1 | [Quelle](https://de.wikipedia.org/wiki/Stockholmer%20Schloss) |
| Helsinki | Dom von Helsinki | bedeutend (4 EP) | geweiht 1852 | 1 | [Quelle](https://de.wikipedia.org/wiki/Dom%20von%20Helsinki) |
| Helsinki | Suomenlinna | klein (2 EP) | Baubeginn 1748 | 1 | [Quelle](https://whc.unesco.org/en/list/583/) |
| Tallinn | Rathaus Tallinn | klein (2 EP) | fertig 1404 | 1 | [Quelle](https://whc.unesco.org/en/list/822/) |
| Tallinn | Stadtmauer von Tallinn | bedeutend (4 EP) | ausgebaut bis ins 16. Jh. | 1 | [Quelle](https://whc.unesco.org/en/list/822/) |
| Riga | Schwarzhäupterhaus | klein (2 EP) | erwähnt 1334 | 1 | [Quelle](https://whc.unesco.org/en/list/852/) |
| Riga | Rigaer Dom | bedeutend (4 EP) | gegründet 1211 | 1 | [Quelle](https://whc.unesco.org/en/list/852/) |
| Vilnius | Gediminas-Turm | klein (2 EP) | heutiger Turm 1409 | 1 | [Quelle](https://de.wikipedia.org/wiki/Gediminas-Turm) |
| Vilnius | Kathedrale von Vilnius | bedeutend (4 EP) | Umbau ab 1783 | 1 | [Quelle](https://whc.unesco.org/en/list/541/) |
| Minsk | Nationalbibliothek | bedeutend (4 EP) | eröffnet 2006 | 5 | [Quelle](https://de.wikipedia.org/wiki/Belarussische%20Nationalbibliothek) |
| Minsk | Siegesdenkmal | klein (2 EP) | errichtet 1954 | 1 | [Quelle](https://de.wikipedia.org/wiki/Siegesplatz%20(Minsk)) |
| Kyjiw | Sophienkathedrale | bedeutend (4 EP) | gegründet im 11. Jh. | 1 | [Quelle](https://whc.unesco.org/en/list/527/) |
| Kyjiw | Kiewer Höhlenkloster | klein (2 EP) | gegründet 1051 | 1 | [Quelle](https://whc.unesco.org/en/list/527/) |
| Moskau | Basilius-Kathedrale | Wahrzeichen (6 EP) | fertig 1561 | 1 | [Quelle](https://whc.unesco.org/en/list/545/) |
| Moskau | Bolschoi-Theater | klein (2 EP) | heutiges Haus 1856 | 1 | [Quelle](https://de.wikipedia.org/wiki/Bolschoi-Theater) |
| Chișinău | Kathedrale der Geburt Christi | bedeutend (4 EP) | fertig 1836 | 1 | [Quelle](https://de.wikipedia.org/wiki/Christi-Geburt-Kathedrale%20(Chi%C8%99in%C4%83u)) |
| Chișinău | Triumphbogen | klein (2 EP) | errichtet 1840 | 1 | [Quelle](https://de.wikipedia.org/wiki/Triumphbogen%20(Chi%C8%99in%C4%83u)) |

## Hinweise für den Unterricht

- Die Karte verwendet heutige Hauptstädte und Namen. Grenzen und Staatenwechsel während der Epochen zeigt sie nicht.
- Kosten, Einnahmen, Verbindungen, Kompass und Punkte sind Spielregeln. Sie bilden keine wirtschaftlichen oder politischen Verhältnisse ab.
- Die Epochenbilder (`public/art/era-*.webp`) sind künstlerische Illustrationen, keine historischen Fotografien.
