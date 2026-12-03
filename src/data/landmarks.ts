/**
 * Historische Sehenswürdigkeiten von EUROLITY.
 *
 * Spielmechanik: Eine Investition ist eine symbolische Förderung. Sie behauptet nicht,
 * dass das Bauwerk von den Spielern oder in der laufenden Epoche errichtet wurde.
 * Ein Bauwerk kann gefördert werden, sobald die laufende Epoche das Fertigstellungsjahr
 * erreicht hat (`year <= Epoche.bis`). Jahreszahlen und Quellen: HISTORICAL_SOURCES.md.
 */
export type LandmarkSize = 'klein' | 'bedeutend' | 'wahrzeichen'

export interface Landmark {
  id: string
  name: string
  city: string
  size: LandmarkSize
  /** Fertigstellung beziehungsweise Eröffnung; negative Zahlen = v. Chr. */
  year: number
  yearLabel: string
  text: string
  source: string
}

const wiki = (title: string) => 'https://de.wikipedia.org/wiki/' + encodeURIComponent(title)

const l = (
  id: string,
  name: string,
  city: string,
  size: LandmarkSize,
  year: number,
  yearLabel: string,
  text: string,
  source: string
): Landmark => ({ id, name, city, size, year, yearLabel, text, source })

export const landmarks: Landmark[] = [
  l('tower-bridge', 'Tower Bridge', 'London', 'klein', 1894, 'eröffnet 1894', 'Die Klappbrücke über die Themse kann sich für große Schiffe öffnen.', wiki('Tower Bridge')),
  l('westminster', 'Palast von Westminster', 'London', 'wahrzeichen', 1870, 'Neubau 1840–1870', 'Hier tagt das britische Parlament. Der Uhrturm mit der Glocke Big Ben gehört dazu.', 'https://whc.unesco.org/en/list/426/'),
  l('sainte-chapelle', 'Sainte-Chapelle', 'Paris', 'klein', 1248, 'geweiht 1248', 'Die gotische Palastkapelle ist für ihre hohen Buntglasfenster bekannt.', wiki('Sainte-Chapelle')),
  l('louvre', 'Louvre', 'Paris', 'bedeutend', 1793, 'Museum seit 1793', 'Der frühere Königspalast ist seit 1793 ein öffentliches Museum. Die Glaspyramide kam 1989 dazu.', wiki('Louvre')),
  l('eiffelturm', 'Eiffelturm', 'Paris', 'wahrzeichen', 1889, 'eröffnet 1889', 'Der eiserne Turm entstand für die Weltausstellung 1889 in Paris.', wiki('Eiffelturm')),
  l('brandenburger-tor', 'Brandenburger Tor', 'Berlin', 'wahrzeichen', 1791, 'fertig 1791', 'Das klassizistische Tor stand lange an der Grenze zwischen Ost- und West-Berlin.', wiki('Brandenburger Tor')),
  l('rotes-rathaus', 'Rotes Rathaus', 'Berlin', 'klein', 1869, 'fertig 1869', 'Das Rathaus aus rotem Backstein ist Sitz des Regierenden Bürgermeisters von Berlin.', wiki('Rotes Rathaus')),
  l('fernsehturm', 'Berliner Fernsehturm', 'Berlin', 'klein', 1969, 'eröffnet 1969', 'Mit seiner Kugel ist der Turm von fast überall in Berlin zu sehen.', wiki('Berliner Fernsehturm')),
  l('kolosseum', 'Kolosseum', 'Rom', 'wahrzeichen', 80, 'eingeweiht 80 n. Chr.', 'Im größten Amphitheater des Römischen Reiches fanden Spiele vor vielen Zuschauern statt.', 'https://whc.unesco.org/en/list/91/'),
  l('pantheon', 'Pantheon', 'Rom', 'klein', 125, 'um 125 n. Chr.', 'Die große Kuppel des römischen Tempels hat in der Mitte eine runde Öffnung.', wiki('Pantheon (Rom)')),
  l('atomium', 'Atomium', 'Brüssel', 'bedeutend', 1958, 'eröffnet 1958', 'Das Bauwerk entstand für die Weltausstellung 1958. Seine neun Kugeln zeigen die Elementarzelle eines Eisenkristalls.', 'https://www.atomium.be/'),
  l('rathaus-bruessel', 'Rathaus am Grand-Place', 'Brüssel', 'klein', 1455, 'Turm fertig 1455', 'Das gotische Rathaus prägt den Grand-Place, einen der bekanntesten Plätze Europas.', 'https://whc.unesco.org/en/list/857/'),
  l('riesenrad', 'Wiener Riesenrad', 'Wien', 'klein', 1897, 'eröffnet 1897', 'Das Riesenrad im Prater wurde 1897 eröffnet und ist eines der Wahrzeichen Wiens.', wiki('Wiener Riesenrad')),
  l('stephansdom', 'Stephansdom', 'Wien', 'bedeutend', 1433, 'Südturm fertig 1433', 'Der gotische Dom mit dem hohen Südturm steht im Zentrum von Wien.', wiki('Stephansdom (Wien)')),
  l('schoenbrunn', 'Schloss Schönbrunn', 'Wien', 'wahrzeichen', 1763, 'Umbau 1743–1763', 'Die Sommerresidenz der Habsburger erhielt unter Maria Theresia ihr heutiges Aussehen.', 'https://whc.unesco.org/en/list/786/'),
  l('karlsbruecke', 'Karlsbrücke', 'Prag', 'klein', 1402, 'Baubeginn 1357', 'Die steinerne Brücke über die Moldau verbindet die Altstadt mit der Kleinseite.', wiki('Karlsbrücke')),
  l('prager-burg', 'Prager Burg', 'Prag', 'wahrzeichen', 880, 'gegründet im 9. Jh.', 'Die Burganlage mit dem Veitsdom ist seit über tausend Jahren ein Zentrum der Macht.', 'https://whc.unesco.org/en/list/616/'),
  l('parlament-budapest', 'Parlamentsgebäude', 'Budapest', 'bedeutend', 1904, 'fertig 1904', 'Das große Parlament an der Donau wurde im neugotischen Stil gebaut.', wiki('Parlamentsgebäude (Budapest)')),
  l('kettenbruecke', 'Kettenbrücke', 'Budapest', 'klein', 1849, 'eröffnet 1849', 'Sie war die erste feste Brücke zwischen Buda und Pest.', wiki('Kettenbrücke (Budapest)')),
  l('newski', 'Alexander-Newski-Kathedrale', 'Sofia', 'bedeutend', 1912, 'fertig 1912', 'Die Kathedrale mit ihren goldenen Kuppeln ist ein Wahrzeichen Sofias.', wiki('Alexander-Newski-Kathedrale (Sofia)')),
  l('nationaltheater-sofia', 'Nationaltheater Iwan Wasow', 'Sofia', 'klein', 1907, 'eröffnet 1907', 'Das älteste Theater Bulgariens trägt den Namen des Schriftstellers Iwan Wasow.', wiki('Nationaltheater Iwan Wasow')),
  l('parthenon', 'Parthenon', 'Athen', 'wahrzeichen', -438, 'fertig 438 v. Chr.', 'Der Tempel auf der Akropolis war der Göttin Athena geweiht.', 'https://whc.unesco.org/en/list/404/'),
  l('herodes-atticus', 'Odeon des Herodes Atticus', 'Athen', 'klein', 161, 'um 161 n. Chr.', 'Das antike Theater am Hang der Akropolis wird bis heute für Konzerte genutzt.', wiki('Odeon des Herodes Atticus')),
  l('basilius', 'Basilius-Kathedrale', 'Moskau', 'wahrzeichen', 1561, 'fertig 1561', 'Die Kirche am Roten Platz ist für ihre bunten Zwiebeltürme bekannt.', 'https://whc.unesco.org/en/list/545/'),
  l('bolschoi', 'Bolschoi-Theater', 'Moskau', 'klein', 1856, 'heutiges Haus 1856', 'Das berühmte Theater für Oper und Ballett erhielt 1856 sein heutiges Gebäude.', wiki('Bolschoi-Theater')),
  l('rathaus-tallinn', 'Rathaus Tallinn', 'Tallinn', 'klein', 1404, 'fertig 1404', 'Das gotische Rathaus steht in der mittelalterlichen Altstadt.', 'https://whc.unesco.org/en/list/822/'),
  l('stadtmauer-tallinn', 'Stadtmauer von Tallinn', 'Tallinn', 'bedeutend', 1500, 'ausgebaut bis ins 16. Jh.', 'Viele Türme der mittelalterlichen Stadtmauer sind bis heute erhalten.', 'https://whc.unesco.org/en/list/822/'),
  l('schwarzhaeupterhaus', 'Schwarzhäupterhaus', 'Riga', 'klein', 1334, 'erwähnt 1334', 'Das Haus einer Kaufmannsgilde wurde zerstört und 1999 wieder aufgebaut.', 'https://whc.unesco.org/en/list/852/'),
  l('rigaer-dom', 'Rigaer Dom', 'Riga', 'bedeutend', 1211, 'gegründet 1211', 'Der Dom ist eine der größten mittelalterlichen Kirchen im Baltikum.', 'https://whc.unesco.org/en/list/852/'),
  l('gediminas', 'Gediminas-Turm', 'Vilnius', 'klein', 1409, 'heutiger Turm 1409', 'Der Turm der oberen Burg steht auf einem Hügel über der Altstadt.', wiki('Gediminas-Turm')),
  l('kathedrale-vilnius', 'Kathedrale von Vilnius', 'Vilnius', 'bedeutend', 1783, 'Umbau ab 1783', 'Die Kathedrale erhielt Ende des 18. Jahrhunderts ihre klassizistische Form.', 'https://whc.unesco.org/en/list/541/'),
  l('sophienkathedrale', 'Sophienkathedrale', 'Kyjiw', 'bedeutend', 1037, 'gegründet im 11. Jh.', 'Die Kathedrale aus der Zeit der Kiewer Rus ist berühmt für ihre Mosaiken.', 'https://whc.unesco.org/en/list/527/'),
  l('hoehlenkloster', 'Kiewer Höhlenkloster', 'Kyjiw', 'klein', 1051, 'gegründet 1051', 'Das Kloster hat unterirdische Gänge und goldene Kuppeln über dem Dnepr.', 'https://whc.unesco.org/en/list/527/'),
  l('nationalbibliothek-minsk', 'Nationalbibliothek', 'Minsk', 'bedeutend', 2006, 'eröffnet 2006', 'Das Gebäude hat die ungewöhnliche Form eines großen geschliffenen Kristalls.', wiki('Belarussische Nationalbibliothek')),
  l('siegesplatz-minsk', 'Siegesdenkmal', 'Minsk', 'klein', 1954, 'errichtet 1954', 'Der Obelisk erinnert an das Ende des Zweiten Weltkriegs.', wiki('Siegesplatz (Minsk)')),
  l('kathedrale-chisinau', 'Kathedrale der Geburt Christi', 'Chișinău', 'bedeutend', 1836, 'fertig 1836', 'Die orthodoxe Hauptkirche steht in einem Park im Stadtzentrum.', wiki('Christi-Geburt-Kathedrale (Chișinău)')),
  l('triumphbogen-chisinau', 'Triumphbogen', 'Chișinău', 'klein', 1840, 'errichtet 1840', 'Der Bogen steht gegenüber der Kathedrale.', wiki('Triumphbogen (Chișinău)')),
  l('kulturpalast', 'Kulturpalast', 'Warschau', 'bedeutend', 1955, 'eröffnet 1955', 'Das Hochhaus war lange das höchste Gebäude Polens.', wiki('Kulturpalast (Warschau)')),
  l('sigismundsaeule', 'Sigismundsäule', 'Warschau', 'klein', 1644, 'errichtet 1644', 'Die Säule auf dem Schlossplatz ist eines der ältesten Denkmäler Warschaus.', wiki('Sigismundsäule')),
  l('zytglogge', 'Zytglogge', 'Bern', 'klein', 1220, 'um 1220', 'Der Turm mit der astronomischen Uhr war einst ein Stadttor.', 'https://whc.unesco.org/en/list/267/'),
  l('bundeshaus', 'Bundeshaus', 'Bern', 'bedeutend', 1902, 'fertig 1902', 'Hier tagen die beiden Kammern des Schweizer Parlaments.', wiki('Bundeshaus (Bern)')),
  l('rijksmuseum', 'Rijksmuseum', 'Amsterdam', 'bedeutend', 1885, 'eröffnet 1885', 'Das Nationalmuseum der Niederlande zeigt Werke von Rembrandt und Vermeer.', wiki('Rijksmuseum')),
  l('paleis-amsterdam', 'Königlicher Palast', 'Amsterdam', 'klein', 1665, 'fertig 1665', 'Das Gebäude am Dam wurde als Rathaus gebaut und später zum Palast.', wiki('Königlicher Palast (Amsterdam)')),
  l('rundetaarn', 'Rundetaarn', 'Kopenhagen', 'klein', 1642, 'fertig 1642', 'Der runde Turm war eine Sternwarte. Statt einer Treppe führt eine Rampe nach oben.', wiki('Rundetårn')),
  l('christiansborg', 'Schloss Christiansborg', 'Kopenhagen', 'bedeutend', 1928, 'heutiges Schloss 1928', 'Im Schloss sitzen heute das dänische Parlament und die Regierung.', wiki('Schloss Christiansborg')),
  l('akershus', 'Festung Akershus', 'Oslo', 'klein', 1299, 'Baubeginn um 1299', 'Die mittelalterliche Festung liegt am Hafen von Oslo.', wiki('Festung Akershus')),
  l('oper-oslo', 'Oper Oslo', 'Oslo', 'bedeutend', 2008, 'eröffnet 2008', 'Über das schräge Dach des Opernhauses kann man spazieren.', wiki('Opernhaus Oslo')),
  l('stadshuset', 'Stadthaus', 'Stockholm', 'bedeutend', 1923, 'fertig 1923', 'Im Stadthaus findet jedes Jahr das Bankett der Nobelpreise statt.', wiki('Stockholmer Stadshus')),
  l('schloss-stockholm', 'Königliches Schloss', 'Stockholm', 'klein', 1754, 'bezogen 1754', 'Das barocke Schloss liegt in der Altstadt Gamla stan.', wiki('Stockholmer Schloss')),
  l('dom-helsinki', 'Dom von Helsinki', 'Helsinki', 'bedeutend', 1852, 'geweiht 1852', 'Die weiße Kirche mit grünen Kuppeln überragt den Senatsplatz.', wiki('Dom von Helsinki')),
  l('suomenlinna', 'Suomenlinna', 'Helsinki', 'klein', 1748, 'Baubeginn 1748', 'Die Seefestung liegt auf mehreren Inseln vor Helsinki.', 'https://whc.unesco.org/en/list/583/'),
  l('old-library', 'Old Library im Trinity College', 'Dublin', 'klein', 1732, 'fertig 1732', 'In der Bibliothek liegt das berühmte Book of Kells.', wiki('Trinity College (Dublin)')),
  l('custom-house', 'Custom House', 'Dublin', 'bedeutend', 1791, 'fertig 1791', 'Das klassizistische Zollhaus steht am Ufer der Liffey.', wiki('Custom House (Dublin)')),
  l('torre-belem', 'Torre de Belém', 'Lissabon', 'klein', 1519, 'fertig um 1519', 'Der Turm bewachte die Einfahrt in den Hafen von Lissabon.', 'https://whc.unesco.org/en/list/263/'),
  l('jeronimos', 'Hieronymus-Kloster', 'Lissabon', 'bedeutend', 1601, 'gebaut 1501 bis um 1601', 'Das Kloster im manuelinischen Stil erinnert an die Zeit der Seefahrer.', 'https://whc.unesco.org/en/list/263/'),
  l('palacio-real', 'Königspalast', 'Madrid', 'bedeutend', 1755, 'gebaut 1738–1755', 'Der Palast ist die offizielle Residenz des spanischen Königs.', wiki('Königspalast (Madrid)')),
  l('prado', 'Museo del Prado', 'Madrid', 'klein', 1819, 'eröffnet 1819', 'Das Museum zeigt Gemälde von Velázquez, Goya und vielen anderen.', wiki('Museo del Prado')),
  l('athenaeum', 'Rumänisches Athenäum', 'Bukarest', 'bedeutend', 1888, 'eröffnet 1888', 'Der Konzertsaal mit Kuppel ist das Zuhause der George-Enescu-Philharmonie.', wiki('Rumänisches Athenäum')),
  l('arcul', 'Triumphbogen', 'Bukarest', 'klein', 1936, 'heutige Form 1936', 'Der Bogen erinnert an die Gründung des rumänischen Staates.', wiki('Arcul de Triumf (Bukarest)')),
  l('kalemegdan', 'Festung Belgrad', 'Belgrad', 'bedeutend', 1740, 'heutige Form im 18. Jh.', 'Die Festung liegt dort, wo die Save in die Donau mündet.', wiki('Belgrader Festung')),
  l('skupstina', 'Haus der Nationalversammlung', 'Belgrad', 'klein', 1936, 'fertig 1936', 'Im Gebäude tagt das serbische Parlament.', wiki('Haus der Nationalversammlung (Belgrad)')),
  l('kathedrale-zagreb', 'Kathedrale von Zagreb', 'Zagreb', 'bedeutend', 1902, 'neugotisch 1902', 'Die zwei hohen Türme der Kathedrale prägen das Stadtbild.', wiki('Kathedrale von Zagreb')),
  l('markuskirche', 'Markuskirche', 'Zagreb', 'klein', 1880, 'Ziegeldach 1880', 'Das bunte Dach zeigt die Wappen Kroatiens und Zagrebs.', wiki('Markuskirche (Zagreb)')),
  l('drei-bruecken', 'Drei Brücken', 'Ljubljana', 'klein', 1932, 'erweitert 1932', 'Der Architekt Jože Plečnik ergänzte eine Brücke um zwei Fußgängerbrücken.', 'https://whc.unesco.org/en/list/1643/'),
  l('burg-ljubljana', 'Burg Ljubljana', 'Ljubljana', 'bedeutend', 1511, 'erneuert nach 1511', 'Die Burg auf dem Hügel ist ein Aussichtspunkt über der Altstadt.', wiki('Burg Ljubljana')),
]

export const landmarksIn = (city: string) => landmarks.filter((x) => x.city === city)
export const landmarkById = (id: string) => landmarks.find((x) => x.id === id)
