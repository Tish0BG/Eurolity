/** Historische Fakten und erfundene Spielwirkungen werden getrennt angezeigt. */
export interface HistoricalEvent {
  year: number
  date: string
  title: string
  text: string
  effect: string
  source: string
  focus: string
}

export interface Question {
  prompt: string
  options: string[]
  correct: number
  explanation: string
  difficulty: 'Leicht' | 'Mittel' | 'Schwer'
  source: string
}

export const eras = [
  { name: 'Der Wiederaufbau', range: '1945–1956' },
  { name: 'Die ersten Gemeinschaften', range: '1957–1972' },
  { name: 'Ein wachsendes Europa', range: '1973–1988' },
  { name: 'Europa wächst zusammen', range: '1989–1999' },
  { name: 'Die große Erweiterung', range: '2000–2009' },
  { name: 'Europas Herausforderungen', range: '2010–2020' },
]

const eu = 'https://european-union.europa.eu/'
const history = eu + 'principles-countries-history/history-eu/'
const bodies =
  eu +
  'institutions-law-budget/institutions-and-bodies/search-all-eu-institutions-and-bodies/'
const sources = {
  founding: history + '1945-59_de',
  sixties: history + '1960-69_de',
  seventies: history + '1970-79_de',
  eighties: history + '1980-89_de',
  nineties: history + '1990-99_de',
  enlargement: history + '2000-09_de',
  crisis: history + '2010-19_de',
  wall: 'https://www.bundesregierung.de/breg-de/schwerpunkte/deutsche-einheit/die-mauer-ist-offen--403858',
  unity:
    'https://www.bundesregierung.de/breg-de/schwerpunkte/deutsche-einheit/die-einheit-ist-wirklichkeit-432814',
  schengen:
    'https://www.consilium.europa.eu/de/history/?taxonomyId=6b7901c5-1094-4713-add8-3364400eee98',
  euro: 'https://www.ecb.europa.eu/euro/intro/html/index.de.html',
  cash: 'https://www.ecb.europa.eu/euro/changeover/2002/html/index.de.html',
  brexit:
    'https://www.consilium.europa.eu/de/policies/the-eu-uk-withdrawal-agreement/',
  bulgaria: eu + 'principles-countries-history/eu-countries/bulgaria_de',
  languages: eu + 'principles-countries-history/languages_de?prefLang=de',
  green:
    'https://eur-lex.europa.eu/legal-content/DE/TXT/?qid=1588580774040&uri=CELEX%3A52019DC0640',
  coe: 'https://www.coe.int/de/web/about-us/do-not-get-confused',
  commission: bodies + 'european-commission_de',
  parliament: bodies + 'european-parliament_de',
  seat: 'https://visiting.europarl.europa.eu/de/visitor-offer/strasbourg/hemicycle',
  council:
    'https://www.consilium.europa.eu/de/council-eu/european-council-and-council-of-the-eu-what-s-the-difference/',
}

