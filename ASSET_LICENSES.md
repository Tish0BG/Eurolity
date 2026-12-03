# Herkunft der Spielmaterialien

Es wurden keine geschützten Grafiken, Modelle, Klänge oder Spielsysteme fremder Spiele übernommen.

| Bestandteil | Herkunft | Lizenz |
|---|---|---|
| Logo, Bildmarke, Favicon, Startbild (`public/brand/`, `public/favicon.svg`) | Für EUROLITY gezeichnete SVG-Dateien | Teil des Projekts |
| Hexkarte | Aus Natural-Earth-Daten erzeugt ([MAP_SOURCES.md](MAP_SOURCES.md)) | gemeinfrei |
| 3D-Modelle: Gelände, Siedlungen, Industrieanlage, Institut, 65 Sehenswürdigkeiten | Zur Laufzeit mit Three.js aus Grundkörpern gebaut (`src/rendering/`) | Teil des Projekts |
| Kompass, Ressourcensymbole, Avatare, Spielerzeichen | Eigene SVG- und CSS-Gestaltung (`src/game/Compass.tsx`, `src/ui/brand.tsx`) | Teil des Projekts |
| Epochenbilder `public/art/era-0.webp` bis `era-5.webp` | Aus EUROPA 4.0 übernommen; dort mit OpenAI ImageGen für das Projekt erstellte Illustrationen | Teil des Projekts |
| Musik und Effekte | Im Browser mit WebAudio-Oszillatoren erzeugt; keine Audiodateien | Teil des Projekts |
| Historische Texte und Fragen | Eigene Formulierungen nach den Quellen in [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md) | Teil des Projekts |
| Inter, Cormorant Garamond | Lokal eingebunden über Fontsource | SIL Open Font License ([Inter](public/licenses/Inter-OFL.txt), [Cormorant Garamond](public/licenses/Cormorant-Garamond-OFL.txt)) |
| Bediensymbole | Lucide React | ISC ([Lizenztext](public/licenses/Lucide.txt)) |
| React, React DOM, Scheduler | Laufzeitbibliotheken | MIT ([React](public/licenses/React.txt), [React DOM](public/licenses/React-DOM.txt), [Scheduler](public/licenses/Scheduler.txt)) |
| Three.js mit OrbitControls | 3D-Bibliothek | MIT ([Lizenztext](public/licenses/Three.txt)) |

`npm run build` kopiert das Lizenzverzeichnis `public/licenses/` mit nach `dist/`.

## Bildschirmfotos

Die Bilder in `docs/bilder-eurolity/` sind Aufnahmen der laufenden Anwendung. `e2e/screenshots.spec.ts` erzeugt sie (`BILDER=1`).

## Entfernt gegenüber EUROPA 4.0

- Hauptmenübild, Ereignisbilder, Papiertextur, Reliefkarte und Kartendruck (`hero.webp`, `event-*.webp`, `papier.png`, `relief.webp`, `atlas3.webp`)
- die Schrift Cinzel und ihr Lizenztext
