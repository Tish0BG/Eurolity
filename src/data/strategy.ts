import type { Cost, Resource } from '../engine/model'

export type TechnologyGroup =
  | 'Wirtschaft und Industrie'
  | 'Transport und Infrastruktur'
  | 'Wissenschaft und Gesellschaft'

export type TechnologyEffect = 'income' | 'route' | 'build' | 'project'

export interface Technology {
  name: string
  group: TechnologyGroup
  /** Erste verfügbare Epoche, beginnend bei 0. */
  epoch: number
  cost: Cost
  description: string
  kind: TechnologyEffect
  resource: Resource
  /** Vorzeichenbehaftete Änderung des Ertrags oder Preises. */
  amount: number
}

export interface DynamicEvent {
  name: string
  description: string
  kind: TechnologyEffect | 'stability'
  /** Bei einem Stabilitätseffekt wird die Ressource nicht ausgewertet. */
  resource: Resource
  amount: number
}

// Die Listenpositionen dienen als Kartenkennungen in Spielständen.
export const technologies: Technology[] = [
  {
    name: 'Industrielle Modernisierung',
    group: 'Wirtschaft und Industrie',
    epoch: 0,
    cost: { kapital: 2, wissen: 2 },
    description:
      'Neue Werkzeuge erhöhen die Leistung deiner Betriebe. Du erhältst in jeder Einnahmenphase eine zusätzliche Industrie.',
    kind: 'income',
    resource: 'industrie',
    amount: 1,
  },
  {
    name: 'Automatisierung',
    group: 'Wirtschaft und Industrie',
    epoch: 2,
    cost: { industrie: 2, wissen: 2 },
    description:
      'Serienfertigung senkt die Baukosten. Deine erste Gebäudeaktion jeder Runde kostet ein Kapital weniger. Auch Ausbauten zählen.',
    kind: 'build',
    resource: 'kapital',
    amount: -1,
  },
  {
    name: 'Digitale Buchhaltung',
    group: 'Wirtschaft und Industrie',
    epoch: 4,
    cost: { wissen: 2, industrie: 1 },
    description:
      'Deine Betriebe stimmen ihre Bestellungen digital ab. Du erhältst in jeder Einnahmenphase zwei zusätzliche Kapital.',
    kind: 'income',
    resource: 'kapital',
    amount: 2,
  },
  {
    name: 'Gemeinsame Frachtplanung',
    group: 'Transport und Infrastruktur',
    epoch: 0,
    cost: { kapital: 2, wissen: 1 },
    description:
      'Deine Städte stimmen ihre Transporte aufeinander ab. Deine erste neue Route jeder Runde kostet ein Kapital weniger.',
    kind: 'route',
    resource: 'kapital',
    amount: -1,
  },
  {
    name: 'Vorgefertigte Bauteile',
    group: 'Transport und Infrastruktur',
    epoch: 1,
    cost: { kapital: 2, wissen: 2 },
    description:
      'Strecken lassen sich aus passenden Bauteilen zusammensetzen. Deine erste neue Route jeder Runde kostet eine Industrie weniger.',
    kind: 'route',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Gemeinsame Verkehrsbeschaffung',
    group: 'Transport und Infrastruktur',
    epoch: 3,
    cost: { industrie: 1, wissen: 2 },
    description:
      'Gemeinsam bestelltes Material ist günstiger. Bei deinem ersten Projektbeitrag jeder Runde sparst du eine Industrie, sofern der Beitrag Industrie kostet.',
    kind: 'project',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Wissenschaftlicher Austausch',
    group: 'Wissenschaft und Gesellschaft',
    epoch: 1,
    cost: { kapital: 2, diplomatie: 2 },
    description:
      'Hochschulen teilen die Ergebnisse ihrer Arbeit. Du erhältst in jeder Einnahmenphase ein zusätzliches Wissen.',
    kind: 'income',
    resource: 'wissen',
    amount: 1,
  },
  {
    name: 'Europäische Bildungskooperation',
    group: 'Wissenschaft und Gesellschaft',
    epoch: 2,
    cost: { kapital: 1, wissen: 2 },
    description:
      'Ein Netz von Partnerschulen schafft Kontakte. Du erhältst in jeder Einnahmenphase eine zusätzliche Diplomatie.',
    kind: 'income',
    resource: 'diplomatie',
    amount: 1,
  },
  {
    name: 'Offene Forschungsdaten',
    group: 'Wissenschaft und Gesellschaft',
    epoch: 4,
    cost: { kapital: 1, diplomatie: 1 },
    description:
      'Teams können Forschungsergebnisse anderer Gruppen weiterverwenden. Bei deinem ersten Projektbeitrag jeder Runde sparst du ein Wissen, sofern der Beitrag Wissen kostet.',
    kind: 'project',
    resource: 'wissen',
    amount: -1,
  },
]

