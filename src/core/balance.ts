/**
 * Zentrale Spielwerte von EUROLITY 1.0.
 * Alle Zahlen im Regelheft, in Vorschauen und in der Simulation stammen von hier.
 * Änderungen nur nach einer Simulation (npm run simulate), siehe docs/TESTBERICHT-EUROLITY.md.
 */
export type Res = 'K' | 'I' | 'W' | 'D'
export type Stock = Record<Res, number>
export const RES: Res[] = ['K', 'I', 'W', 'D']
export const resName: Record<Res, string> = {
  K: 'Kapital',
  I: 'Industrie',
  W: 'Wissen',
  D: 'Diplomatie',
}
export const stock = (s: Partial<Stock> = {}): Stock => ({ K: 0, I: 0, W: 0, D: 0, ...s })

export type SectorId = 'kapital' | 'industrie' | 'wissen' | 'wahl' | 'raub' | 'sabotage' | 'aussetzen'

export const BALANCE = {
  /** Fünf Epochen; jede Epoche hat zwei Runden, in denen jede Delegation einmal am Zug ist. */
  rounds: 5,
  passes: 2,
  start: stock({ K: 4, I: 3, W: 1, D: 0 }),
  cost: {
    road: stock({ K: 1, I: 2 }),
    roadHard: stock({ K: 2, I: 3 }),
    settle: stock({ K: 2, I: 2, W: 2 }),
    /** Ausbau zur Stadt (Stufe 2): +1 Europapunkt, +1 in der Spezialisierung */
    upgrade: stock({ K: 2, I: 2, W: 3 }),
  },
  /**
   * Produktion je eigener Siedlung zu Beginn des eigenen Zuges:
   * 1 Kapital, 1 Industrie, 1 Wissen, dazu der Bonus der Spezialisierung (src/data/cityProfiles.ts).
   * Stufe 2 erhöht den Bonus um 1. Siedlungen bringen nie Diplomatie.
   * secondPassBase false: In der zweiten Runde einer Epoche zahlt jede Siedlung nur ihre Spezialisierung.
   */
  production: { base: 1, levelBonus: 1, secondPassBase: false },
  /** Europapunkte je Siedlung: Stufe 1 = 1, Stufe 2 = 2; die Startstadt zählt einen Punkt weniger. */
  settlementPoints: { perLevel: 1, startMalus: 1 },
  landmark: {
    klein: { cost: stock({ K: 2, I: 1, W: 3 }), points: 2, minLevel: 1 },
    bedeutend: { cost: stock({ K: 3, I: 2, W: 4 }), points: 4, minLevel: 2 },
    wahrzeichen: { cost: stock({ K: 4, I: 3, W: 5 }), points: 6, minLevel: 2 },
  },
  /** Jede Wissensfrage hat genau 30 Sekunden Antwortzeit. */
  /** Jede richtige Antwort bringt 1 Diplomatie – die einzige Quelle für Diplomatie. */
  question: { reward: 1, seconds: 30 },
  knowledge: { einfach: 0.45, normal: 0.65, schwer: 0.8 },
  /** Alle sieben Felder des Europakompasses sind gleich wahrscheinlich (je 1/7). */
  compass: {
    sectors: [
      { id: 'kapital', weight: 1 },
      { id: 'industrie', weight: 1 },
      { id: 'wissen', weight: 1 },
      { id: 'wahl', weight: 1 },
      { id: 'raub', weight: 1 },
      { id: 'sabotage', weight: 1 },
      { id: 'aussetzen', weight: 1 },
    ] as { id: SectorId; weight: number }[],
    bonus: { kapital: 2, industrie: 2, wissen: 2, wahl: 2 },
    robMax: 3,
    /** Aufholregel: Raub und Sabotage treffen nur Delegationen mit mindestens so vielen Europapunkten */
    onlyAhead: true,
    /** bevorzugte Reparatur; fehlt etwas, zählt Kapital, Industrie oder Wissen (insgesamt 2, nie Diplomatie) */
    repair: stock({ K: 1, I: 1 }),
  },
  /**
   * Bank: 4 Diplomatie gegen 1 Kapital, Industrie oder Wissen – immer.
   * 3:1 mit Kapital, Industrie oder Wissen erst ab 5 eigenen Siedlungen (Stufe egal).
   */
  market: { diplomacyRate: 4, rate: 3, minSettlements: 5 },
  /** Handel mit Delegationen: Wer das Angebot macht, zahlt 1 Diplomatie je erhaltener Ressource an die Bank. */
  tradeFee: 1,
  /** Nur noch eine kleine Nachfrist für Antworten; es gibt kein Gesamtzeitlimit. */
  time: {
    grace: 1.5,
  },
}

export const sectorName: Record<SectorId, string> = {
  kapital: 'Kapitalbonus',
  industrie: 'Industriebonus',
  wissen: 'Wissensbonus',
  wahl: 'Freie Wahl',
  raub: 'Ressourcenraub',
  sabotage: 'Sabotage',
  aussetzen: 'Aussetzen',
}
export const sectorText: Record<SectorId, string> = {
  kapital: `+${BALANCE.compass.bonus.kapital} Kapital`,
  industrie: `+${BALANCE.compass.bonus.industrie} Industrie`,
  wissen: `+${BALANCE.compass.bonus.wissen} Wissen`,
  wahl: `${BALANCE.compass.bonus.wahl} Kapital, Industrie oder Wissen nach Wahl`,
  raub: `Nimm einer Delegation bis zu ${BALANCE.compass.robMax} Ressourcen`,
  sabotage: 'Beschädige eine gegnerische Siedlung',
  aussetzen: 'Deine Aktionsphase entfällt',
}
