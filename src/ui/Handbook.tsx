import { useEffect, useRef, useState, type ReactNode } from 'react'
import { labels, resources, type Resource } from '../engine/model'
import { ActionToken, ResourceToken } from './Tokens'
import { Landmark } from './Landmarks'
import { Piece } from './Art'
import './handbook.css'
import { BALANCE_V4 } from '../engine/balance'
import { costText } from '../engine/model'
import { roles } from '../data/roles'
import { specials } from '../data/specials'

const B = BALANCE_V4
type Chapter = {
  id: string
  title: string
  caption: string
  lead: string
  entries: string[][]
  /** Nur in diesen Modi relevant; ohne Angabe gilt das Kapitel für alle. */
  modes?: ('classic' | 'strategy' | 'learn')[]
  /** Bild eines anderen Kapitels wiederverwenden */
  art?: string
  /** Nur ab Regelversion 4 (EUROPA 4.0) */
  v4?: boolean
}

const base: Chapter[] = [
  {
    id: 'welcome',
    title: 'Willkommen in EUROPA',
    caption: 'Jede eigene Verbindung eröffnet neue Bauplätze.',
    lead: 'Du führst eine Delegation durch Europa. Entscheide, welche Stadt du entwickelst und wann sich Zusammenarbeit lohnt.',
    entries: [
      [
        'Dein Ziel',
        'Sammle Europapunkte durch Gebäude, Verbindungen und erfüllte Ziele. Auch Beiträge zu vollendeten Projekten zählen.',
      ],
      [
        'Euer Europa',
        'Alle teilen sich die Stabilität. Erreicht sie am Rundenende null, verlieren die Delegationen gemeinsam.',
      ],
      [
        'Deine erste Partie',
        'Klassisch dauert acht Runden. Im Strategiemodus spielt ihr zwölf Runden mit zusätzlichen Möglichkeiten. In der Lernpartie übst du deine ersten Entscheidungen.',
      ],
    ],
  },
  {
    id: 'setup',
    title: 'Der Spielaufbau',
    caption:
      'Karte und Kompass liegen in der Mitte. Jede Delegation hat ihren eigenen Platz am Rand.',
    lead: 'Vier bis sechs Delegationen sitzen am Tisch. Deine Farbe und dein Zeichen helfen dir, deine Figuren wiederzufinden.',
    entries: [
      [
        'Auf dem Brett',
        'Städte sind Bauplätze. Linien zeigen mögliche Verbindungen. Der Europakompass gibt jedem Zug einen eigenen Impuls.',
      ],
      [
        'An deinem Platz',
        'Du siehst deine Vorräte, Punkte, Ziele und Aktionsmarker. Die Startvertretungen zeigen dir, wo du dein Netz erweitern kannst.',
      ],
      [
        'Bei den anderen',
        'Die Punktestände der anderen Delegationen sind öffentlich. Ihre persönlichen Zielkarten bleiben verdeckt.',
      ],
    ],
  },
  {
    id: 'income',
    title: 'Ressourcen und Figuren',
    caption:
      'Die vier Güter sehen verschieden aus. Ihre Namen stehen immer beim Bestand.',
    lead: 'Deine Standorte bestimmen, welche Waren du in der nächsten Einnahmenphase bekommst.',
    entries: [
      [
        'Vier Güter',
        'Mit Kapital bezahlst du Vorhaben. Industrie brauchst du für Verbindungen und Gebäude. Wissen hilft bei Forschung, Diplomatie bei Kultur und Zusammenarbeit.',
      ],
      [
        'Was produziert?',
        'Eine Handelsvertretung liefert ein Gut ihrer Stadt. Ein Handelszentrum liefert zwei. Forschung bringt zusätzlich Wissen und Kultur bringt Diplomatie.',
      ],
      [
        'Was passt ins Lager?',
        'Du kannst acht Einheiten je Gut lagern. Öffne eine Ressource, um ihre Herkunft zu sehen. Bei einem fast vollen Lager lohnt sich ein Tausch.',
      ],
    ],
  },
  {
    id: 'turn',
    title: 'So läuft dein Zug ab',
    caption:
      'Drehe den Kompass. Die beiden Aktionsmarker geben dir Raum für zwei Entscheidungen.',
    lead: 'Eine Runde beginnt mit Geschichte und Einnahmen. Danach spielen die Delegationen nacheinander.',
    entries: [
      [
        '1 · Drehen',
        'Wenn du am Zug bist, drehe den Europakompass. Lies den kurzen Hinweis zur Wirkung für diesen Zug.',
      ],
      [
        '2 · Entscheiden',
        'Du hast zwei Aktionen. Du kannst bauen, eine Verbindung legen oder investieren. Dir fehlt ein Gut? Nutze den Handel oder beschaffe einmal mit einem Aktionsmarker eine Ressource.',
      ],
      [
        '3 · Abschließen',
        'Prüfe deine verbleibenden Marker und beende deinen Zug. Dann spielt die nächste Delegation.',
      ],
    ],
  },
  {
    id: 'build',
    title: 'Bauen und Verbinden',
    caption:
      'Eine Verbindung erschließt den Bauplatz. Erst das Gebäude liefert die Ware.',
    lead: 'Von deinen eigenen Standorten aus wächst dein Netz. Für die nächste Stadt brauchst du einen Weg dorthin.',
    entries: [
      [
        'Standort wählen',
        'Wähle Verbinden und suche eine markierte Strecke an deinem Netz. Du kannst erreichbare Strecken auch in einer Liste auswählen.',
      ],
      [
        'Vorschau prüfen',
        'Die Vorschau nennt Preis, Punkte und den Bestand nach dem Bau. Schau auch auf den Ertrag in den folgenden Runden. Kompass und Geschichte können den Preis ändern.',
      ],
      [
        'Vertretung setzen',
        'Wähle Bauen und die neu erreichte Stadt. Ist ein Platz frei und reicht dein Vorrat, bestätige den Bau. Ab der nächsten Einnahmenphase hilft dir dieser Standort.',
      ],
    ],
  },
  {
    id: 'trade',
    title: 'Mit anderen handeln',
    caption:
      'Beispielangebot: Eine Delegation bietet Industrie und fragt nach Wissen.',
    lead: 'Deine Städte liefern unterschiedliche Güter. Mit einem Tausch kannst du ein Vorhaben noch in diesem Zug finanzieren.',
    entries: [
      [
        'Direktes Angebot',
        'Wähle eine Delegation, deine Ware und die gewünschte Gegenleistung. Prüfe beide Mengen. Erst wenn beide Seiten zustimmen, wechseln die Waren das Lager.',
      ],
      [
        'Am Markt',
        'Vor 1968 kosten die meisten Marktgeschäfte vier gleiche Güter für ein anderes. Danach gilt der Grundkurs drei zu eins. Prüfe vor dem Tausch den angezeigten Kurs.',
      ],
      [
        'Gut verhandeln',
        'Der Handel hat ein eigenes Limit pro Zug. Du kannst also handeln und danach noch bauen, wenn du einen Aktionsmarker übrig hast.',
      ],
    ],
  },
  {
    id: 'projects',
    title: 'In Europa investieren',
    caption: 'Der letzte freie Platz schließt das gemeinsame Vorhaben ab.',
    lead: 'Mit einem Projekt können mehrere Delegationen gemeinsam punkten und Europas Stabilität stärken.',
    entries: [
      [
        'Ein Projekt finden',
        'Öffne Investieren. Die historische Epoche bestimmt, welche Projekte verfügbar sind. Die Karte zeigt die Beiträge und freien Plätze.',
      ],
      [
        'Einen Beitrag leisten',
        'Prüfe Preis und Fortschritt. Dein Beitrag setzt einen eigenen Marker. Auch die anderen Delegationen können sich beteiligen.',
      ],
      [
        'Das Ergebnis sehen',
        'Sobald genügend Marker liegen, ist das Projekt fertig. Die Teilnehmenden erhalten Punkte für ihre eigenen Beiträge. In Strategie kannst du außerdem in Technologien investieren.',
      ],
    ],
  },
  {
    id: 'compass',
    title: 'Der Europakompass',
    caption:
      'Acht Sektoren, eine Nadel. Das markierte Feld gilt für den laufenden Zug.',
    lead: 'Vor deinen beiden Aktionen drehst du einmal. Das Ergebnis gilt für deine Delegation bis zum Zugende.',
    entries: [
      [
        'Eine Gelegenheit',
        'Ein Sektor kann etwa einen Bau verbilligen, bei der Beschaffung helfen oder einen Tausch attraktiver machen. Lies die Wirkung, bevor du dich entscheidest.',
      ],
      [
        'Eine Herausforderung',
        'Ein Engpass kann einen Bau verteuern. Vergleiche den neuen Preis mit einer Verbindung oder einem Projekt. Auch Handeln und Beschaffen bleiben mögliche Antworten.',
      ],
      [
        'Der Preis am Brett',
        'Die Aktionsvorschau berücksichtigt den aktiven Effekt. Du siehst vor der Bestätigung, wie viel dein Vorhaben jetzt kostet.',
      ],
      [
        'Verschieden große Felder',
        'Jedes Feld ist so groß wie seine Chance. Die aktuelle Epoche vergrößert ein passendes Feld. Nach einer Herausforderung kommt für dich keine zweite direkt danach. Im Kompassfenster stehen die genauen Prozente.',
      ],
    ],
  },
  {
    id: 'history',
    title: 'Historische Epochen',
    caption:
      '1945, 1957 und 1989 sind drei Stationen auf dem Weg durch sechs Epochen.',
    lead: 'Die Partie führt vom Wiederaufbau nach 1945 bis ins Jahr 2020. In jeder Epoche ändern sich die Möglichkeiten am Brett.',
    entries: [
      [
        'Zuerst die Geschichte',
        'Eine historische Karte erklärt, was in Europa geschah. Den Hintergrund und die Quelle findest du in der Chronik.',
      ],
      [
        'Dann die Spielwirkung',
        '1957 werden Handelszentren möglich. 1989 fällt im Spiel der Aufschlag für betroffene Ost-West-Verbindungen weg. Prüfe deine Pläne nach einem neuen Ereignis.',
      ],
      [
        'Was die Karte zeigt',
        'Die Ländergrenzen helfen bei der Orientierung. Europa umfasst auch Staaten außerhalb der Europäischen Union. Eine Stadt auf dem Brett steht für einen geografischen Standort.',
      ],
    ],
  },
  {
    id: 'score',
    title: 'Wer gewinnt?',
    caption:
      'Gebäude, Verbindungen und gemeinsame Vorhaben füllen dein Punktekonto.',
    lead: 'Bleibt Europa stabil, gewinnt die Delegation mit den meisten Europapunkten nach der Endwertung.',
    entries: [
      [
        'Während der Partie',
        'Du sammelst Punkte für Bauten, Verbindungen und erfüllte Ziele. Bei einem Projekt zählen deine Beiträge, sobald es fertig ist.',
      ],
      [
        'Am Ende',
        'Zusatzpunkte können die Reihenfolge noch ändern. Die Endwertung zeigt dir getrennt, aus welchen Bereichen deine Punkte kommen.',
      ],
      [
        'Bei Gleichstand',
        'Zuerst entscheiden erfüllte Ziele, danach Beiträge zu fertigen Projekten und schließlich die Vorräte. Sind alle Werte gleich, teilen sich die Delegationen den Sieg.',
      ],
    ],
  },
  {
    id: 'example',
    title: 'Eine Runde am Tisch',
    caption:
      'Ein möglicher Weg vom ersten Blick aufs Lager bis zur neuen Vertretung.',
    lead: 'Stell dir vor, du möchtest eine neue Stadt erreichen und dort eine Handelsvertretung errichten.',
    entries: [
      [
        'Vor deinem Zug',
        'Lies die historische Karte und sieh dir die Auszahlungen an. Eine deiner Vertretungen liefert Industrie. Du legst sie für die Strecke zurück.',
      ],
      [
        'Dein erster Schritt',
        'Drehe den Kompass und prüfe den Streckenpreis. Fehlt dir noch ein Gut, biete einer anderen Delegation einen Tausch an. Bestätige dann die Verbindung.',
      ],
      [
        'Dein zweiter Schritt',
        'Öffne die erreichte Stadt. Reicht dein Vorrat, errichte die Vertretung. Spätestens bei den nächsten Einnahmen kannst du ihren Beitrag im Beleg sehen.',
      ],
    ],
  },
  {
    id: 'faq',
    title: 'Häufige Fragen',
    caption:
      'Kompass, Vorräte und freie Aktionsmarker helfen dir bei der Entscheidung.',
    lead: 'Diese Fragen tauchen oft in der ersten Partie auf.',
    entries: [
      [
        'Warum kann ich hier nicht bauen?',
        'Prüfe den Anschluss an dein Netz, einen freien Platz und deinen Vorrat. Der Hinweis in der Vorschau nennt dir die fehlende Voraussetzung.',
      ],
      [
        'Was mache ich mit nur einem fehlenden Gut?',
        'Frage eine Delegation nach einem Tausch, prüfe den Marktkurs oder beschaffe einmal in deinem Zug eine Ressource mit einem Aktionsmarker.',
      ],
      [
        'Warum bekomme ich weniger als erwartet?',
        'Die Einnahmenansicht nennt alle Quellen. Ist ein Lager voll, verfällt der Überschuss. Historische Ereignisse können den Ertrag verändern.',
      ],
      [
        'Kann ich die Ansicht wechseln?',
        'Ja. Wechsel zwischen Tischansicht, Übersicht und klassischer Karte. Deine Partie läuft mit demselben Spielstand weiter.',
      ],
    ],
  },
]

