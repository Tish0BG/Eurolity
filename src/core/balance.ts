/**
 * Zentrale Spielwerte von EUROLITY (Regelversion 1).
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

export type SectorId = 'kapital' | 'industrie' | 'wissen' | 'diplomatie' | 'wahl' | 'raub' | 'sabotage' | 'aussetzen'

export const BALANCE = {
  rounds: 5,
  start: stock({ K: 4, I: 3, W: 1, D: 0 }),
  cost: {
    road: stock({ K: 1, I: 2 }),
    roadHard: stock({ K: 2, I: 3 }),
    settle: stock({ K: 3, I: 2 }),
    level2: stock({ K: 3, I: 1, W: 1 }),
    level3: stock({ K: 4, I: 2, W: 2, D: 2 }),
    factory: stock({ K: 2, I: 1 }),
    institute: stock({ K: 1, I: 1, W: 2 }),
  },
  /** Produktion je eigener Siedlung zu Beginn des eigenen Zuges. */
  production: {
    capitalPerLevel: 1,
    industryBase: 1,
    mountainBonus: 1,
    factory: 1,
    knowledgeFromLevel: 2,
    institute: 1,
  },
  instituteMinLevel: 2,
  landmark: {
    klein: { cost: stock({ K: 3, I: 1, W: 1, D: 2 }), points: 2, minLevel: 1 },
    bedeutend: { cost: stock({ K: 4, I: 2, W: 2, D: 4 }), points: 4, minLevel: 2 },
    wahrzeichen: { cost: stock({ K: 5, I: 3, W: 3, D: 6 }), points: 6, minLevel: 3 },
  },
  question: { reward: 1, maxSeconds: 30, minSeconds: 15 },
  knowledge: { einfach: 0.45, normal: 0.65, schwer: 0.8 },
  compass: {
    sectors: [
      { id: 'kapital', weight: 17 },
      { id: 'industrie', weight: 17 },
      { id: 'wissen', weight: 16 },
      { id: 'diplomatie', weight: 10 },
      { id: 'wahl', weight: 17 },
      { id: 'raub', weight: 10 },
      { id: 'sabotage', weight: 8 },
      { id: 'aussetzen', weight: 5 },
    ] as { id: SectorId; weight: number }[],
    bonus: { kapital: 2, industrie: 2, wissen: 2, diplomatie: 1, wahl: 2 },
    robMax: 3,
    /** bevorzugte Reparatur; fehlt etwas, zählt jede andere Ressource (insgesamt 3) */
    repair: stock({ K: 2, I: 1 }),
  },
  market: { rate: 4 },
  /** Zeitplan in Sekunden, siehe clock.ts */
  time: {
    limit: 20 * 60,
    epochIntro: 6,
    finale: 12,
    compassHuman: 4,
    compassBot: 2,
    botActions: 4,
    humanActionsMax: 75,
    humanActionsMin: 20,
    /** Kleine Nachfrist, bevor die Engine Aktionen als zu spät ablehnt. */
    grace: 1.5,
  },
}

export const sectorName: Record<SectorId, string> = {
  kapital: 'Kapitalbonus',
  industrie: 'Industriebonus',
  wissen: 'Wissensbonus',
  diplomatie: 'Diplomatiebonus',
  wahl: 'Freie Wahl',
  raub: 'Ressourcenraub',
  sabotage: 'Sabotage',
  aussetzen: 'Aussetzen',
}
export const sectorText: Record<SectorId, string> = {
  kapital: '+2 Kapital',
  industrie: '+2 Industrie',
  wissen: '+2 Wissen',
  diplomatie: '+1 Diplomatie',
  wahl: '2 Kapital, Industrie oder Wissen nach Wahl',
  raub: 'Nimm einer Delegation bis zu 3 Ressourcen',
  sabotage: 'Beschädige eine gegnerische Siedlung',
  aussetzen: 'Deine Aktionsphase entfällt',
}
