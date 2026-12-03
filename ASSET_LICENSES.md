# Herkunft der Spielmaterialien

| Bestandteil | Herkunft und Verwendung |
|---|---|
| Hauptmenü und zwölf Ereignisbilder | Mit OpenAI ImageGen für dieses Projekt erstellte illustrative Szenen. Das Hauptbild kombiniert europäische Bauwerke in einer fiktiven Stadtkulisse. Die Bilddateien liegen lokal unter `public/art/`. |
| Karte und Koordinaten | Vereinfachte Natural-Earth-Daten, Public Domain. Gebietseinteilung, Ausschnitt und Quellen sind in [MAP_SOURCES.md](MAP_SOURCES.md) dokumentiert. |
| Spielfiguren, Ressourcenplättchen, Kompass und Rahmen | Eigene SVG- und CSS-Gestaltung. Einige Aktions- und Ressourcensymbole verwenden Lucide. |
| Bedien- und Ressourcensymbole | Lucide React, ISC-Lizenz. [Lizenztext](public/licenses/Lucide.txt) |
| Cinzel, Cormorant Garamond, Inter | Lokal eingebundene Fontsource-Dateien, SIL Open Font License. [Cinzel](public/licenses/Cinzel-OFL.txt), [Cormorant Garamond](public/licenses/Cormorant-Garamond-OFL.txt), [Inter](public/licenses/Inter-OFL.txt) |
| Musik und Effekte | Für dieses Spiel entworfene Tonfolgen. Web Audio erzeugt Klänge mit Oszillatoren und Lautstärkehüllkurven im Browser. |
| Historische Texte und Wissensfragen | Eigene Formulierungen anhand der verlinkten institutionellen Quellen. [Historisches Verzeichnis](HISTORICAL_SOURCES.md) |

Die mitgelieferten Laufzeitbibliotheken React, React DOM und Scheduler enthalten MIT-Lizenztexte in `public/licenses/`. Die statische Distribution übernimmt das gesamte Lizenzverzeichnis.

## Neue Grafiken der Ausgabe 2.0

Die Reliefebene stammt aus Natural Earth 1:50m Shaded Relief und wurde in die Spielprojektion umgerechnet. Die Daten sind gemeinfrei. [Natural Earth, Shaded Relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/)

Die vier Ressourcen, vier Aktionsillustrationen, Delegationsporträts und 24 örtlichen Miniaturen sind projektspezifische Vektorgrafiken in Tokens.tsx, Art.tsx und Landmarks.tsx.

## Spieltisch der Ausgabe 3.0

Der lokal gebündelte Kartendruck basiert auf gemeinfreien Höhen-, Gewässer- und Verwaltungsdaten. [Datenquellen und geografische Darstellung](MAP_SOURCES-3.md)

Zwanzig Stadtwahrzeichen, Stadthäuser, Spielfiguren, Transportmodelle, Projektbaustufen, Sitzplätze und die Kompassnadel sind im Projekt mit Three.js modelliert. Holzmaserung, Messingskala, bedruckte Karten und Sitzbeschriftungen entstehen aus lokalen Zeichenfunktionen. Die Kapitelbilder im Regelheft sind eigene SVG-Kompositionen. Die ausgeführte Bibliothek Three.js und ihre Kamerasteuerung stehen unter der MIT-Lizenz. [Lizenztext Three.js](public/licenses/Three.txt)

## Ergänzungen in EUROPA 4.0

Es wurden keine fremden Bilder, Modelle, Schriften oder Klänge hinzugefügt. Die neue Kompassscheibe wird zur Laufzeit auf einer Canvas-Fläche gezeichnet. Ihre Bildzeichen (◉ ⚙ ✎ ✉ ⇄ ★ ⚠ §) sind Unicode-Zeichen aus den Systemschriften des jeweiligen Geräts. Auftragskarten, Rollenkarten und Entscheidungsfenster sind HTML und CSS. Die Bildschirmaufnahmen in `docs/bilder-4.0` stammen aus der laufenden Anwendung.
