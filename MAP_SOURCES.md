# Geografische Grundlage der Hexkarte

Die Karte `src/data/hexmap.json` wird von `scripts/geo/build_hexmap.py` erzeugt.

**Wiederholbarkeit**
- Das Ergebnis ist deterministisch und eingecheckt.
- Im Browser werden keine Kartendaten nachgeladen.

**Neu erzeugen**

```sh
python scripts/geo/build_hexmap.py <ordner-mit-geodaten>
```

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
- Ergebnis: 58 Verbindungen, davon 10 aufwendig. 6 der aufwendigen Verbindungen sind Fähren.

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