export const events: HistoricalEvent[] = [
  {
    year: 1945,
    date: '1945',
    title: 'Ein Europa im Wiederaufbau',
    focus: 'Berlin',
    text: 'Als im Mai der Krieg in Europa endet, suchen Millionen Menschen Angehörige und ein Zuhause. In zerstörten Städten müssen Wohnungen, Brücken und Betriebe wieder aufgebaut werden.',
    effect: 'Jede Delegation erhält einmalig eine zusätzliche Industrie.',
    source: sources.founding,
  },
  {
    year: 1952,
    date: '1950 / 1952',
    title: 'Schuman-Plan und Montanunion',
    focus: 'Paris',
    text: 'Am 9. Mai 1950 schlägt Robert Schuman vor, Kohle und Stahl gemeinsam zu verwalten. Sechs Staaten schließen 1951 den Vertrag. 1952 beginnt die Arbeit ihrer neuen Gemeinschaft.',
    effect:
      'Das Projekt „Europäische Industriegemeinschaft“ öffnet für Beiträge.',
    source: sources.founding,
  },
  {
    year: 1957,
    date: '1957',
    title: 'Die Römischen Verträge',
    focus: 'Rom',
    text: 'In Rom unterzeichnen sechs Staaten Verträge für die Wirtschaftsgemeinschaft und die Atomgemeinschaft Euratom. Beide Gemeinschaften nehmen 1958 ihre Arbeit auf.',
    effect:
      'Jede Delegation erhält ein Kapital. Eigene Handelsvertretungen lassen sich ab jetzt zu Handelszentren ausbauen.',
    source: sources.founding,
  },
  {
    year: 1968,
    date: '1968',
    title: 'Die Zollunion',
    focus: 'Brüssel',
    text: 'Ab Juli entfallen die Zölle auf Waren zwischen den sechs EWG-Ländern. Für Waren aus anderen Ländern gilt ein gemeinsamer Außenzoll.',
    effect:
      'Am Markt genügen dauerhaft zwei gleiche Ressourcen für eine andere Ressource.',
    source: sources.sixties,
  },
  {
    year: 1973,
    date: '1973',
    title: 'Die erste Erweiterung',
    focus: 'Dublin',
    text: 'Dänemark, Irland und das Vereinigte Königreich treten den Europäischen Gemeinschaften bei. Nun arbeiten neun Mitgliedstaaten zusammen.',
    effect:
      'Jede Delegation erhält eine Diplomatie. Beiträge zum Projekt „Europäisches Handelsnetz“ werden möglich.',
    source: sources.seventies,
  },
  {
    year: 1987,
    date: '1987',
    title: 'Erasmus verbindet Hochschulen',
    focus: 'Amsterdam',
    text: 'Mit Erasmus erhalten Studierende Unterstützung für einen Teil ihres Studiums in einem anderen europäischen Land. So lernen sie eine andere Sprache und einen neuen Hochschulalltag kennen.',
    effect:
      'Das Projekt „Europäischer Bildungsaustausch“ öffnet. Jedes Forschungszentrum produziert in dieser Runde ein zusätzliches Wissen.',
    source: sources.eighties,
  },
  {
    year: 1989,
    date: '1989',
    title: 'Fall der Berliner Mauer',
    focus: 'Berlin',
    text: 'Am Abend des 9. November versammeln sich Tausende an den Berliner Grenzübergängen. Als sich die Schranken öffnen, können Familien und Freunde einander wieder frei begegnen.',
    effect:
      'Der Industrieaufschlag auf Ost-West-Routen entfällt. Die Stabilität steigt um eins. Das grenzüberschreitende Verkehrsnetz öffnet für Beiträge.',
    source: sources.wall,
  },
  {
    year: 1995,
    date: '1993 / 1995',
    title: 'Maastricht und Schengen',
    focus: 'Brüssel',
    text: '1993 begründet der Vertrag von Maastricht die Europäische Union. 1995 setzen sieben Staaten ein anderes Abkommen um. Wer zwischen ihnen reist, passiert die Binnengrenzen in der Regel ohne Passkontrolle.',
    effect:
      'Die erste neue Route jeder Delegation kostet in dieser Runde ein Kapital weniger. Eine Handelsaktion erlaubt einen zusätzlichen Vorschlag.',
    source: sources.nineties,
  },
  {
    year: 2002,
    date: '2002',
    title: 'Der Euro wird Bargeld',
    focus: 'Frankfurt',
    text: 'In zwölf Ländern wechseln am 1. Januar die Geldscheine und Münzen. Seit 1999 gab es den Euro bereits auf Konten. Andere EU-Staaten nutzen weiterhin eigene Währungen.',
    effect: 'Jede Delegation erhält einmalig zwei Kapital.',
    source: sources.cash,
  },
  {
    year: 2007,
    date: '2004 / 2007',
    title: 'Die große EU-Erweiterung',
    focus: 'Sofia',
    text: '2004 treten zehn Länder bei, darunter Polen, Estland, Malta und Zypern. Am 1. Januar 2007 folgen Bulgarien und Rumänien. Die EU zählt nun 27 Mitglieder.',
    effect:
      'Das Projekt „Europäische Regionalentwicklung“ öffnet. Sofia und Bukarest markieren den zweiten Beitrittsschritt.',
    source: sources.enlargement,
  },
  {
    year: 2010,
    date: '2010',
    title: 'Die Schuldenkrise im Euroraum',
    focus: 'Athen',
    text: 'Nach der weltweiten Finanzkrise geraten die Haushalte mehrerer Staaten im Euroraum unter Druck. Regierungen verhandeln über Finanzhilfen und deren Bedingungen.',
    effect:
      'Die Stabilität sinkt um zwei. Nach den Spielerzügen können die Delegationen einen gemeinsamen Stabilitätsfonds unterstützen.',
    source: sources.crisis,
  },
  {
    year: 2020,
    date: '2020',
    title: 'Ein Europa im Wandel',
    focus: 'London',
    text: 'Am 31. Januar verlässt das Vereinigte Königreich die EU. Ein Austrittsabkommen regelt unter anderem die Rechte betroffener Bürgerinnen und Bürger. London bleibt eine europäische Stadt.',
    effect:
      'Die Stabilität sinkt um eins. Die „Europäische Zukunftsinitiative“ öffnet. London bleibt für Handel und Bau erreichbar.',
    source: sources.brexit,
  },
]

