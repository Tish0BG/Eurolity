import type { BuildingKind, Cost, ResourceInventory } from './model'

/**
 * Zentrale, versionierte Spielwerte für die Tischausgaben (Regelversion 3 und 4).
 * Regelversion 1 und 2 verwenden weiterhin `balance` und `editionBalance` aus model.ts.
 * Änderungen an BALANCE_V3 verändern laufende Partien der dritten Ausgabe und sind daher verboten.
 */
export type TableBalance = {
  id: string
  start: ResourceInventory
  cap: number
  baseIncome: Cost
  network: { buildings: number; income: Cost }
  costs: Record<BuildingKind, Cost> & { route: Cost; seaRoute: Cost }
  points: Record<BuildingKind | 'route' | 'marker', number>
  figures: Record<BuildingKind | 'route', number>
  compass: {
    weights: number[]
    epochFavourite: number[]
    epochBonus: number
    /** 'market' = Markt +1 (Ausgabe 3); 'onebuild' = höchstens ein Gebäude in diesem Zug */
    bureaucracy: 'market' | 'onebuild'
  }
  market: { early: number; customs: number }
  project: { distinctSmall: number; distinctLarge: number; stabilityPerRound: number }
  stability: {
    start: number
    high: number
    low: number
    crisis: number
    /** Verlust am Rundenende, wenn in der Runde kein Gemeinschaftsprojekt vollendet wurde */
    tension: number
    /** Erste Runde, in der die Spannung wirkt */
    tensionFrom: number
  }
  fund: { gain: number; failure: number; cost: number }
  trade: { incomingPerRound: number }
  procure: { onlyWhenBlocked: boolean }
  /** Höchstrabatt je Vorhaben aus Kompass, Rolle, Technik und Ereignis (0 = unbegrenzt) */
  maxDiscount: { classic: number; strategy: number }
  pressureRounds: number[]
}

export const BALANCE_V3: TableBalance = Object.freeze({
  id: '3.0',
  start: { kapital: 3, industrie: 2, wissen: 1, diplomatie: 1 },
  cap: 8,
  baseIncome: { kapital: 1 },
  network: { buildings: 3, income: { kapital: 1 } },
  costs: {
    office: { kapital: 3, industrie: 2 },
    center: { kapital: 3, industrie: 2 },
    research: { kapital: 2, wissen: 3 },
    culture: { kapital: 2, industrie: 1, diplomatie: 2 },
    route: { kapital: 1, industrie: 2 },
    seaRoute: { kapital: 2, industrie: 3 },
  },
  points: { office: 1, center: 1, research: 2, culture: 2, route: 1, marker: 2 },
  figures: { office: 7, center: 4, research: 3, culture: 3, route: 10 },
  compass: {
    weights: [3, 3, 3, 3, 3, 3, 2, 2],
    epochFavourite: [1, 0, 2, 4, 3, 5],
    epochBonus: 2,
    bureaucracy: 'market',
  },
  market: { early: 4, customs: 3 },
  project: { distinctSmall: 2, distinctLarge: 3, stabilityPerRound: 99 },
  stability: { start: 7, high: 8, low: 4, crisis: 2, tension: 0, tensionFrom: 99 },
  fund: { gain: 2, failure: 0, cost: 2 },
  trade: { incomingPerRound: 2 },
  procure: { onlyWhenBlocked: false },
  maxDiscount: { classic: 0, strategy: 0 },
  pressureRounds: [5, 9, 11],
}) as TableBalance

/**
 * Regelversion 4 – EUROPA 4.0. Jede Abweichung gegenüber 3.0 ist im Prüfbericht
 * docs/TESTBERICHT-4.md mit dem Simulationslauf begründet.
 */
export const BALANCE_V4: TableBalance = Object.freeze({
  ...BALANCE_V3,
  id: '4.0',
  // Handelszentren bringen 2 Europapunkte: der Ausbau konkurriert nun mit einer neuen Vertretung.
  points: { ...BALANCE_V3.points, center: 2 },
  compass: { ...BALANCE_V3.compass, bureaucracy: 'onebuild' },
  // Ohne gemeinsames Projekt wächst die Spannung: ab Runde 3 kostet eine Runde ohne vollendetes
  // Gemeinschaftsprojekt 1 Stabilität.
  stability: { ...BALANCE_V3.stability, tension: 1, tensionFrom: 3 },
  // Mehrere vollendete Projekte in derselben Runde bringen zusammen höchstens +1 Stabilität.
  project: { ...BALANCE_V3.project, stabilityPerRound: 1 },
  // Ein gescheiterter Rettungsfonds kostet Europa einen weiteren Stabilitätspunkt.
  fund: { ...BALANCE_V3.fund, failure: 1 },
  // Beschaffung ist eine Notlösung: nur ohne bezahlbares Bau-, Verbindungs- oder Projektvorhaben.
  procure: { onlyWhenBlocked: true },
  maxDiscount: { classic: 1, strategy: 2 },
  // Runde 11 fällt mit der Schuldenkrise (−2) zusammen; die doppelte Belastung entfällt.
  pressureRounds: [5, 9],
}) as TableBalance

let experiment: TableBalance | null = null
/**
 * Nur für Simulationen: ersetzt einzelne Werte der Regelversion 4 für einen Messlauf.
 * Die Oberfläche ruft diese Funktion nie auf.
 */
export function setExperiment(patch: Partial<TableBalance> | null) {
  experiment = patch ? ({ ...BALANCE_V4, ...patch } as TableBalance) : null
}
export const balanceFor = (s: { version: number }): TableBalance =>
  s.version >= 4 ? (experiment ?? BALANCE_V4) : BALANCE_V3