const extra: Record<string, Chapter> = {
  quickstart: {
    id: 'quickstart',
    title: 'Schnellstart · Dein erster Zug',
    art: 'example',
    caption: 'Drehen, zwei Aktionen, Zug beenden. Mehr brauchst du für den Anfang nicht.',
    lead: 'Du willst sofort loslegen? Diese Seite reicht für die ersten Runden. Alles Weitere kannst du später nachlesen.',
    entries: [
      ['1 · Lies die Ereigniskarte', 'Jede Runde beginnt mit einem echten Ereignis aus der europäischen Geschichte. Darunter steht, was es im Spiel bewirkt.'],
      ['2 · Drehe den Kompass', 'Die Leiste unten sagt dir „Du bist am Zug!“. Drehe dann den Europakompass. Sein Feld gilt nur für deinen Zug.'],
      ['3 · Nutze zwei Aktionen', 'Lege eine Verbindung zu einer neuen Stadt und baue dort eine Handelsvertretung. Ein Handel kostet keine Aktion.'],
      ['4 · Beende den Zug', 'Die Vorschau zeigt vor jeder Bestätigung Preis, Punkte und dein Lager danach. Danach spielen die anderen Delegationen.'],
    ],
  },
  buildings: {
    id: 'buildings',
    title: 'Gebäude und Ausbauten',
    art: 'build',
    caption: 'Vertretung, Handelszentrum, Forschung und Kultur sind vier Figuren auf derselben Stadt.',
    lead: 'In einer Stadt beginnt alles mit einer Handelsvertretung. Danach kannst du sie ausbauen oder erweitern.',
    entries: [
      ['Handelsvertretung', 'Kostet ' + costText(B.costs.office) + ' und bringt ' + B.points.office + ' Europapunkt. Sie liefert jede Runde das Gut ihrer Stadt.'],
      ['Handelszentrum', 'Ab 1957 kannst du eine Vertretung ausbauen. Kosten: ' + costText(B.costs.center) + '. In EUROPA 4.0 bringt der Ausbau ' + B.points.center + ' Europapunkte und ein zweites Gut.'],
      ['Forschung und Kultur', 'Forschungszentrum: ' + costText(B.costs.research) + ', ' + B.points.research + ' Europapunkte und zusätzliches Wissen. Kulturzentrum: ' + costText(B.costs.culture) + ', ' + B.points.culture + ' Europapunkte und zusätzliche Diplomatie.'],
      ['Dein Figurenvorrat', 'Du hast ' + B.figures.office + ' Vertretungen, ' + B.figures.center + ' Handelszentren, ' + B.figures.research + ' Forschungs- und ' + B.figures.culture + ' Kulturzentren sowie ' + B.figures.route + ' Verbindungen. Dein Tableau zeigt den Rest.'],
    ],
  },
  market: {
    id: 'market',
    title: 'Markt und Beschaffung',
    art: 'trade',
    caption: 'Der Markt tauscht sofort, aber teuer. Die Beschaffung ist eine Notlösung.',
    lead: 'Nicht jede Delegation hat das passende Gut. Dann helfen der Markt oder eine Beschaffung.',
    entries: [
      ['Markttausch', 'Vor 1968 tauschst du ' + B.market.early + ' gleiche Güter gegen 1 anderes, danach ' + B.market.customs + ' zu 1. Ein Markttausch ersetzt deine Handelsmöglichkeit in diesem Zug.'],
      ['Beschaffung', 'Für einen Aktionsmarker nimmst du 1 Gut aus der Bank. In EUROPA 4.0 geht das nur, wenn du gerade kein Gebäude, keine Verbindung und keinen Projektbeitrag bezahlen kannst.'],
      ['Volle Lager', 'Jedes Gut passt höchstens ' + B.cap + '-mal in dein Lager. Was darüber hinaus produziert wird, verfällt. Tausche Überschüsse rechtzeitig.'],
    ],
  },
  stability: {
    id: 'stability',
    title: 'Stabilität und Krisen',
    art: 'projects',
    caption: 'Alle teilen sich eine Stabilitätsleiste von 0 bis 10.',
    lead: 'Europa beginnt mit ' + B.stability.start + ' Stabilität. Fällt sie auf null, verlieren alle Delegationen gemeinsam.',
    entries: [
      ['Was stärkt Europa?', 'Ein vollendetes Gemeinschaftsprojekt bringt +1 Stabilität. Mehrere Projekte in derselben Runde bringen zusammen höchstens +' + B.project.stabilityPerRound + '.'],
      ['Was schwächt Europa?', 'Manche Ereignisse kosten Stabilität. Ab Runde ' + B.stability.tensionFrom + ' wächst außerdem die Spannung: Wird in einer Runde kein Projekt vollendet, sinkt die Stabilität um ' + B.stability.tension + '.'],
      ['Der Rettungsfonds', 'Bei ' + B.stability.crisis + ' oder weniger könnt ihr am Rundenende je ' + B.fund.cost + ' Kapital oder ' + B.fund.cost + ' Diplomatie einzahlen. Genug Beiträge bringen +' + B.fund.gain + '. Scheitert der Fonds, sinkt die Stabilität um ' + B.fund.failure + '.'],
    ],
  },
  goals: {
    id: 'goals',
    title: 'Persönliche Ziele',
    art: 'score',
    caption: 'Zwei verdeckte Zielkarten geben deiner Delegation eine Richtung.',
    lead: 'Zu Beginn erhältst du persönliche Ziele. Nur du kennst sie.',
    entries: [
      ['Ziele erfüllen', 'Unter „Meine Ziele“ siehst du deinen Fortschritt. In EUROPA 4.0 werden erfüllte Ziele in jedem Modus sofort gutgeschrieben.'],
      ['Ziele und Aufträge', 'Persönliche Ziele sind geheim und nur für dich. Öffentliche Aufträge sehen alle, und wer zuerst fertig ist, bekommt die Punkte.'],
    ],
  },
  orders: {
    id: 'orders',
    v4: true,
    title: 'Öffentliche Aufträge',
    art: 'score',
    modes: ['classic', 'strategy'],
    caption: 'Drei offene Auftragskarten liegen für alle sichtbar aus.',
    lead: 'Europa sucht Delegationen für konkrete Aufgaben. Wer einen Auftrag zuerst erfüllt, erhält seine Punkte sofort.',
    entries: [
      ['Ab jetzt zählt es', 'Bei vielen Karten zählt nur, was nach dem Aufdecken geschieht. Frühere Bauten zählen dann nicht. Das steht auf der Karte.'],
      ['Besitzkarten', 'Andere Karten fragen nach deinem Besitz, etwa Niederlassungen in mehreren Regionen. Erfüllt jemand eine solche Karte schon beim Aufdecken, wird sie ersetzt.'],
      ['Wer bekommt die Punkte?', 'Die Prüfung läuft nach jeder Aktion. Erfüllen mehrere Delegationen gleichzeitig, gewinnt die aktive Delegation. Danach wird eine neue Karte aufgedeckt.'],
    ],
  },
  specials: {
    id: 'specials',
    v4: true,
    title: 'Besondere Bauwerke',
    art: 'welcome',
    modes: ['classic', 'strategy'],
    caption: 'Reale Bauwerke wie Atomium oder Öresundbrücke kann je nur eine Delegation errichten.',
    lead: 'Mit der passenden Epoche werden berühmte Bauwerke freigeschaltet. Du brauchst eine eigene Vertretung in der Stadt.',
    entries: [
      ...specials.map((x) => [x.name + ' · eröffnet ' + x.opened, x.cities.join(' oder ') + ' · ' + costText(x.cost) + ' · ' + x.effect]),
      ['Regeln', 'Höchstens zwei freie Bauwerke sind gleichzeitig verfügbar. Jedes Bauwerk kann nur einmal errichtet werden.'],
    ],
  },
  roles: {
    id: 'roles',
    v4: true,
    title: 'Spezialisierungen',
    art: 'setup',
    modes: ['classic', 'strategy'],
    caption: 'Jede Delegation hat genau eine kleine Stärke.',
    lead: 'Du wählst deine Spezialisierung vor der Partie. Die Bots erhalten zufällig eine andere. Rabatte aus Rolle, Kompass und Technik sind zusammen begrenzt.',
    entries: [
      ...roles.map((r) => [r.short, r.text]),
      ['Rabattgrenze', 'Im klassischen Spiel sinkt der Preis eines Vorhabens durch Rabatte um höchstens ' + B.maxDiscount.classic + ' Gut, im Strategiemodus um höchstens ' + B.maxDiscount.strategy + '. Historische Ereignisse zählen nicht mit.'],
    ],
  },
  decisions: {
    id: 'decisions',
    v4: true,
    title: 'Historische Entscheidungen',
    art: 'history',
    modes: ['classic', 'strategy'],
    caption: 'Bei 1957, 1989, 2002 und 2010 entscheidet jede Delegation über ihre Reaktion.',
    lead: 'Nach einigen Ereignissen wählst du eine von zwei oder drei Möglichkeiten. Die Geschichte selbst ändert sich dabei nicht.',
    entries: [
      ['Wie es abläuft', 'Alle Delegationen wählen nacheinander. Jede Möglichkeit nennt Kosten und Ertrag. Wählen genug Delegationen eine gemeinsame Antwort, gewinnt Europa Stabilität.'],
      ['Warum es zählt', 'Eine Entscheidung kann Güter tauschen, Europapunkte bringen oder Europa stabiler machen. Prüfe dein Lager vor der Wahl.'],
    ],
  },
  strategy: {
    id: 'strategy',
    title: 'Strategiemodus · Forschung und Versammlung',
    art: 'projects',
    modes: ['strategy'],
    caption: 'Zwölf Runden, Technologien und eine Versammlung der Delegationen.',
    lead: 'Der Strategiemodus dauert zwölf Runden und bietet zusätzliche Möglichkeiten.',
    entries: [
      ['Technologien', 'Unter „Investieren“ findest du Technologien. Jede bringt einen dauerhaften Vorteil und 1 Europapunkt.'],
      ['Versammlung', 'In einigen Runden stimmen die Delegationen über ein gemeinsames Programm ab. Es braucht mehr als die Hälfte der Stimmen.'],
      ['Planbare Belastungen', 'In den Runden ' + B.pressureRounds.join(' und ') + ' verliert Europa je 2 Stabilität. Plant Projekte rechtzeitig ein.'],
    ],
  },
  modules: {
    id: 'modules',
    v4: true,
    title: 'Strategiemodus · Optionale Module',
    art: 'compass',
    modes: ['strategy'],
    caption: 'Drei Module kannst du in der Spielauswahl zuschalten.',
    lead: 'Diese Module sind standardmäßig aus. Schalte sie unter „Erweiterte Einstellungen“ zu.',
    entries: [
      ['Dynamischer Markt', 'Wird ein Gut am Markt gekauft, wird es für alle um eine Stufe teurer. Zu Rundenbeginn sinkt der Aufschlag wieder.'],
      ['Regionale Entwicklung', 'Drei eigene Gebäude in derselben Region, die durch dein Netz verbunden sind, bringen einmalig 2 Europapunkte.'],
      ['Aufholhilfe', 'Liegt eine Delegation zu Beginn einer Epoche weit zurück, kostet ihr nächstes Gebäude 1 Kapital weniger.'],
    ],
  },
}
const order = [
  'welcome', 'quickstart', 'setup', 'income', 'turn', 'build', 'buildings', 'trade', 'market', 'projects', 'compass',
  'stability', 'goals', 'orders', 'specials', 'roles', 'decisions', 'strategy', 'modules', 'history', 'score', 'faq',
]
export const chapters: Chapter[] = order.map((id) => extra[id] ?? base.find((c) => c.id === id)!)