const contextOnly =
  'Dieser Archiveintrag ergänzt den historischen Hintergrund. Er löst keine zusätzliche Aktion aus.'

function entry(
  year: number,
  title: string,
  text: string,
  source: string,
  date = String(year),
  effect = contextOnly
): HistoricalEvent {
  return { year, date, title, text, source, effect, focus: '' }
}

export const archive: HistoricalEvent[] = [
  ...events,
  entry(
    1949,
    'Der Europarat',
    'Seit 1949 arbeiten Staaten im Europarat für Menschenrechte, Demokratie und Rechtsstaatlichkeit. Die Organisation hat ihren Sitz in Straßburg und eigene Verträge. Sie ist von der EU unabhängig.',
    sources.coe
  ),
  entry(
    1958,
    'Die Europäische Kommission',
    'Die Kommission schlägt EU-Gesetze vor und achtet darauf, dass die Mitgliedstaaten das EU-Recht anwenden. Außerdem verwaltet sie den Haushalt und führt EU-Programme durch.',
    sources.commission,
    'Institutionen'
  ),
  entry(
    1958,
    'Der Rat der Europäischen Union',
    'Im Rat der EU vertreten Ministerinnen und Minister ihre Regierungen. Bei Umweltfragen treffen sich etwa die Umweltminister. Der Rat beschließt viele Gesetze gemeinsam mit dem Europäischen Parlament.',
    sources.council,
    'Institutionen'
  ),
  entry(
    1961,
    'Berlin wird durch eine Mauer geteilt',
    'Im August riegelt die DDR die Grenze nach West-Berlin ab. Die Mauer trennt Familien, Freunde und Arbeitswege. Berlin wird zum sichtbaren Zeichen der Teilung Europas im Kalten Krieg.',
    sources.sixties
  ),
  entry(
    1974,
    'Der Europäische Rat',
    'Die Staats- und Regierungschefs geben der EU im Europäischen Rat eine politische Richtung. Zu ihren Gipfeltreffen gehören auch die Spitzen des Europäischen Rates und der Kommission.',
    sources.council,
    'Institutionen'
  ),
  entry(
    1979,
    'Die erste direkte Europawahl',
    'Im Juni wählen die Bürgerinnen und Bürger der neun Mitgliedstaaten ihre Abgeordneten erstmals direkt ins Europäische Parlament. Bis dahin hatten nationale Parlamente ihre Vertreter entsandt.',
    sources.seventies
  ),
  entry(
    1979,
    'Das Europäische Parlament',
    'Die Bevölkerung wählt die Abgeordneten direkt. Sie beraten und beschließen gemeinsam mit dem Rat der EU Gesetze und den EU-Haushalt. Der offizielle Sitz des Parlaments ist Straßburg.',
    sources.parliament,
    'Institutionen'
  ),
  entry(
    1981,
    'Griechenland tritt bei',
    'Nach dem Ende der Militärdiktatur in den 1970er-Jahren nähert sich Griechenland den Europäischen Gemeinschaften an. Am 1. Januar wird es ihr zehntes Mitglied.',
    sources.eighties
  ),
  entry(
    1985,
    'Das Abkommen von Schengen',
    'In dem Ort Schengen in Luxemburg vereinbaren fünf Länder, Kontrollen an ihren gemeinsamen Grenzen schrittweise abzubauen. Zehn Jahre später beginnt die praktische Umsetzung.',
    sources.schengen
  ),
  entry(
    1986,
    'Spanien und Portugal treten bei',
    'Die beiden Länder auf der Iberischen Halbinsel treten am 1. Januar bei. Damit wächst die Gemeinschaft von zehn auf zwölf Mitgliedstaaten.',
    sources.eighties
  ),
  entry(
    1990,
    'Deutsche Wiedervereinigung',
    'Am 3. Oktober tritt die DDR der Bundesrepublik Deutschland bei. Der Tag der Deutschen Einheit erinnert an diesen Schritt, fast elf Monate nach der Öffnung der Berliner Mauer.',
    sources.unity
  ),
  entry(
    1993,
    'Vier Freiheiten im Binnenmarkt',
    'Seit Januar soll der Binnenmarkt Hindernisse für Menschen, Waren, Dienstleistungen und Kapital abbauen. Die gemeinsamen Regeln betreffen auch den Alltag von Beschäftigten und Unternehmen.',
    sources.nineties
  ),
  entry(
    1995,
    'Österreich, Finnland und Schweden',
    'Drei Länder treten am 1. Januar der EU bei. Österreich, Finnland und Schweden erhöhen die Zahl der Mitgliedstaaten auf 15.',
    sources.nineties
  ),
  entry(
    1999,
    'Der Euro auf dem Konto',
    'In elf Ländern beginnt die gemeinsame Währung als Buchgeld. Der Euro dient zunächst etwa für Überweisungen. An der Ladenkasse wechseln Scheine und Münzen erst drei Jahre später.',
    sources.euro
  ),
  entry(
    2004,
    'Zehn Länder treten bei',
    'Estland, Lettland, Litauen, Malta, Polen, die Slowakei, Slowenien, Tschechien, Ungarn und Zypern treten gemeinsam bei. Ihre Interessen und Erfahrungen prägen von nun an die Entscheidungen der Union mit.',
    sources.enlargement
  ),
  entry(
    2007,
    'Bulgarien und die Europäische Union',
    'Bulgarien nimmt seit seinem Beitritt an Entscheidungen im Rat und im Parlament teil. In Sofia, der Hauptstadt, und im ganzen Land wird damit ein neues Kapitel der europäischen Zusammenarbeit sichtbar.',
    sources.bulgaria
  ),
  entry(
    2007,
    'Bulgarisch wird EU-Amtssprache',
    'Mit dem Beitritt Bulgariens wird Bulgarisch eine Amtssprache der EU. Auch Rumänisch und Irisch erhalten 2007 diesen Status. EU-Gesetze erscheinen in allen Amtssprachen.',
    sources.languages
  ),
  entry(
    2009,
    'Der Vertrag von Lissabon',
    'Der 2007 unterzeichnete Reformvertrag tritt am 1. Dezember 2009 in Kraft. Er verändert die Regeln der EU und stärkt die Rolle des Europäischen Parlaments.',
    sources.enlargement
  ),
  entry(
    2013,
    'Kroatien wird Mitglied',
    'Kroatien tritt am 1. Juli als 28. Mitgliedstaat der EU bei. Die Mitgliedschaft folgt auf Verhandlungen über die Übernahme gemeinsamer Regeln.',
    sources.crisis
  ),
  entry(
    2016,
    'Das britische Referendum',
    'Bei der Abstimmung am 23. Juni spricht sich eine Mehrheit für den EU-Austritt aus. Es folgen Verhandlungen. Bis Ende Januar 2020 bleibt das Vereinigte Königreich Mitglied.',
    sources.crisis
  ),
  entry(
    2019,
    'Der Europäische Grüne Deal',
    'Die Kommission stellt einen Plan für den Übergang zu einer klimaneutralen Wirtschaft bis 2050 vor. Er betrifft unter anderem Energie, Verkehr und die Unterstützung betroffener Regionen.',
    sources.green
  ),
  entry(
    2020,
    'Europa und die Europäische Union',
    'Europa ist ein Kontinent. Die EU ist ein Zusammenschluss von Staaten. Norwegen und die Schweiz liegen in Europa und gehörten im gesamten Spielzeitraum nicht zur EU. Das Vereinigte Königreich verlässt sie 2020.',
    sources.nineties,
    'Kartenwissen',
    'Die Karte zeigt moderne Umrisse zur Orientierung. Städte bleiben unabhängig von einer Mitgliedschaft spielbar.'
  ),
  entry(
    2020,
    'EU, Schengen und Eurozone',
    'Die EU verbindet Staaten politisch und wirtschaftlich. Schengen erleichtert Reisen über Binnengrenzen. Die Eurozone umfasst EU-Staaten mit gemeinsamer Währung. So gehörte Bulgarien 2020 zur EU, nutzte aber den Lew und war noch außerhalb des Schengen-Raums.',
    sources.bulgaria,
    'Kartenwissen'
  ),
].sort((a, b) => a.year - b.year)

