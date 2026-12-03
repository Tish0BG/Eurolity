# Das Spielbrett der dritten Ausgabe

44 Städte und 80 beidseitig befahrbare Verbindungen bilden das erweiterte Netz. Jede der vier Ressourcen ist elf Städten zugeordnet. Die feste Startausgabe bleibt mit ihren 24 Standorten und 38 Verbindungen für frühere Spielstände erhalten.

## Projektion und Druckbild

Stadtpunkte, Gewässer, Länderflächen und Relief verwenden ETRS89-LAEA Europe (EPSG 3035). Aus den Projektionskoordinaten in Metern entstehen die Brettkoordinaten durch `x = Ostwert × 0,00022618775362646772 − 484,03746908352775` und `y = 1012,2134687699152 − Nordwert × 0,00022618775362646772`. Die neuen Punkte verwenden somit dieselbe Projektion und denselben Maßstab wie die ursprünglichen 24 Orte. Das Bild umfasst die Brettkoordinaten 65 bis 965 von links nach rechts und −152 bis 748 von oben nach unten. Reykjavík liegt an seiner geografischen Position.

Der Kartendruck ist eine eigens gestaltete, lokal gebündelte WebP-Textur mit 2048 × 2048 Pixeln. Für Relief und Höhenfarben wurden die Natural-Earth-Raster neu projiziert und koloriert. Küstensäume, Liniensignaturen, Gewässerbeschriftungen, Baumgruppen und Papierstruktur wurden für das Spiel gezeichnet. Flüsse folgen den Geodaten, darunter Donau, Rhein, Elbe, Oder, Weichsel, Seine, Loire, Rhône, Po, Dnepr, Wolga und Themse. Die Waldbildchen kennzeichnen beispielhafte Landschaften. Ihre Zahl beschreibt keinen Produktionswert.

| Ebene | Datensatz |
|---|---|
| Stadtkoordinaten | [Natural Earth · Populated Places 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) |
| Orientierung und Küsten | [Natural Earth · Admin 0 Countries 1:50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) |
| Farbrelief | [Cross-blended Hypsometric Tints](https://naturalearth.s3.amazonaws.com/50m_raster/HYP_50M_SR_W.zip) und [Shaded Relief](https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip) |
| Gewässer | [Rivers and Lake Centerlines 1:10m](https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip) und [Lakes 1:50m](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_lakes.zip) |

Die Raster- und Vektordaten von Natural Earth sind gemeinfrei und dürfen verändert sowie weitergegeben werden. [Lizenzangaben](https://www.naturalearthdata.com/about/terms-of-use/)

## Historische Lesart

Die gedruckten Grenzlinien geben moderne Orientierung für eine Partie von 1945 bis 2020. Die Texte zu den Spielorten erklären frühere Zugehörigkeiten zur Sowjetunion, Jugoslawien oder der Tschechoslowakei. Die ehemaligen deutschen Teilstaaten werden im historischen Kontext erläutert. EU-Mitgliedschaft und geografische Lage sind eigenständige Angaben. Im Druck werden Länder unabhängig von ihrer Zugehörigkeit zur EU koloriert. Die Krim ist als Teil der Ukraine dargestellt. Die entsprechenden Grenzlinien der Natural-Earth-Verwaltungsgeometrie wurden im Druck ausgeblendet. [UN-Generalversammlung, territoriale Integrität der Ukraine](https://digitallibrary.un.org/record/767565?ln=en) · [Historische Mitgliedsebene und Quellen der Grundkarte](MAP_SOURCES.md)

Einige Ost-West-Verbindungen haben vor dem Mauerfall einen spielerischen Zuschlag. Alle Strecken abstrahieren Verbindungen im Handelsnetz. Sie besitzen weder die exakte Länge noch notwendigerweise den Verlauf einer damaligen Bahn- oder Schiffsverbindung.

## Quellen zu den neuen Stadtkarten

- Die UNESCO beschreibt die Handelsgeschichte in Riga, den historischen Stadtkern von Vilnius und die Sophienkathedrale in Kyjiw. [Riga](https://whc.unesco.org/en/list/852/) · [Vilnius](https://whc.unesco.org/en/list/541/) · [Kyjiw](https://whc.unesco.org/en/list/527/)
- Die Denkmalbeschreibungen ordnen den Kreml, Sankt Petersburg, die Bauten von Jože Plečnik, Valletta und den Bosporus historisch ein. [Moskau](https://whc.unesco.org/en/list/545/) · [Sankt Petersburg](https://whc.unesco.org/en/list/540/) · [Ljubljana](https://whc.unesco.org/en/list/1643/) · [Valletta](https://whc.unesco.org/en/list/131/) · [Istanbul](https://whc.unesco.org/en/list/356/)
- Der Stadteintrag zu Skopje verweist auf die internationale Hilfe von 1963. Sarajevo war Gastgeber der Winterspiele 1984. [Jahrbuch der Vereinten Nationen 1963](https://cdn.un.org/unyearbook/yun/pdf/1963/1963_423.pdf) · [Internationales Olympisches Komitee zu Sarajevo](https://www.olympics.com/ioc/news/sarajevo-84-the-human-legacy-that-has-stood-the-test-of-time)
- Die Europäische Union dokumentiert Beitrittsjahre, Mitgliedstaaten und Standorte der Institutionen. [EU-Länderprofile](https://european-union.europa.eu/principles-countries-history/eu-countries_de) · [Europäischer Gerichtshof](https://european-union.europa.eu/institutions-law-budget/institutions-and-bodies/search-all-eu-institutions-and-bodies/court-justice-european-union-cjeu_de)