// Fiktive Spielsituationen. Der Zug aus dem Stapel ist unabhängig von der historischen Chronik.
const tableTechnologies = technologies.map(
  (t): Technology =>
    t.name === 'Digitale Buchhaltung'
      ? {
          ...t,
          cost: { wissen: 1, industrie: 1 },
          amount: 1,
          description:
            'Digitale Bestellungen erleichtern die Planung. In jeder Einnahmenphase erhältst du ein zusätzliches Kapital.',
        }
      : t
)
export const technologiesFor = (s: { version: number }) =>
  s.version >= 3 ? tableTechnologies : technologies

export const dynamics: DynamicEvent[] = [
  {
    name: 'Wirtschaftlicher Aufschwung',
    description:
      'Die Betriebe erhalten mehr Aufträge. Bei den Einnahmen dieser Runde bekommt jede Delegation ein zusätzliches Kapital.',
    kind: 'income',
    resource: 'kapital',
    amount: 1,
  },
  {
    name: 'Neue Schicht im Walzwerk',
    description:
      'Zusätzliche Lieferungen erreichen die Städte. Bei den Einnahmen dieser Runde bekommt jede Delegation eine zusätzliche Industrie.',
    kind: 'income',
    resource: 'industrie',
    amount: 1,
  },
  {
    name: 'Offene Labore',
    description:
      'Forschende laden Gäste in ihre Werkstätten ein. Bei den Einnahmen dieser Runde bekommt jede Delegation ein zusätzliches Wissen.',
    kind: 'income',
    resource: 'wissen',
    amount: 1,
  },
  {
    name: 'Kulturaustausch',
    description:
      'Ein gemeinsames Festival bringt Städte miteinander ins Gespräch. Bei den Einnahmen dieser Runde bekommt jede Delegation eine zusätzliche Diplomatie.',
    kind: 'income',
    resource: 'diplomatie',
    amount: 1,
  },
  {
    name: 'Versorgungsschwierigkeiten',
    description:
      'Eine Lieferung verspätet sich. Jede Delegation erhält in der Einnahmenphase dieser Runde eine Industrie weniger.',
    kind: 'income',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Zurückhaltende Kundschaft',
    description:
      'Weniger Bestellungen gehen ein. Jede Delegation erhält in der Einnahmenphase dieser Runde ein Kapital weniger.',
    kind: 'income',
    resource: 'kapital',
    amount: -1,
  },
  {
    name: 'Modernisierung der Wege',
    description:
      'Material aus alten Strecken lässt sich erneut verwenden. Die erste neue Route jeder Delegation kostet in dieser Runde eine Industrie weniger.',
    kind: 'route',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Umleitung für Baustoffe',
    description:
      'Längere Lieferwege verteuern die Arbeit. Die erste neue Route jeder Delegation kostet in dieser Runde ein Kapital mehr.',
    kind: 'route',
    resource: 'kapital',
    amount: 1,
  },
  {
    name: 'Gemeinsame Werkzeuge',
    description:
      'Benachbarte Städte teilen ihre Maschinen. Die erste Gebäudeaktion jeder Delegation kostet in dieser Runde eine Industrie weniger, sofern Industrie benötigt wird.',
    kind: 'build',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Investitionsboom',
    description:
      'Ein Zuschuss unterstützt die ersten Bauvorhaben. Die erste Gebäudeaktion jeder Delegation kostet in dieser Runde ein Kapital weniger.',
    kind: 'build',
    resource: 'kapital',
    amount: -1,
  },
  {
    name: 'Höhere Energiekosten',
    description:
      'Der Betrieb von Baumaschinen wird teurer. Die erste Gebäudeaktion jeder Delegation kostet in dieser Runde ein Kapital mehr.',
    kind: 'build',
    resource: 'kapital',
    amount: 1,
  },
  {
    name: 'Europäische Solidarität',
    description:
      'Ein gemeinsamer Fonds übernimmt einen Teil der Finanzierung. Beim ersten Projektbeitrag dieser Runde spart jede Delegation ein Kapital, sofern der Beitrag Kapital kostet.',
    kind: 'project',
    resource: 'kapital',
    amount: -1,
  },
  {
    name: 'Geteilte Baupläne',
    description:
      'Delegationen dürfen vorhandene Entwürfe mitnutzen. Beim ersten Projektbeitrag dieser Runde spart jede Delegation eine Industrie, sofern der Beitrag Industrie kostet.',
    kind: 'project',
    resource: 'industrie',
    amount: -1,
  },
  {
    name: 'Zusätzliche Prüfung',
    description:
      'Ein gemeinsames Vorhaben braucht ein weiteres Gutachten. Der erste Projektbeitrag jeder Delegation kostet in dieser Runde ein Wissen mehr.',
    kind: 'project',
    resource: 'wissen',
    amount: 1,
  },
  {
    name: 'Einigung am runden Tisch',
    description:
      'Die Delegationen einigen sich auf ein gemeinsames Ziel. Beim Aufdecken steigt die gemeinsame Stabilität einmalig um einen Punkt.',
    kind: 'stability',
    resource: 'diplomatie',
    amount: 1,
  },
  {
    name: 'Stockende Gespräche',
    description:
      'Die Delegationen vertagen eine schwierige Verhandlung. Beim Aufdecken sinkt die gemeinsame Stabilität einmalig um einen Punkt.',
    kind: 'stability',
    resource: 'diplomatie',
    amount: -1,
  },
]