function question(
  prompt: string,
  options: [string, string, string, string],
  correct: number,
  explanation: string,
  source: string,
  difficulty: Question['difficulty'] = 'Mittel'
): Question {
  return { prompt, options, correct, explanation, source, difficulty }
}

export const questions: Question[] = [
  question(
    'In welchem Jahr endete der Zweite Weltkrieg in Europa?',
    ['1939', '1945', '1949', '1952'],
    1,
    'Im Mai 1945 endete der Krieg in Europa. Der Wiederaufbau begann unter sehr schwierigen Bedingungen.',
    sources.founding,
    'Leicht'
  ),
  question(
    'Was wollte Robert Schuman 1950 gemeinsam verwalten lassen?',
    [
      'Gold und Silber',
      'Getreide und Wein',
      'Kohle und Stahl',
      'Erdöl und Gas',
    ],
    2,
    'Diese beiden Industrien waren wichtig für die Wirtschaft und die Rüstung. Die gemeinsame Kontrolle sollte Frieden sichern.',
    sources.founding
  ),
  question(
    'Wie viele Staaten gründeten die Montanunion?',
    ['Sechs', 'Sieben', 'Neun', 'Zwölf'],
    0,
    'Belgien, die Bundesrepublik Deutschland, Frankreich, Italien, Luxemburg und die Niederlande schlossen den Vertrag.',
    sources.founding
  ),
  question(
    'Warum feiert die EU den Europatag am 9. Mai?',
    [
      'Erste Europawahl',
      'Einführung des Euro',
      'Beitritt Bulgariens',
      'Schuman-Erklärung',
    ],
    3,
    'Am 9. Mai 1950 legte Robert Schuman seinen Plan für eine engere Zusammenarbeit vor.',
    sources.founding,
    'Schwer'
  ),
  question(
    'In welcher Stadt wurden 1957 die Verträge über EWG und Euratom unterzeichnet?',
    ['Maastricht', 'Rom', 'Brüssel', 'Wien'],
    1,
    'Die Römischen Verträge legten die Grundlage für beide Gemeinschaften.',
    sources.founding,
    'Leicht'
  ),
  question(
    'Wofür steht die Abkürzung EWG?',
    [
      'Europäische Währungsgarantie',
      'Einheitliche Warengebühr',
      'Europäische Wirtschaftsgemeinschaft',
      'Europäische Wissensgesellschaft',
    ],
    2,
    'In der Europäischen Wirtschaftsgemeinschaft arbeiteten die Mitgliedstaaten in vielen Wirtschaftsbereichen zusammen.',
    sources.founding
  ),
  question(
    'Wann begann der Bau der Berliner Mauer?',
    ['1945', '1957', '1973', '1961'],
    3,
    'Im August 1961 riegelte die DDR die Grenze nach West-Berlin ab.',
    sources.sixties
  ),
  question(
    'Was änderte sich 1968 durch die Zollunion?',
    [
      'Zölle im Warenhandel zwischen den EWG-Ländern entfielen.',
      'Alle Reisepässe wurden abgeschafft.',
      'Alle Länder erhielten dieselbe Währung.',
      'Die ersten Europawahlen fanden statt.',
    ],
    0,
    'Die Gemeinschaft schaffte ihre Binnenzölle ab und führte einen gemeinsamen Außenzoll ein.',
    sources.sixties
  ),
  question(
    'Welche drei Länder traten 1973 bei?',
    [
      'Belgien, Frankreich, Italien',
      'Dänemark, Irland, Vereinigtes Königreich',
      'Finnland, Schweden, Österreich',
      'Spanien, Portugal, Griechenland',
    ],
    1,
    'Mit diesen drei Staaten wuchsen die Europäischen Gemeinschaften von sechs auf neun Mitglieder.',
    sources.seventies
  ),
  question(
    'Was geschah bei der Europawahl 1979 zum ersten Mal?',
    [
      'Frauen durften wählen.',
      'Der Euro wurde gewählt.',
      'Die Wahl fand in allen europäischen Staaten statt.',
      'Die Bevölkerung wählte die Abgeordneten direkt.',
    ],
    3,
    'Die Abgeordneten des Europäischen Parlaments erhielten 1979 erstmals ein direktes Mandat der Wählerinnen und Wähler.',
    sources.seventies
  ),
  question(
    'Welches Land wurde 1981 das zehnte Mitglied der Europäischen Gemeinschaften?',
    ['Griechenland', 'Spanien', 'Bulgarien', 'Österreich'],
    0,
    'Griechenland trat am 1. Januar 1981 bei.',
    sources.eighties
  ),
  question(
    'Welche beiden Staaten traten 1986 gemeinsam bei?',
    [
      'Irland und Dänemark',
      'Malta und Zypern',
      'Spanien und Portugal',
      'Bulgarien und Rumänien',
    ],
    2,
    'Die Erweiterung um die beiden Staaten der Iberischen Halbinsel erhöhte die Mitgliederzahl auf zwölf.',
    sources.eighties
  ),
  question(
    'Welchen Austausch fördert Erasmus seit 1987?',
    ['Banknoten', 'Studierende an Hochschulen', 'Zollsätze', 'Stromreserven'],
    1,
    'Erasmus fördert Studienaufenthalte an Hochschulen in anderen europäischen Ländern.',
    sources.eighties,
    'Leicht'
  ),
  question(
    'In welchem Land liegt der Ort Schengen?',
    ['Luxemburg', 'Belgien', 'Frankreich', 'Schweiz'],
    0,
    'Fünf Länder unterschrieben dort 1985 das Abkommen über den schrittweisen Abbau von Grenzkontrollen.',
    sources.schengen,
    'Schwer'
  ),
  question(
    'Wann öffneten sich die Übergänge der Berliner Mauer?',
    ['3. Oktober 1990', '1. Januar 1993', '9. November 1989', '9. Mai 1985'],
    2,
    'Am Abend des 9. November 1989 konnten Menschen von Ost-Berlin nach West-Berlin gelangen.',
    sources.wall,
    'Leicht'
  ),
  question(
    'Woran erinnert der 3. Oktober 1990?',
    [
      'Gründung des Europarates',
      'Vertrag von Lissabon',
      'Beginn des Binnenmarkts',
      'Deutsche Wiedervereinigung',
    ],
    3,
    'An diesem Tag trat die DDR der Bundesrepublik bei.',
    sources.unity
  ),
  question(
    'Welcher Vertrag begründete 1993 die Europäische Union?',
    [
      'Vertrag von Amsterdam',
      'Vertrag von Maastricht',
      'Schengener Abkommen',
      'Vertrag von Lissabon',
    ],
    1,
    'Der Vertrag über die Europäische Union wurde 1992 unterzeichnet und trat 1993 in Kraft.',
    sources.nineties
  ),
  question(
    'Was gehört zu den vier Freiheiten des Binnenmarkts?',
    [
      'Freier Verkehr von Waren',
      'Gebührenfreies Parken',
      'Kostenlose Energie',
      'Kostenlose Bahnfahrten',
    ],
    0,
    'Zum Binnenmarkt gehören der freie Verkehr von Waren, Personen, Dienstleistungen und Kapital.',
    sources.nineties
  ),
  question(
    'Welche drei Länder wurden 1995 EU-Mitglieder?',
    [
      'Norwegen, Schweden, Island',
      'Irland, Dänemark, Finnland',
      'Spanien, Italien, Portugal',
      'Österreich, Finnland, Schweden',
    ],
    3,
    'Mit diesem Beitritt stieg die Zahl der EU-Mitgliedstaaten auf 15.',
    sources.nineties
  ),
  question(
    'Was begann für Reisende in sieben Staaten im März 1995?',
    [
      'Zahlungen mit Euro-Münzen',
      'Kostenlose Bahnfahrten',
      'Reisen über die Binnengrenzen ohne reguläre Passkontrolle',
      'Gemeinsame Führerscheinprüfungen',
    ],
    2,
    'Sieben Länder setzten das Schengener Abkommen praktisch um.',
    sources.nineties
  ),
  question(
    'In welcher Form wurde der Euro 1999 eingeführt?',
    ['Als Buchgeld', 'Als Münze', 'Als Banknote', 'Als Briefmarke'],
    0,
    'Zunächst konnte man in Euro rechnen und Geld überweisen. Das Bargeld folgte 2002.',
    sources.euro,
    'Leicht'
  ),
  question(
    'Wann kamen die ersten Euro-Banknoten in Umlauf?',
    ['1993', '2002', '1999', '2007'],
    1,
    'Zwölf Länder führten Euro-Banknoten und Euro-Münzen am 1. Januar 2002 ein.',
    sources.cash,
    'Leicht'
  ),
  question(
    'Wie viele Staaten traten am 1. Mai 2004 der EU bei?',
    ['Zwei', 'Fünf', 'Zehn', 'Zwölf'],
    2,
    'Unter den zehn neuen Mitgliedern waren acht Staaten Mittel- und Osteuropas sowie Malta und Zypern.',
    sources.enlargement
  ),
  question(
    'Wann wurde Bulgarien EU-Mitglied?',
    ['1995', '2004', '2013', '2007'],
    3,
    'Die Mitgliedschaft begann am 1. Januar 2007.',
    sources.bulgaria,
    'Leicht'
  ),
  question(
    'Welches Land trat gemeinsam mit Bulgarien der EU bei?',
    ['Polen', 'Rumänien', 'Slowenien', 'Ungarn'],
    1,
    'Mit Bulgarien und Rumänien wuchs die EU 2007 auf 27 Mitgliedstaaten.',
    sources.enlargement
  ),
  question(
    'Welche Sprache wurde 2007 mit Bulgarisch und Rumänisch zur EU-Amtssprache?',
    ['Irisch', 'Norwegisch', 'Isländisch', 'Kroatisch'],
    0,
    'Irisch erhielt 2007 diesen Status. Irland war bereits seit 1973 Mitglied.',
    sources.languages,
    'Schwer'
  ),
  question(
    'In welchem Jahr trat der Vertrag von Lissabon in Kraft?',
    ['1999', '2004', '2007', '2009'],
    3,
    '2007 unterzeichneten die Mitgliedstaaten den Vertrag. In Kraft trat er am 1. Dezember 2009.',
    sources.enlargement,
    'Schwer'
  ),
  question(
    'Warum verhandelten europäische Regierungen 2010 über Finanzhilfen?',
    [
      'Wegen der ersten Europawahl',
      'Wegen neuer Banknoten',
      'Wegen der Schuldenkrise',
      'Wegen der Zollunion',
    ],
    2,
    'Einige Staaten hatten nach der Finanzkrise große Schwierigkeiten, ihre Haushalte zu finanzieren.',
    sources.crisis
  ),
  question(
    'Welches Land wurde 2013 das 28. EU-Mitglied?',
    ['Kroatien', 'Serbien', 'Norwegen', 'Albanien'],
    0,
    'Kroatien trat am 1. Juli 2013 bei.',
    sources.crisis
  ),
  question(
    'In welchem Jahr stimmte eine britische Mehrheit für den EU-Austritt?',
    ['2013', '2016', '2019', '2020'],
    1,
    'Das Referendum fand im Juni 2016 statt. Der Austritt folgte 2020.',
    sources.crisis
  ),
  question(
    'Welches Ziel beschreibt der Europäische Grüne Deal von 2019?',
    [
      'Eine neue Währung',
      'Ein gemeinsames Wahldatum',
      'Einheitliche Schulbücher',
      'Eine klimaneutrale Wirtschaft bis 2050',
    ],
    3,
    'Die Kommission schlug Veränderungen etwa in Verkehr, Industrie und Energieversorgung vor.',
    sources.green
  ),
  question(
    'Wann verließ das Vereinigte Königreich die EU?',
    ['1. Mai 2004', '23. Juni 2016', '31. Januar 2020', '1. Juli 2013'],
    2,
    'Nach mehreren Jahren der Verhandlungen endete die britische Mitgliedschaft am 31. Januar 2020.',
    sources.brexit,
    'Leicht'
  ),
  question(
    'In welcher Stadt befindet sich der offizielle Sitz des Europäischen Parlaments?',
    ['Straßburg', 'Brüssel', 'Luxemburg', 'Frankfurt'],
    0,
    'Das Parlament arbeitet an mehreren Orten. Straßburg ist sein offizieller Sitz.',
    sources.seat
  ),
  question(
    'Welche Institution schlägt in der Regel neue EU-Gesetze vor?',
    [
      'Europäischer Rat',
      'Europäische Zentralbank',
      'Europarat',
      'Europäische Kommission',
    ],
    3,
    'Die Kommission legt Entwürfe vor. Das Parlament und der Rat der EU beraten darüber.',
    sources.commission
  ),
  question(
    'Wer vertritt die Mitgliedstaaten im Rat der Europäischen Union?',
    [
      'Direkt gewählte Europaabgeordnete',
      'Fachministerinnen und Fachminister',
      'Richterinnen und Richter',
      'Leitungen der Zentralbanken',
    ],
    1,
    'Die Besetzung des Rates richtet sich nach dem Thema. Über Landwirtschaft beraten beispielsweise die zuständigen Ministerinnen und Minister.',
    sources.council
  ),
  question(
    'Welche Aufgabe hat der Europäische Rat?',
    [
      'Euro-Banknoten drucken',
      'Menschenrechtsbeschwerden entscheiden',
      'Politische Prioritäten der EU festlegen',
      'Abgeordnete für das Parlament wählen',
    ],
    2,
    'Die Staats- und Regierungschefs beraten im Europäischen Rat über die politische Richtung der Union.',
    sources.council
  ),
  question(
    'Welche Organisation ist von der EU unabhängig?',
    ['Europäische Kommission', 'Europarat', 'Europäischer Rat', 'Rat der EU'],
    1,
    'Der Europarat setzt sich als eigene Organisation für Menschenrechte, Rechtsstaatlichkeit und Demokratie ein.',
    sources.coe
  ),
  question(
    'Was zeigen die Motive auf den Euro-Banknoten als Zeichen der Verbindung?',
    [
      'Porträts von Kanzlern',
      'Abbildungen von Schlachten',
      'Karten von Hauptstädten',
      'Brücken',
    ],
    3,
    'Die Brücken auf den Banknoten stehen für Zusammenarbeit und den Austausch zwischen Menschen.',
    'https://www.ecb.europa.eu/euro/banknotes/current/html/index.de.html',
    'Leicht'
  ),
]
