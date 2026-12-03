import type { Cost } from '../engine/model'

/**
 * Besondere historische Bauwerke. Die Finanzierung durch eine Delegation ist eine fiktive
 * Spielmechanik. Ort, Eröffnungsjahr und Beschreibung entsprechen den Angaben in
 * HISTORICAL_SOURCES.md.
 */
export type Special = {
  name: string
  /** Städte, in denen eine eigene Handelsvertretung den Bau erlaubt */
  cities: string[]
  /** Stadt, an der die Miniatur steht */
  site: string
  /** Index des historischen Ereignisses, ab dem das Bauwerk verfügbar ist */
  unlock: number
  opened: string
  cost: Cost
  points: number
  /** Dauerhafter Ertrag je Runde für die bauende Delegation */
  income?: Cost
  history: string
  effect: string
  source: string
}
export const specials: Special[] = [
  {
    name: 'Atomium',
    cities: ['Brüssel'],
    site: 'Brüssel',
    unlock: 2,
    opened: '1958',
    cost: { kapital: 2, industrie: 1, diplomatie: 2 },
    points: 3,
    income: { diplomatie: 1 },
    history:
      'Das Atomium entstand für die Weltausstellung Expo 58 in Brüssel. Seine neun Kugeln zeigen die Elementarzelle eines Eisenkristalls in starker Vergrößerung.',
    effect: '3 Europapunkte und 1 Diplomatie je Runde.',
    source: 'https://www.atomium.be/',
  },
  {
    name: 'Berliner Fernsehturm',
    cities: ['Berlin'],
    site: 'Berlin',
    unlock: 3,
    opened: '1969',
    cost: { kapital: 2, industrie: 2, wissen: 1 },
    points: 3,
    income: { wissen: 1 },
    history:
      'Der Fernsehturm am Alexanderplatz wurde 1969 in Ost-Berlin eröffnet. Mit 368 Metern ist er das höchste Bauwerk Deutschlands.',
    effect: '3 Europapunkte und 1 Wissen je Runde.',
    source: 'https://tv-turm.de/',
  },
  {
    name: 'Eurotunnel',
    cities: ['London', 'Paris'],
    site: 'London',
    unlock: 7,
    opened: '1994',
    cost: { kapital: 3, industrie: 3 },
    points: 4,
    income: { kapital: 1 },
    history:
      'Der Tunnel unter dem Ärmelkanal verbindet seit 1994 Großbritannien und Frankreich. Er ist rund 50 Kilometer lang.',
    effect: '4 Europapunkte und 1 Kapital je Runde.',
    source: 'https://www.getlinkgroup.com/',
  },
  {
    name: 'Öresundbrücke',
    cities: ['Kopenhagen'],
    site: 'Kopenhagen',
    unlock: 8,
    opened: '2000',
    cost: { kapital: 2, industrie: 3 },
    points: 4,
    income: { industrie: 1 },
    history:
      'Brücke und Tunnel über den Öresund verbinden seit dem Jahr 2000 Kopenhagen und Malmö. Dänemark und Schweden rückten dadurch näher zusammen.',
    effect: '4 Europapunkte und 1 Industrie je Runde.',
    source: 'https://www.oresundsbron.com/',
  },
  {
    name: 'Gotthard-Basistunnel',
    cities: ['Zürich', 'Bern'],
    site: 'Zürich',
    unlock: 10,
    opened: '2016',
    cost: { kapital: 3, industrie: 3, wissen: 1 },
    points: 5,
    history:
      'Der 57 Kilometer lange Eisenbahntunnel durch die Schweizer Alpen wurde 2016 eröffnet. Er ist der längste Eisenbahntunnel der Welt.',
    effect: '5 Europapunkte.',
    source: 'https://www.alptransit.ch/',
  },
]
/** Höchstens so viele besondere Bauwerke sind gleichzeitig verfügbar. */
export const specialOffer = 2