/** In derselben Reihenfolge wie die zwölf historischen Rundenkarten in history.ts. */
export const importance: string[] = [
  'Nach Krieg, Verfolgung und Vertreibung brauchten Menschen ein Zuhause und Sicherheit. Beim Wiederaufbau stellte sich auch die Frage, wie frühere Gegner dauerhaft in Frieden leben könnten.',
  'Mit Kohle und Stahl gaben sechs Staaten zwei wichtige Industrien in gemeinsame Hände. Die früheren Kriegsgegner Frankreich und Deutschland konnten so besser überblicken, was der jeweils andere produzierte.',
  'Die sechs Gründerstaaten weiteten ihre Zusammenarbeit auf weitere Wirtschaftsbereiche aus. Ein gemeinsamer Markt wurde zu einem Ziel, für das sie über Jahre Regeln aushandeln mussten.',
  'Unternehmen konnten Waren innerhalb der Gemeinschaft ohne Binnenzölle verkaufen. Zugleich mussten sich die sechs Länder darauf einigen, welche Zölle auf Waren von außerhalb erhoben wurden.',
  'Erstmals traten neue Staaten den Gemeinschaften bei. Die sechs Gründungsmitglieder teilten Entscheidungen von nun an mit drei weiteren Partnern.',
  'Ein Studium im Ausland machte europäische Zusammenarbeit für junge Menschen persönlich erfahrbar. Das Programm verband Hochschulen über Landesgrenzen hinweg.',
  'Die Öffnung der Berliner Grenzübergänge veränderte für viele Menschen unmittelbar den Alltag. Sie war ein entscheidender Schritt auf dem Weg zur deutschen Einheit im folgenden Jahr.',
  'Maastricht gab der politischen Zusammenarbeit einen neuen Rahmen. Schengen veränderte den Alltag an den Grenzen der beteiligten Länder. Beide Entwicklungen folgten eigenen Verträgen.',
  'Mit Scheinen und Münzen wurde die gemeinsame Währung im Alltag sichtbar. In den teilnehmenden Ländern konnten Reisende Preise leichter vergleichen und mit demselben Geld bezahlen.',
  'Durch die beiden Beitrittsrunden erhielten zwölf weitere Staaten eine Stimme bei EU-Entscheidungen. Bulgarien und Rumänien nahmen ab 2007 gleichberechtigt an diesen Verhandlungen teil.',
  'Die Krise zeigte, wie eng die Volkswirtschaften im Euroraum verbunden waren. Bei den Verhandlungen über Hilfen ging es auch darum, wer die Kosten einer gemeinsamen Antwort tragen sollte.',
  'Der Austritt machte deutlich, dass die Mitgliedschaft eines Staates enden kann. Die EU und das Vereinigte Königreich mussten regeln, was das für Menschen mit einem Leben auf beiden Seiten der Grenze bedeutete.',
]