function Plinth({
  x,
  y,
  children,
}: {
  x: number
  y: number
  children: ReactNode
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="12" rx="43" ry="11" fill="#777152" opacity=".17" />
      <path
        d="m-40 1 36-14 40 14v4L-1 20-40 7z"
        fill="#997c51"
        stroke="#76674e"
      />
      <path d="m-40 1 36-14 40 14L-1 16z" fill="#e1cda1" stroke="#9e8a65" />
      {children}
    </g>
  )
}
function City({ x, y, name }: { x: number; y: number; name: string }) {
  return (
    <Plinth x={x} y={y}>
      <g transform="translate(-32,-37)">
        <Landmark city={name} />
      </g>
    </Plinth>
  )
}
function Office({
  x,
  y,
  color = '#42657a',
  kind = 'office',
}: {
  x: number
  y: number
  color?: string
  kind?: 'office' | 'center' | 'research' | 'culture'
}) {
  return (
    <Plinth x={x} y={y}>
      <g transform="translate(-28,-37) scale(1.3)">
        <Piece kind={kind} color={color} />
      </g>
    </Plinth>
  )
}
function Caption({
  x,
  y,
  children,
}: {
  x: number
  y: number
  children: ReactNode
}) {
  return (
    <text x={x} y={y} textAnchor="middle" className="hb-inklabel">
      {children}
    </text>
  )
}
function Token({
  x,
  y,
  resource,
  size = 66,
}: {
  x: number
  y: number
  resource: Resource
  size?: number
}) {
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2})`}>
      <ResourceToken resource={resource} size={size} />
    </g>
  )
}
function Medallion({
  x,
  y,
  scale = 1,
}: {
  x: number
  y: number
  scale?: number
}) {
  return (
    <g
      transform={`translate(${x},${y}) scale(${scale})`}
      strokeLinejoin="round"
    >
      <ellipse rx="87" ry="73" cy="8" fill="#745938" opacity=".23" />
      <g transform="scale(1 .86)">
        <circle r="81" cy="5" stroke="#77542b" strokeWidth="2" fill="#a87e47" />
        <circle r="81" stroke="#6b5030" strokeWidth="1.5" fill="#eace8b" />
        <circle r="75" fill="#283f43" stroke="#b48b49" strokeWidth="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={'rotate(' + i * 45 + ')'}>
            <path
              d="M0 0 -23-57 A61 61 0 0 1 23-57Z"
              fill={i < 6 ? (i % 2 ? '#53716a' : '#44616a') : '#975c4b'}
              stroke="#dfc48b"
              strokeWidth=".9"
            />
            <path
              d="M0-51v10m-3-7 3-3 3 3"
              fill="none"
              stroke="#ead19a"
              strokeWidth="1.7"
            />
          </g>
        ))}
        {Array.from({ length: 64 }, (_, i) => (
          <path
            key={i}
            d={i % 8 === 0 ? 'M0-72v7' : 'M0-71v3'}
            transform={'rotate(' + (i * 360) / 64 + ')'}
            stroke="#d7bb7f"
            strokeWidth={i % 8 === 0 ? 2 : 1}
          />
        ))}
        <circle r="39" fill="#f3e5bf" stroke="#bf995f" strokeWidth="2" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path
            key={a}
            d="M0-34 5-6 0 0-5-6Z"
            fill={a % 90 === 0 ? '#697d75' : '#c6af7c'}
            transform={'rotate(' + a + ')'}
          />
        ))}
        <g transform="rotate(32)">
          <path
            d="M0 -63 6 0 0 46 -5 0z"
            fill="#724d36"
            opacity=".28"
            transform="translate(2 3)"
          />
          <path d="M0-62 7 0 0 45-6 0Z" fill="#ae543e" stroke="#533f31" />
          <path d="M0-62 0 1-6 0Z" fill="#eea379" />
          <path d="M0 45V0l7 0Z" fill="#fcdf97" />
        </g>
        <circle r="7" fill="#c69d59" stroke="#654b2f" />
        <circle cx="-1" cy="-2" r="2" fill="#ffefc4" />
      </g>
    </g>
  )
}
function Route({ developed = false }: { developed?: boolean }) {
  return (
    <>
      <path
        d="M49 103 C112 105 112 67 178 79 S245 106 273 88"
        stroke="#b89961"
        fill="none"
        strokeWidth="8"
      />
      <path
        d="M49 103 C112 105 112 67 178 79 S245 106 273 88"
        stroke="#f1dfb8"
        fill="none"
        strokeWidth="4"
        strokeDasharray="3 4"
      />
      <City x={63} y={101} name="Wien" />
      <path
        d="M211 83l38-14 36 14-37 14Z"
        fill="#f4e7c7"
        stroke="#866f49"
        strokeWidth="2"
        strokeDasharray="5 3"
      />
      {developed ? (
        <Office x={250} y={78} />
      ) : (
        <path
          d="m246 75 4-2v7l8-3v4l-8 3v7l-4 2v-8l-7 3v-4l7-3Z"
          fill="#60796c"
        />
      )}
      <Caption x={67} y={145}>
        Dein Standort
      </Caption>
      <Caption x={244} y={145}>
        {developed ? 'Neue Vertretung' : 'Freier Bauplatz'}
      </Caption>
    </>
  )
}
function Project({ complete = false }: { complete?: boolean }) {
  return (
    <>
      <g transform="translate(51 64) rotate(-5 106 32)">
        <rect
          x="3"
          y="6"
          width="216"
          height="62"
          rx="5"
          fill="#98835e"
          opacity=".5"
        />
        <rect width="216" height="62" rx="5" fill="#e6d3a9" stroke="#9a8358" />
        <rect
          x="4"
          y="4"
          width="208"
          height="54"
          rx="3"
          fill="none"
          stroke="#a78b59"
        />
        {[0, 1, 2, 3].map((n) => (
          <g key={n} transform={`translate(${40 + n * 45} 31)`}>
            <ellipse
              rx="14"
              ry="11"
              fill="#c3b28e"
              stroke="#9e8a69"
              strokeDasharray={n === 3 ? '2 3' : undefined}
            />
            {(n < 3 || complete) && (
              <>
                <ellipse cy="1" rx="14" ry="10" fill="#71543b" />
                <ellipse
                  cy="-3"
                  rx="14"
                  ry="10"
                  fill={['#536f86', '#94605c', '#527567', '#d0a659'][n]}
                  stroke="#5d5244"
                />
                <text y="1" textAnchor="middle" fill="#fff0bd" fontSize="12">
                  {['◆', '●', '▲', '★'][n]}
                </text>
              </>
            )}
          </g>
        ))}
      </g>
      <Caption x={160} y={155}>
        {complete ? 'Alle Plätze belegt' : 'Noch ein Beitrag fehlt'}
      </Caption>
    </>
  )
}
function Illustration({ id }: { id: string }) {
  switch (id) {
    case 'welcome':
      return (
        <>
          <path
            d="m-22 146 54-45 24 20 48-57 26 32 41-74 55 81 20-23 74 65"
            fill="#789182"
          />
          <path
            d="m107 66 23 30 41-74 24 36-16-9-9 10-7-7-23 48-8-4-10 9z"
            fill="#eddcb2"
          />
          <path d="M-5 138Q49 94 99 128t105-14 122-15v70H-5" fill="#96a38b" />
          <path d="M-5 155Q68 118 132 153t111-22 89 9v35H-5" fill="#b9bb9a" />
          <g transform="translate(51 57) scale(2.15)">
            <Landmark city="Wien" />
          </g>
          <g transform="translate(135 76) scale(1.65)">
            <Landmark city="Berlin" />
          </g>
          <path
            d="M-8 166Q40 144 80 159t105-2 143-6"
            fill="none"
            stroke="#efe2b9"
            strokeWidth="6"
          />
        </>
      )
    case 'setup':
      return (
        <>
          <g transform="translate(34 16)">
            <path
              d="m18 72 62-55 102 0 59 55-62 49H80z"
              fill="#916f48"
              stroke="#6a5a43"
              strokeWidth="2"
            />
            <path
              d="m18 65 62-55h102l59 55-62 49H80z"
              fill="#d0bb8f"
              stroke="#846d49"
              strokeWidth="2"
            />
            <path
              d="m36 65 50-45h88l49 45-50 38H87z"
              fill="#a5b8a5"
              stroke="#ede2c2"
              strokeWidth="3"
            />
            <path
              d="m62 78 22-18-4-19 10-9 10 5 16-9 20 14 29-8 23 17-11 13-27-6-5 10 10 15-12-7-7-16-18 7-5 18-12 5-10-10-18 8Z"
              fill="#edddb4"
            />
            <path
              d="m93 61 19 9 23-15 17 10"
              fill="none"
              stroke="#826c4d"
              strokeWidth="2"
            />
            {[
              [93, 61],
              [112, 70],
              [135, 55],
              [152, 65],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="3" fill="#8b5248" />
            ))}
            <Medallion x={181} y={82} scale={0.15} />
            <g transform="translate(87 40) scale(.43)">
              <Piece kind="office" />
            </g>
          </g>
          <Caption x={160} y={157}>
            Tisch für sechs Delegationen
          </Caption>
        </>
      )
    case 'income':
      return (
        <>
          {resources.map((r, i) => (
            <g key={r}>
              <Token x={42 + i * 79} y={83} size={56} resource={r} />
              <Caption x={42 + i * 79} y={133}>
                {labels[r]}
              </Caption>
            </g>
          ))}
        </>
      )
    case 'turn':
      return (
        <>
          <Medallion x={77} y={83} scale={0.58} />
          <path
            d="M141 87h30l-7-6m7 6-7 6"
            fill="none"
            stroke="#756a4d"
            strokeWidth="2"
          />
          {[204, 254].map((x) => (
            <g key={x} transform={'translate(' + x + ' 86)'}>
              <path
                d="m0-16 16 15v4L0 19l-16-16v-4Z"
                fill="#a7793f"
                stroke="#816139"
              />
              <path
                d="m0-18 16 15L0 13-16-3Z"
                fill="#ddbb72"
                stroke="#937548"
              />
              <path d="m0-12 10 10L0 8-10-2Z" fill="none" stroke="#f6e5ad" />
            </g>
          ))}
          <Caption x={77} y={152}>
            Zugbeginn
          </Caption>
          <Caption x={230} y={152}>
            Zwei Aktionen
          </Caption>
        </>
      )
    case 'build':
      return <Route />
    case 'example':
      return <Route developed />
    case 'trade':
      return (
        <>
          <Token x={75} y={89} resource="industrie" size={80} />
          <Token x={248} y={89} resource="wissen" size={80} />
          <g stroke="#82653f" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M121 78h72l-9-7m9 7-9 7M197 99h-72l9 7m-9-7 9-7" />
          </g>
          <Caption x={75} y={145}>
            Du gibst
          </Caption>
          <Caption x={248} y={145}>
            Du erhältst
          </Caption>
        </>
      )
    case 'projects':
      return <Project />
    case 'compass':
      return <Medallion x={160} y={86} />
    case 'history':
      return (
        <>
          <path
            d="M22 124q120-20 276-2"
            stroke="#9b8254"
            strokeWidth="3"
            fill="none"
          />
          {['Paris', 'Rom', 'Berlin'].map((city, i) => (
            <g key={city}>
              <g
                transform={`translate(${16 + i * 99} ${60 - i * 6}) scale(1.45)`}
              >
                <Landmark city={city} />
              </g>
              <circle
                cx={65 + i * 96}
                cy={i === 0 ? 119 : i === 1 ? 116 : 119}
                r="4"
                fill="#ad7e3b"
              />
              <Caption x={65 + i * 96} y={150}>
                {[1945, 1957, 1989][i]}
              </Caption>
            </g>
          ))}
        </>
      )
    case 'score':
      return (
        <>
          <Office x={64} y={87} kind="center" />
          <g transform="translate(118 42)">
            <ActionToken action="route" size={77} />
          </g>
          <g transform="translate(211 42)">
            <ActionToken action="invest" size={77} />
          </g>
          <Caption x={65} y={149}>
            Gebäude
          </Caption>
          <Caption x={156} y={149}>
            Netz
          </Caption>
          <Caption x={249} y={149}>
            Beiträge
          </Caption>
        </>
      )
    default:
      return (
        <>
          <g transform="translate(15 49)">
            <ActionToken action="trade" size={75} />
          </g>
          <Medallion x={157} y={87} scale={0.55} />
          <Token x={259} y={85} resource="diplomatie" size={69} />
          <Caption x={55} y={151}>
            Tausch
          </Caption>
          <Caption x={156} y={151}>
            Impuls
          </Caption>
          <Caption x={258} y={151}>
            Vorrat
          </Caption>
        </>
      )
  }
}
function ChapterPlate({ page }: { page: Chapter }) {
  return (
    <figure className={'hb-plate hb-plate-' + page.id}>
      <svg viewBox="0 0 320 178" role="img" aria-label={page.caption}>
        <rect
          x="1"
          y="1"
          width="318"
          height="176"
          rx="3"
          fill="none"
          stroke={page.id === 'welcome' ? '#9a956a' : '#cbbb92'}
        />
        <g
          fill="none"
          stroke={page.id === 'welcome' ? '#daca9e' : '#ac9a71'}
          strokeWidth=".9"
        >
          <path d="M8 26V9h19m266 0h19v17M8 152v17h19m267 0h18v-17" />
        </g>
        <Illustration id={page.art ?? page.id} />
      </svg>
      <figcaption>{page.caption}</figcaption>
    </figure>
  )
}

function chapterIndex(id?: string, list: Chapter[] = chapters) {
  const alias: Record<string, string> = {
    resources: 'income',
    components: 'income',
    production: 'income',
    invest: 'projects',
    building: 'build',
    scoring: 'score',
    example: 'quickstart',
    crisis: 'stability',
  }
  return Math.max(
    0,
    list.findIndex((c) => c.id === ((id && alias[id]) || id))
  )
}
const modeLabel = { classic: 'Klassisch', strategy: 'Strategie', learn: 'Lernpartie' }
export default function Handbook({
  chapter,
  mode,
  version = 4,
}: {
  chapter?: string
  mode?: string
  version?: number
}) {
  const [all, setAll] = useState(!mode)
  const [query, setQuery] = useState('')
  const relevant = (c: Chapter) =>
    (version >= 4 || !c.v4) &&
    (all || !mode || !c.modes || c.modes.includes(mode as 'classic'))
  const q = query.trim().toLowerCase()
  const list = chapters.filter(
    (c) =>
      (relevant(c) || c.id === chapter) &&
      (!q ||
        (c.title + ' ' + c.lead + ' ' + c.entries.flat().join(' '))
          .toLowerCase()
          .includes(q))
  )
  const [index, setIndex] = useState(() => chapterIndex(chapter, list))
  const top = useRef<HTMLElement>(null)
  useEffect(() => setIndex(chapterIndex(chapter, list)), [chapter])
  function go(i: number) {
    setIndex(i)
    const dialog = top.current?.closest('dialog')
    if (dialog) dialog.scrollTop = 0
  }
  const page = list[Math.min(index, list.length - 1)] ?? chapters[0]
  const at = Math.max(0, list.indexOf(page))
  return (
    <section className="hb" ref={top} aria-label="Illustriertes Regelheft">
      <nav className="hb-tools" aria-label="Kapitelwahl">
        <label>
          Inhaltsverzeichnis
          <select
            aria-label="Kapitel im Regelheft"
            value={at}
            onChange={(e) => go(Number(e.target.value))}
          >
            {list.map((c, i) => (
              <option value={i} key={c.id}>
                {chapters.indexOf(c) + 1}. {c.title}
                {c.modes && c.modes.length === 1
                  ? ' · nur ' + modeLabel[c.modes[0]]
                  : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="hb-search">
          Suche
          <input
            type="search"
            aria-label="Regelheft durchsuchen"
            value={query}
            placeholder="z. B. Kompass"
            onChange={(e) => {
              setQuery(e.target.value)
              go(0)
            }}
          />
        </label>
        {mode && (
          <label className="check">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => setAll(e.target.checked)}
            />
            Alle Modi
          </label>
        )}
        <span aria-live="polite">
          Seite {at + 1} von {list.length}
        </span>
      </nav>
      <div
        className={'hb-spread ' + (page.id === 'welcome' ? 'hb-cover' : '')}
        key={page.id}
      >
        <div className="hb-left">
          {page.id === 'welcome' && (
            <div className="hb-cover-heading">
              <span>Das illustrierte Regelheft</span>
              <strong>EUROPA</strong>
              <em>Gemeinsam Geschichte schreiben</em>
            </div>
          )}
          <ChapterPlate page={page} />
        </div>
        <article className="hb-page" aria-labelledby={'hb-title-' + page.id}>
          {page.modes && page.modes.length === 1 && (
            <small className="hb-mode">
              Nur im {page.modes[0] === 'strategy' ? 'Strategiemodus' : modeLabel[page.modes[0]]}
            </small>
          )}
          <h3 id={'hb-title-' + page.id}>{page.title}</h3>
          <p className="hb-lead">{page.lead}</p>
          {page.entries.map(([heading, body]) => (
            <section key={heading}>
              <h4>{heading}</h4>
              <p>{body}</p>
            </section>
          ))}
          {page.id === 'compass' && list.some((c) => c.id === 'trade') && (
            <button
              className="hb-reference"
              onClick={() => go(chapterIndex('trade', list))}
            >
              Zur Handelsseite
            </button>
          )}
          {!list.length && <p>Kein Kapitel passt zu deiner Suche.</p>}
        </article>
      </div>
      <nav className="hb-pagination" aria-label="Regelheft blättern">
        <button disabled={at === 0} onClick={() => go(at - 1)}>
          Zurückblättern
        </button>
        <button
          disabled={at >= list.length - 1}
          onClick={() => go(at + 1)}
        >
          Weiterblättern
        </button>
      </nav>
    </section>
  )
}
