import type { Cost } from '../engine/model'

/**
 * Fiktive Spielrollen der Delegationen. Sie beschreiben keine realen Länder oder Menschen.
 * Jede Rolle besitzt genau einen kleinen, leicht erklärbaren Vorteil.
 */
export type Role = {
  name: string
  short: string
  text: string
  /** Startbonus (nur „Ausgewogen“) */
  start?: Cost
  /** Rabatt auf das erste passende Vorhaben im Zug */
  discount?: { action: 'build' | 'route' | 'project' | 'special'; kind?: string; n: number; r?: 'kapital' | 'industrie' | 'wissen' | 'diplomatie' }
  /** Zusätzliche direkte Verhandlung pro Zug */
  extraOffer?: boolean
  /** Verbesserung des Marktkurses */
  market?: number
  icon: string
}
export const roles: Role[] = [
  {
    name: 'Ausgewogene Delegation',
    short: 'Ausgewogen',
    text: 'Du beginnst mit 1 zusätzlichen Kapital und 1 zusätzlichen Industrie.',
    start: { kapital: 1, industrie: 1 },
    icon: '⚖',
  },
  {
    name: 'Der Unternehmer',
    short: 'Unternehmer',
    text: 'Dein Ausbau zum Handelszentrum kostet 1 Kapital weniger.',
    discount: { action: 'build', kind: 'center', n: 1, r: 'kapital' },
    icon: '◆',
  },
  {
    name: 'Der Ingenieur',
    short: 'Ingenieur',
    text: 'Deine erste Verbindung im Zug kostet 1 Kapital weniger.',
    discount: { action: 'route', n: 1, r: 'kapital' },
    icon: '⛭',
  },
  {
    name: 'Der Wissenschaftler',
    short: 'Wissenschaftler',
    text: 'Dein Forschungszentrum kostet 1 Kapital weniger.',
    discount: { action: 'build', kind: 'research', n: 1, r: 'kapital' },
    icon: '✎',
  },
  {
    name: 'Der Diplomat',
    short: 'Diplomat',
    text: 'Dein erster Projektbeitrag im Zug kostet 1 Kapital weniger, falls Kapital verlangt wird.',
    discount: { action: 'project', n: 1, r: 'kapital' },
    icon: '✉',
  },
  {
    name: 'Der Händler',
    short: 'Händler',
    text: 'Dein Marktkurs ist um eine Einheit besser (mindestens 2 zu 1).',
    market: 1,
    icon: '⇄',
  },
  {
    name: 'Der Architekt',
    short: 'Architekt',
    text: 'Besondere Bauwerke kosten dich 2 Kapital weniger.',
    discount: { action: 'special', n: 2, r: 'kapital' },
    icon: '⌂',
  },
]
