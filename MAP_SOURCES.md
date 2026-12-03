# Geografische Grundlage der Hexkarte

Die Karte `src/data/hexmap.json` wird von `scripts/geo/build_hexmap.py` erzeugt.

**Wiederholbarkeit**
- Das Ergebnis ist deterministisch und eingecheckt.
- Im Browser werden keine Kartendaten nachgeladen.

**Neu erzeugen**

```sh
python scripts/geo/build_hexmap.py <ordner-mit-geodaten> [--preview vorschau.png]
python3 scripts/geo/check_routes.py
```

Mit `--preview` entstehen zwei Kontrollbilder: die Feldkarte mit Straßen und Stadtzonen sowie das Höhenfeld mit den Gebirgskämmen (`…_hoehe.png`).

**Benötigte Python-Pakete:** numpy, pyshp, Pillow, pyproj und shapely.

**Koordinaten der Hauptstädte**
- Das Skript liest sie aus `src/data/board.ts` und `src/data/atlas3.ts` aus EUROPA 4.0.
- Beide Dateien liegen nur noch im Git-Tag `v4.0.0-beta.1`. Das Skript holt sie dort mit `git show`.

## Quelldaten

Alle Quelldaten stammen von Natural Earth. Natural Earth stellt seine Daten gemeinfrei bereit und erlaubt Veränderung und Weitergabe ([Nutzungsbedingungen](https://www.naturalearthdata.com/about/terms-of-use/)).

| Datei | Datensatz | Verwendung |
|---|---|---|
| `countries.json` | [Admin 0 Countries 1:50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) | Land und Meer |
| `lakes50.zip` | [Lakes 1:50m](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-lakes-reservoirs/) | große Seen als Wasser |
| `rivers10.zip` | [Rivers and Lake Centerlines 1:10m](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) | 18 Flüsse |
| `shaded.zip` | [Shaded Relief 1:50m (SR_50M)](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) | Rauheit, daraus Gebirge und Hügelland |
| `hypso.zip` | [Cross-blended Hypsometric Tints 1:50m (HYP_50M_SR_W)](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-cross-blend-hypso/) | Farbton, daraus Wald und Ebene |
| Stadtkoordinaten | [Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) | 31 Hauptstädte |

## Vorgehen

**Projektion und Raster**
- Projektion: ETRS89-LAEA Europe (EPSG 3035).
- Das Raster ist ein regelmäßiges Sechseck mit Radius 23 aus 1.657 Feldern. Die Mittelpunkte zweier Felder liegen 110 km auseinander.

**Land und Meer**
- Ein Feld ist Land, wenn mindestens 4 von 7 Messpunkten auf Land liegen und nicht in einem großen See.

**Gebirge und Hügel**
- Gemessen wird die Streuung der Reliefschattierung je Feld.
- Die rauesten 10 % der Landfelder werden Gebirge, die nächsten 18 % Hügelland.
- Das ist eine Näherung der Geländeform, keine Höhenangabe.

**Wald (Näherung)**
- Ein kräftiges, dunkles Grün in der hypsometrischen Einfärbung wird als Wald gewertet.
- Nördlich von 58,5° reicht ein schwächeres Grün (boreale Landschaft).
- Natural Earth enthält keinen Waldlayer. Die Waldfelder zeigen deshalb eine ungefähre Landschaftsprägung, keine kartierte Waldfläche.

**Küste**
- Ebene und Wald mit Meeresnachbarn werden Küste.

**Flüsse**
- Donau, Rhein, Seine, Elbe, Weichsel, Themse, Po, Dnepr, Wolga, Loire, Oder, Rhône, Tajo, Ebro, Düna, Dnister, Memel und Don.
- Ihre Linien wurden vereinfacht (Toleranz 0,12 Feldgrößen) und sind als Bänder gezeichnet.

**Verbindungen**
- Kandidaten sind die Kanten einer Delaunay-Triangulation der Hauptstädte.
- Der Weg verläuft mit A* über das Raster. Die Kosten je Feld sind:

  | Gelände | Kosten |
  |---|---|
  | Ebene, Küste | 1 |
  | Wald | 1,3 |
  | Hügelland | 1,7 |
  | Gebirge | 3,2 |
  | Meer (nur als Fähre) | 4 |

- Eine Verbindung ist aufwendig, wenn ihr Weg durchs Gebirge führt oder eine Fähre ist.
- Danach prüft das Skript das Netz nach festen Regeln (siehe „Diorama-Daten“, Abschnitt „Netzprüfung“).
- Ergebnis: 57 Verbindungen, davon 12 aufwendig. 9 der aufwendigen Verbindungen sind Fähren.

**Gebirgsbonus**
- Eine Hauptstadt mit mindestens 2 Gebirgsnachbarn oder auf einem Gebirgsfeld erhält +1 Industrie.
- Das gilt für Bern, Athen, Sofia und Ljubljana.

## Vereinfachungen und Verschiebungen

**Lage der Hauptstädte**
- Jede Hauptstadt liegt auf dem Feld, das ihrer Koordinate am nächsten ist.
- Zwei Hauptstädte müssen mindestens 2 Felder auseinanderliegen, und jede muss auf Land stehen. Wo das nicht ging, wurde die Stadt auf das nächste passende Landfeld verschoben, jeweils um ein Feld (etwa 110 km):

  | Hauptstadt | Grund |
  |---|---|
  | Dublin | Küstenfeld als Meer erkannt |
  | Amsterdam | Küstenfeld als Meer erkannt |
  | Lissabon | Küstenfeld als Meer erkannt |
  | Stockholm | Küstenfeld als Meer erkannt |
  | Tallinn | Küstenfeld als Meer erkannt, außerdem direkt neben Helsinki |

**Auswahl**
- Die Auswahl umfasst 31 heutige Hauptstädte.
- Bratislava ist nicht spielbar. Es liegt nur rund 55 km von Wien entfernt, also näher als ein Feldabstand. Mit dem Mindestabstand von 2 Feldern hätte Bratislava weit verschoben werden müssen.

**Namen und Grenzen**
- Es gelten heutige Namen und Hauptstädte.
- Historische Grenzen und Staatenwechsel während der fünf Epochen bildet die Karte nicht ab.

**Verbindungen**
- Die Verbindungen sind Spielwege. Sie sind keine historischen oder heutigen Verkehrswege.

## Diorama-Daten

Für die Diorama-Darstellung erzeugt `scripts/geo/build_hexmap.py` zusätzliche Felder in `hexmap.json`. Alle bisherigen Felder bleiben erhalten und behalten ihre Bedeutung.

**Einheiten**
- Lage: Feldgrößen wie `hexCenter` (Mittelpunkt bis Ecke = 1, etwa 63,5 km), x nach Osten, y nach Süden.
- Höhe: Meter über dem Meer. Es ist eine Näherung, keine gemessene Höhe.

| Feld | Inhalt |
|---|---|
| `h` | Höhe der Feldmitte, je Feld in derselben Reihenfolge wie `tiles` |
| `hc` | 6 Eckhöhen je Feld; Ecke k liegt bei 30° + k·60° (0° = Osten, 90° = Süden). Benachbarte Felder haben an gemeinsamen Ecken denselben Wert. |
| `ridges` | die 6 Gebirgskämme mit Linie, Kammhöhe (`floor`), Tiefstwert entlang der Linie (`minimum`) und `durchgehend` |
| `coast` | feine Küstenlinie je Feld (Schlüssel `"q,r"`): Liste von Polygonen, jedes als Liste von Ringen (Außenring, dann Löcher) |
| `cityZones` | Stadtzonen je Hauptstadt |
| `links[].route` | Straßenlinie als Punkte `[x, y, h]` |
| `links[].segments` | Abschnitte der Route |
| `links[].style` | Straßenstil |
| `links[].corridor` | Felder, die die Straße berührt |
| `corridorTiles`, `corridorWidth` | alle Straßenfelder und die halbe Freihaltebreite (0,18 Feldgrößen) für Vegetation |
| `junctions` | gewollte Kreuzungen (zurzeit keine) |
| `network` | Protokoll der Netzprüfung |
| `units` | Kurzbeschreibung der Einheiten |

### Netzprüfung

Das Skript prüft die 58 Verbindungen aus der Delaunay-Triangulation nach vier Regeln:

| Regel | Inhalt |
|---|---|
| R1 | Kein Weg berührt ein Feld im Umkreis 1 um eine dritte Hauptstadt. |
| R2 | Zwei Verbindungen einer Stadt laufen nicht fast parallel: weniger als 20° zwischen den Luftlinien und weniger als 40° zwischen den Wegrichtungen der ersten drei Felder. |
| R3 | Ein Weg hat höchstens 1,35-mal so viele Felder wie der Feldabstand der beiden Städte. |
| R4 | Jede Hauptstadt hat mindestens 2 Verbindungen. Zwischen je zwei Hauptstädten gibt es mindestens 2 kantendisjunkte Wege. |

**Vorgehen**
- Ein Verstoß wird zuerst umgeleitet.
- Gestrichen wird eine Verbindung nur, wenn sie über eine dritte Stadt ersetzbar ist und beide Städte danach noch mindestens 2 Verbindungen haben.
- Vier Fälle sind als Einzelentscheidung im Skript festgelegt (`DECISIONS`), weil die allgemeine Umleitung dort unplausibel wäre. Die Seewege folgen bestehenden oder historisch befahrenen Fährkorridoren.

**Änderungen (58 → 57 Verbindungen)**

| Verbindung | Änderung | Grund |
|---|---|---|
| Athen–Bukarest | gestrichen | R1 und R2: führt über Sofia und läuft fast parallel zu Athen–Sofia (19°). Eine Umleitung östlich von Sofia gelingt nur über das Schwarze Meer. |
| Athen–Rom | neu (Fähre, 11 Felder) | R4: Athen hätte sonst nur 1 Verbindung. Fährkorridor über die Straße von Otranto (Vlora–Otranto). |
| Lissabon–Paris | neu (Fähre, 17 Felder) | R4: Lissabon hatte nur 1 Verbindung. Ein Landweg liefe fast parallel zu Madrid–Paris (11°), deshalb Seeweg von Aveiro über die Biskaya an die Südküste der Bretagne. |
| Dublin–Paris | umgeleitet (Fähre, 8 → 9 Felder) | R1: Der Weg führte durch London. Neu: Fährkorridor Rosslare–Roscoff. |
| Bern–Ljubljana | gestrichen | R3: 1,40-facher Umweg um die Alpen. Ersetzbar über Rom. |
| Berlin–Brüssel | gestrichen | R2: fast parallel zu Amsterdam–Berlin (19°). Ersetzbar über Amsterdam. |
| Rom–Zagreb | umgeleitet (7 → 5 Felder, jetzt Fähre) | R1 und R3: führte über Ljubljana. Neu: Fähre Ancona–Zadar. |
| Ljubljana–Wien | umgeleitet (3 → 2 Felder) | R1 und R3: führte an Zagreb vorbei. |
| Belgrad–Bukarest | umgeleitet (5 Felder) | R1: führte an Sofia vorbei. |
| Minsk–Tallinn | umgeleitet (5 → 6 Felder) | R1: führte an Riga und Vilnius vorbei. |
| Minsk–Warschau | umgeleitet (5 Felder) | R1: führte an Vilnius vorbei. |
| Moskau–Tallinn | umgeleitet (8 Felder) | R1: führte an Riga vorbei. |

**Folgen für das Spiel**
- Rom–Zagreb ist jetzt eine Fähre und damit aufwendig.
- Neu sind 2 Fähren: Athen–Rom und Lissabon–Paris.
- Kein Weg berührt mehr eine dritte Hauptstadt, es gibt keine fast parallelen Paare und keinen Umweg über 1,35.

**Fairness (exklusive Straßen, 6 Startstädte)**
- Zwischen je zwei Hauptstädten gibt es mindestens 2 kantendisjunkte Wege. Keine einzelne Straße kann eine Stadt abschneiden.
- Zusatzprüfung: Sperrt ein Gegner eine benachbarte Stadt ganz, bleibt bei London, Dublin, Madrid, Lissabon, Athen, Oslo und Helsinki nur 1 Weg. Diese Städte haben 2 oder 3 Verbindungen, von denen eine über die gesperrte Stadt läuft.
- Die Werte je Stadt stehen in `network.kantendisjunkteWege` und `network.mitGesperrterNachbarstadt`.

### Höhen (Näherung)

Es gibt keine Höhendaten im Projekt. Die Höhe wird aus den beiden vorhandenen Natural-Earth-Rastern geschätzt.

**Rechenweg**
1. Auf einem Raster von 8 Punkten je Feldgröße (etwa 7,9 km) wird jeder Punkt in Länge und Breite umgerechnet.
2. **Farbton** aus `HYP_50M_SR_W`: Rot minus Mittel aus Grün und Blau, gemittelt über 3×3 Pixel. Feuchtes Tiefland ist blaugrün (etwa −35), Hochland bräunlich bis grau (etwa +20). Der Wert wird zwischen −38 und +25 linear auf 0 bis 900 m abgebildet.
3. **Rauheit** aus `SR_50M`: Streuung der Schattierung in einem Fenster von 7×7 Pixeln (etwa 26 km). Jeder Punkt über 8 ergibt 32 m.
4. Trockene Tiefländer (Sahara, Teile Spaniens) sind in der Einfärbung ebenfalls bräunlich. Deshalb zählt der Farbton auf glattem Relief nur zur Hälfte und erst ab einer Rauheit von 18 voll.
5. Höhe = Farbtonanteil + Rauheitsanteil. Wasser hat 0 m.
6. Glättung mit einem Gaußfilter (σ = 0,4 Feldgrößen, etwa 25 km).

**Grenzen**
- Die Werte liegen oft mehrere hundert Meter neben der echten Höhe.
- Einzelne Gipfel gibt es nicht. Das höchste Feld hat 2.440 m.
- Gebirge an Küsten fallen durch die Glättung zum Meer hin ab.

**Gebirgskämme**
- Die Kämme sind durch Wegpunkte nach allgemeinen Atlasangaben festgelegt:

  | Kamm | Wegpunkte (Länge, Breite) |
  |---|---|
  | Alpen | Seealpen 7,0/44,2 bis Rax 15,0/47,5 |
  | Pyrenäen | −1,6/43,0 bis 2,4/42,5 |
  | Karpaten | Kleine Karpaten 17,6/48,6, Tatra, Waldkarpaten, Ostkarpaten bis Eisernes Tor 22,3/45,0 |
  | Balkangebirge | 23,9/42,95 bis Kap Emine 27,6/42,75 |
  | Skandinavisches Gebirge | 7,0/59,2 bis 20,0/69,2 |
  | Apennin | Ligurien 8,8/44,4 bis Kalabrien 16,1/38,9 |

- Zwischen den Wegpunkten folgt der Kamm den höchsten Feldern (kürzester Weg mit Kosten 1 + 4 × (Höchstwert − Feldhöhe) / Höchstwert).
- Hauptstadtfelder sind dabei gesperrt, ihre Nachbarfelder kosten mehr.
- Entlang der geglätteten Kammlinie wird das Gelände auf mindestens den 60-%-Wert der Kammhöhen angehoben. Das Profil ist eine Kosinuskurve mit 0,9 Feldgrößen Halbbreite.
- Kammhöhen: Alpen 2.050 m, Pyrenäen 1.400 m, Karpaten 1.030 m, Balkangebirge 950 m, Skandinavisches Gebirge 1.030 m, Apennin 1.000 m.
- Das Skript prüft jeden Kamm: Entlang der Linie fällt das Gelände nirgends unter 90 % der Kammhöhe. Punkte direkt an Fjorden, Seen und Küsten zählen dabei nicht. Alle 6 Kämme sind durchgehend.
- Das Balkangebirge beginnt erst östlich von Sofia. Sein Westteil liegt im Feld von Sofia, und die Stadtzone wird eingeebnet.

**Stadtplateaus**
- Das Spiel setzt jede Hauptstadt auf die Feldmitte. Die liegt bis zu 55 km vom echten Ort entfernt. Bern liegt dadurch zum Beispiel im Berner Oberland, Sofia im Balkangebirge.
- Deshalb wird jede Stadtzone eingeebnet: bis 0,82 Feldgrößen auf die Plateauhöhe, dann über 0,6 Feldgrößen weich in das Gelände übergeblendet.
- Die Plateauhöhe ist der 20-%-Wert der ungeglätteten Schätzung im Umkreis von 0,3 Feldgrößen (etwa 19 km) um den echten Stadtort. Hauptstädte liegen meist in Becken und Tälern.
- Ergebnis: von 20 m (Amsterdam) bis 610 m (Ljubljana).
- Die Feldmitte von Athen liegt im Saronischen Golf. Deshalb hat das Zentrum von Athen 0 m.

### Küstenlinie

- Für jedes Feld, das zu 0,5 bis 99,5 % aus Land besteht, wird das Sechseck mit dem Landpolygon geschnitten. Das Landpolygon ist Admin 0 Countries 1:50m ohne die großen Seen.
- Vereinfachung: 0,02 Feldgrößen (etwa 1,3 km). Splitter unter 0,003 Flächeneinheiten entfallen.
- Ergebnis: 505 Felder. Das schließt Meeresfelder mit Landanteil ein.

### Stadtzonen (`cityZones`)

| Eintrag | Inhalt |
|---|---|
| `center` | Feldmitte der Hauptstadt |
| `radius` | Bebauungsradius 0,38 |
| `edge` | Zonenrand 0,6 mit den Anschlusspunkten |
| `factory`, `institute` | Ankerpunkte im Abstand von etwa 0,27 |
| `landmarks` | ein Ankerpunkt je Eintrag der Stadt in `src/data/landmarks.ts`; Wahrzeichen zuerst und am nächsten zur Mitte |
| `connections` | ein Anschlusspunkt je Verbindung, mit Winkel |

**Platzierung**
- Die Anker liegen auf Land und möglichst weit weg von den Anschlussrichtungen der Straßen.
- Anschlüsse liegen mindestens 40° auseinander und auf Land.
- Nach einem ersten Planungslauf werden die Anschlusswinkel einer Stadt so getauscht, dass ihre Reihenfolge der tatsächlichen Abfahrtsrichtung der Straßen entspricht. Danach wird neu geplant. Das vermeidet Kreuzungen am Stadtrand. Im aktuellen Lauf wurden 8 Anschlüsse getauscht.

### Straßenführung

**Planungsraster**
- 4 Zellen je Feldkante, also eine Zellweite von 0,25 Feldgrößen (etwa 16 km).
- Schritte in 16 Richtungen: gerade, diagonal und im Rösselsprung.

**Suchraum**
- Gesucht wird mit A* in den Feldern um den Spielweg (`path`) herum, im Umkreis von 1 Feld.
- Nur wenn dort kein Weg existiert, wird der Umkreis auf 2 Felder erweitert.

**Kosten je Schritt der Länge L**

| Anteil | Kosten |
|---|---|
| Grundkosten | L · (1 + 0,12 · Höhe/1000 m) |
| Steigung | 0,5 · L je Prozentpunkt über 1 % |
| Meer, Fährverbindung | 1,8 · L |
| Meer, Landverbindung | 40 · L |
| See | 200 · L |
| Wechsel Land/Wasser (Hafen) | 4 |
| Flussquerung | 0,35 |
| Stadtzonen (Radius 0,72) | gesperrt |
| Abstoßung bereits geplanter Straßen | 2,5 · L · (1 − d/0,42) unter 0,42 Abstand; 14 · L unter 0,14 Abstand |

Wasser wird an 7 Stichproben je Schritt auf dem feinen Höhenraster gemessen, damit schmale Seen nicht übersprungen werden.

**Ablauf je Straße**
- Die Straßen werden von der kürzesten zur längsten geplant.
- Jede Straße beginnt am Anschlusspunkt auf dem Zonenrand. Sie verlässt die Zone radial bis 0,82 und endet ebenso am Anschlusspunkt der Zielstadt, nie in der Stadtmitte.
- Die Rasterlinie wird vereinfacht (Toleranz 0,07), mit Chaikin zweimal geglättet und auf höchstens 0,2 Punktabstand verdichtet.
- Danach wird erneut auf Kollisionen geprüft. Geprüft werden: keine Stadtzone, keine neue Kreuzung, bei Landverbindungen kein zusätzliches Wasser.
- Schlägt die Prüfung fehl, versucht das Skript schwächere Glättung (0,04, einfach) und zuletzt die ungeglättete Rasterlinie.
- Mit Wasser bleibt die Rasterlinie unvereinfacht, damit Häfen an ihrer Stelle bleiben.

**Abschnitte (`segments`)**
- Jeder Abschnitt hat `from` und `to` als Punktindizes.

  | Typ | Regel |
  |---|---|
  | `road` | Normalfall. Ab 3 % Steigung mit `serpentine: true` |
  | `bridge` | Querung eines der 18 Flüsse (`river`). Die Brückenenden liegen 0,04 vor und hinter dem Fluss, die Fahrbahn liegt auf der mittleren Uferhöhe. Kurze Wasserstücke bis 0,5 Feldgrößen auf Landverbindungen werden ebenfalls Brücken (`water`: `Meer` oder `See`). |
  | `tunnel` | Boden über 1.500 m. Die Portale (`portals`) liegen am letzten Punkt davor und am ersten danach, die Höhe innen ist linear zwischen ihnen. |
  | `ferry` | Wasserstrecke einer Fährverbindung oder Wasser über 0,5 Feldgrößen; Höhe 0 m |

- Ergebnis: 126 Straßen-, 35 Brücken-, 12 Fähr- und 1 Tunnelabschnitt (Bern–Rom unter den Alpen). 12 Abschnitte haben Serpentinen.

**Stil (`style`), in dieser Reihenfolge geprüft**
- `gebirge`: Tunnel, Höhe ab 1.000 m oder mindestens 25 % Gebirgsfelder
- `kueste`: Fährverbindung oder mindestens 40 % Küstenfelder
- `wald`: mindestens 50 % Waldfelder
- `autobahn`: mindestens 60 % Ebene oder Küste, höchste Steigung unter 2 %, beide Städte mit mindestens 4 Verbindungen
- sonst `land`

Der Stil ist eine Darstellungsregel des Spiels. Er beschreibt keine echten Straßenklassen.

**Korridor**
- `links[].corridor` und `corridorTiles` enthalten alle Landfelder, die eine Straße berührt (Stichproben alle 0,1).
- `corridorWidth` ist die halbe Breite, die Vegetation zur Straßenlinie freilassen soll.

### Prüfskript

`scripts/geo/check_routes.py` liest `hexmap.json` und braucht keine Zusatzpakete. Es meldet:

1. Schnittpunkte zweier Straßen ohne Eintrag in `junctions`, und Einträge ohne echten Schnittpunkt
2. Straßen durch fremde oder die eigene Stadtzone
3. Steigungssprünge: Straße und Brücke höchstens 3 %, Serpentine höchstens 10 %, Tunnel höchstens 3 %
4. Überlagerungen: zwei Straßen auf mindestens 2 Stichproben in Folge näher als 0,1 Feldgrößen, außerhalb von Stadtnähe (Zonenrand + 0,3)

Außerdem prüft es, dass jede Route an den Anschlusspunkten beginnt und endet, dass die Abschnitte lückenlos sind und dass Brücken ein Gewässer und Tunnel zwei Portale haben.

Aktueller Stand: **0 Probleme**, 0 Schnittpunkte, deshalb ist `junctions` leer.

### Bekannte Abweichungen

- **Helsinki–Tallinn, Brüssel–London und London–Paris** sind im Spiel Landverbindungen (`ferry: false`). Ihre Route quert aber mehr als 0,5 Feldgrößen Meer (Finnischer Meerbusen, Ärmelkanal). Die Darstellung zeigt dort einen Fährabschnitt. Die Spielregeln bleiben unverändert.
- **London:** Die Feldmitte liegt etwa 54 km östlich der Stadt an der Themsemündung. Die Zone reicht deshalb ins Wasser, und die Anker liegen im Westteil.
- **Rom und Athen:** Die Feldmitten liegen im Meer nahe der Küste. Die Anker liegen auf Land.
- **Straßen sind Spielwege.** Ihre Führung folgt dem Gelände der Näherung, nicht echten Straßen. Die Fährkorridore der neuen Verbindungen sind real befahrene oder historische Seewege.
