import type { Cost } from '../engine/model'

/**
 * Historische Entscheidungen. Sie verändern keine historischen Fakten. Sie zeigen die
 * fiktive wirtschaftliche Reaktion der eigenen Delegation auf ein reales Ereignis.
 */
export type DecisionOption = {
  label: string
  text: string
  cost: Cost
  gain?: Cost
  points?: number
  /** Stimmen mindestens so viele Delegationen dafür, erhält Europa +1 Stabilität (Anteil). */
  stability?: number
}
export type HistoricDecision = {
  event: number
  title: string
  question: string
  options: DecisionOption[]
}
export const decisions: HistoricDecision[] = [
  {
    event: 2,
    title: 'Der Gemeinsame Markt entsteht',
    question: 'Wie reagiert deine Delegation auf die Römischen Verträge?',
    options: [
      {
        label: 'Handel ausbauen',
        text: 'Zahle 1 Diplomatie und erhalte 2 Kapital.',
        cost: { diplomatie: 1 },
        gain: { kapital: 2 },
      },
      {
        label: 'Industrie modernisieren',
        text: 'Zahle 2 Kapital und erhalte 1 Europapunkt und 1 Industrie.',
        cost: { kapital: 2 },
        gain: { industrie: 1 },
        points: 1,
      },
      { label: 'Ressourcen sparen', text: 'Keine Kosten, kein Vorteil.', cost: {} },
    ],
  },
  {
    event: 6,
    title: 'Europa wächst zusammen',
    question: 'Nach dem Fall der Berliner Mauer entstehen neue Möglichkeiten.',
    options: [
      {
        label: 'Infrastruktur fördern',
        text: 'Zahle 2 Industrie und erhalte 2 Europapunkte.',
        cost: { industrie: 2 },
        points: 2,
      },
      {
        label: 'Zusammenarbeit fördern',
        text: 'Zahle 2 Diplomatie und erhalte 1 Europapunkt. Wählt mindestens die Hälfte diese Option, gewinnt Europa 1 Stabilität.',
        cost: { diplomatie: 2 },
        points: 1,
        stability: 0.5,
      },
      { label: 'Ressourcen sparen', text: 'Keine Kosten, kein Vorteil.', cost: {} },
    ],
  },
  {
    event: 8,
    title: 'Der Euro im Alltag',
    question: 'Euro-Banknoten und -Münzen kommen in Umlauf. Wie nutzt deine Delegation die neue Währung?',
    options: [
      {
        label: 'In Bildung investieren',
        text: 'Zahle 2 Kapital und erhalte 2 Wissen.',
        cost: { kapital: 2 },
        gain: { wissen: 2 },
      },
      {
        label: 'Grenzhandel stärken',
        text: 'Zahle 1 Kapital und 1 Diplomatie und erhalte 1 Europapunkt und 1 Industrie.',
        cost: { kapital: 1, diplomatie: 1 },
        gain: { industrie: 1 },
        points: 1,
      },
      { label: 'Ressourcen sparen', text: 'Keine Kosten, kein Vorteil.', cost: {} },
    ],
  },
  {
    event: 10,
    title: 'Solidarität in der Schuldenkrise',
    question: 'Mehrere Staaten geraten in Zahlungsschwierigkeiten. Hilft deine Delegation?',
    options: [
      {
        label: 'Solidarität zeigen',
        text: 'Zahle 2 Kapital und erhalte 1 Europapunkt. Hilft mindestens die Hälfte, gewinnt Europa 1 Stabilität.',
        cost: { kapital: 2 },
        points: 1,
        stability: 0.5,
      },
      { label: 'Eigene Mittel schonen', text: 'Keine Kosten, kein Vorteil.', cost: {} },
    ],
  },
]
export const decisionFor = (event: number) => decisions.find((d) => d.event === event)
