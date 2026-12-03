/**
 * Öffentliche europäische Aufträge. Drei Karten liegen offen. Wer eine Karte zuerst erfüllt,
 * erhält die Punkte. Danach wird eine neue Karte aufgedeckt.
 *
 * counts: 'since' – es zählt nur, was nach dem Aufdecken der Karte geschieht.
 *         'total' – der gesamte eigene Besitz zählt. Ist die Bedingung beim Aufdecken
 *                   bereits erfüllt, wird die Karte zurückgelegt und ersetzt.
 */
export type OrderMetric =
  | 'route'
  | 'sea'
  | 'office'
  | 'center'
  | 'research'
  | 'culture'
  | 'build'
  | 'tradePartners'
  | 'contribute'
  | 'project'
  | 'tech'
  | 'special'
  | 'officeRegions'
  | 'regions'
  | 'componentCities'
  | 'componentRegions'
  | 'hub'
export type Order = {
  title: string
  text: (n: number) => string
  metric: OrderMetric
  counts: 'since' | 'total'
  target: number
  points: number
  /** Nur in bestimmten Modi oder mit bestimmten Modulen */
  needs?: 'strategy' | 'specials'
  icon: string
}
export const orders: Order[] = [
  {
    title: 'Europas Brückenbauer',
    text: (n) => `Baue ${n} neue Verbindungen.`,
    metric: 'route',
    counts: 'since',
    target: 3,
    points: 3,
    icon: '⟷',
  },
  {
    title: 'Wissenschaftspionier',
    text: (n) => `Errichte ${n} neue Forschungszentren.`,
    metric: 'research',
    counts: 'since',
    target: 2,
    points: 3,
    icon: '✎',
  },
  {
    title: 'Meister des Handels',
    text: (n) => `Schließe Geschäfte mit ${n} verschiedenen Delegationen ab.`,
    metric: 'tradePartners',
    counts: 'since',
    target: 3,
    points: 2,
    icon: '⇄',
  },
  {
    title: 'Gemeinsam für Europa',
    text: (n) => `Sei an ${n} neu vollendeten Gemeinschaftsprojekten beteiligt.`,
    metric: 'project',
    counts: 'since',
    target: 2,
    points: 3,
    icon: '✦',
  },
  {
    title: 'Europäische Metropole',
    text: (n) => `Baue ${n} Handelsvertretungen zu Handelszentren aus.`,
    metric: 'center',
    counts: 'since',
    target: 2,
    points: 3,
    icon: '▣',
  },
  {
    title: 'Seefahrt verbindet',
    text: (n) => `Baue ${n} neue Seeverbindungen.`,
    metric: 'sea',
    counts: 'since',
    target: 2,
    points: 2,
    icon: '⚓',
  },
  {
    title: 'Kulturhauptstadt',
    text: (n) => `Errichte ${n} neue Kulturzentren.`,
    metric: 'culture',
    counts: 'since',
    target: 2,
    points: 3,
    icon: '♫',
  },
  {
    title: 'Neue Standorte',
    text: (n) => `Gründe ${n} neue Handelsvertretungen.`,
    metric: 'office',
    counts: 'since',
    target: 2,
    points: 2,
    icon: '⌂',
  },
  {
    title: 'Investor für Europa',
    text: (n) => `Leiste ${n} Beiträge zu Gemeinschaftsprojekten.`,
    metric: 'contribute',
    counts: 'since',
    target: 3,
    points: 2,
    icon: '◎',
  },
  {
    title: 'Bauboom',
    text: (n) => `Führe ${n} Bauaktionen an Gebäuden aus.`,
    metric: 'build',
    counts: 'since',
    target: 3,
    points: 2,
    icon: '▲',
  },
  {
    title: 'Europa der Regionen',
    text: (n) => `Gründe neue Handelsvertretungen in ${n} verschiedenen Regionen.`,
    metric: 'officeRegions',
    counts: 'since',
    target: 2,
    points: 3,
    icon: '◈',
  },
  {
    title: 'Grenzenloses Netz',
    text: (n) => `Verbinde mit eigenen Routen Städte aus ${n} Regionen.`,
    metric: 'componentRegions',
    counts: 'total',
    target: 3,
    points: 3,
    icon: '⬡',
  },
  {
    title: 'Großes Verkehrsnetz',
    text: (n) => `Verbinde ${n} Städte zu einem zusammenhängenden Netz.`,
    metric: 'componentCities',
    counts: 'total',
    target: 6,
    points: 3,
    icon: '⬢',
  },
  {
    title: 'Vielseitige Delegation',
    text: (n) => `Unterhalte Niederlassungen in ${n} Regionen.`,
    metric: 'regions',
    counts: 'total',
    target: 4,
    points: 3,
    icon: '✚',
  },
  {
    title: 'Lebendige Großstadt',
    text: () => 'Besitze eine Stadt mit Handelszentrum und Erweiterung.',
    metric: 'hub',
    counts: 'total',
    target: 1,
    points: 2,
    icon: '❖',
  },
  {
    title: 'Zukunftsforschung',
    text: (n) => `Erforsche ${n} neue Technologien.`,
    metric: 'tech',
    counts: 'since',
    target: 2,
    points: 3,
    needs: 'strategy',
    icon: '⚙',
  },
  {
    title: 'Wahrzeichen Europas',
    text: () => 'Finanziere ein besonderes Bauwerk.',
    metric: 'special',
    counts: 'since',
    target: 1,
    points: 2,
    needs: 'specials',
    icon: '♜',
  },
]
/** Zahl gleichzeitig offener Aufträge */
export const openOrders = 3
