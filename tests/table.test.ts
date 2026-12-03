import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  createGame,
  applyAction,
  getLegalActions,
  validateAction,
  actionPrice,
  serializeGame,
  deserializeGame,
  production,
} from '../src/engine/rules'
import { runTo, botAction } from '../src/engine/bots'
import { tableCities, tableRoutes } from '../src/data/tableAtlas'
import {
  botNames,
  resources,
  totalRounds,
  roundEvents,
  rate,
  type GameConfig,
  type GameState,
} from '../src/engine/model'
import { sectors, supply, rollSector } from '../src/engine/tableRules'
import { polygonXY } from '../src/rendering/tableObjects'
import { previewAction } from '../src/engine/preview'
const create = (
  count = 4,
  mode: GameConfig['mode'] = 'classic',
  autoStart = true
) =>
  createGame(
    {
      rules: 3,
      mode,
      name: 'Rat',
      color: 5,
      avatar: 2,
      autoStart,
      bots: botNames.slice(0, count - 1),
      difficulty: 'Normal',
    },
    1990
  )
const pre = () => runTo(create(), (s) => s.phase === 'turn')
const spun = () => applyAction(pre(), { type: 'spin' })
describe('Spieltisch der dritten Ausgabe', () => {
  it.each([4, 5, 6])(
    'verteilt %i verschiedene Plätze, Farben, Startorte und stabile Polygonseiten',
    (count) => {
      const s = create(count),
        vertices = polygonXY(count, 12.8)
      expect(new Set(s.players.map((p) => p.color)).size).toBe(count)
      expect(
        new Set(s.players.flatMap((p) => p.buildings.map((b) => b.city))).size
      ).toBe(count * 2)
      expect(vertices).toHaveLength(count)
      const len = vertices[0].distanceTo(vertices[1])
      vertices.forEach((v, i) =>
        expect(v.distanceTo(vertices[(i + 1) % count])).toBeCloseTo(len, 8)
      )
      expect(s.players[0].stock).toEqual({
        kapital: 3,
        industrie: 2,
        wissen: 1,
        diplomatie: 1,
      })
    }
  )
  it('erreicht alle 44 Orte auf 80 eindeutigen Routen', () => {
    const seen = new Set([tableCities[0].id])
    for (let i = 0; i < 44; i++)
      for (const r of tableRoutes)
        if (seen.has(r.a) || seen.has(r.b)) {
          seen.add(r.a)
          seen.add(r.b)
        }
    expect(tableCities.length).toBe(44)
    expect(new Set(tableRoutes.map((r) => r.id)).size).toBe(80)
    expect(seen.size).toBe(44)
    for (const r of resources)
      expect(tableCities.filter((c) => c.resource === r)).toHaveLength(11)
  })
  it('verteilt alle zwölf historischen Ereignisse einmal auf acht beziehungsweise zwölf Runden', () => {
    for (const mode of ['classic', 'strategy'] as const) {
      const s = create(5, mode)
      expect(
        Array.from({ length: totalRounds(s) }, (_, i) =>
          roundEvents({ ...s, round: i + 1 })
        ).flat()
      ).toEqual([...Array(12).keys()])
    }
  })
  it('ermöglicht manuelle Startwahl in umgekehrter zweiter Reihenfolge', () => {
    let t = create(6, 'classic', false)
    const order: number[] = []
    while (t.phase === 'draft') {
      order.push(t.active)
      t = applyAction(t, botAction(t))
    }
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0])
    expect(t.phase).toBe('event')
  })
  it('dreht einmal je Zug und erhält beide Aktionen, auch nach erneutem Laden', () => {
    const s = pre(),
      t = applyAction(s, { type: 'spin' })
    expect(getLegalActions(s)).toEqual([{ type: 'spin' }])
    expect(t.ap).toBe(2)
    expect(validateAction(t, { type: 'spin' })).toBeTruthy()
    expect(deserializeGame(serializeGame(t))).toEqual(t)
    expect(applyAction(t, { type: 'end' }).table!.sector).toBeNull()
  })
  it('hat acht erreichbare Sektoren, verhindert aufeinanderfolgende Herausforderungen für dieselbe Delegation', () => {
    const s = pre(),
      pick = () =>
        new Set(
          Array.from({ length: 100 }, (_, i) => rollSector(s, (i + 0.5) / 100))
        )
    expect(pick().size).toBe(sectors.length)
    s.table!.last[0] = 6
    expect([...pick()].every((k) => k >= 0 && k < 6)).toBe(true)
  })
  it('berücksichtigt den Versorgungsengpass auch bei Forschungsgebäuden ohne Industriegrundpreis', () => {
    const s = spun()
    s.table!.sector = 6
    const a = {
      type: 'build',
      city: s.players[0].buildings[0].city,
      kind: 'research',
    } as const
    expect(actionPrice(s, a).cost.industrie).toBe(1)
    expect(previewAction(s, a).modifiers.at(-1)?.name).toBe(
      'Versorgungsengpass'
    )
    s.edition!.used[0].push('build')
    expect(actionPrice(s, a).cost.industrie).toBeUndefined()
  })
  it('wendet Netzertrag und Lagergrenze auf die echte Produktion an', () => {
    const s = pre(),
      p = s.players[0]
    p.buildings = ['Paris', 'Brüssel', 'Amsterdam'].map((city) => ({
      city,
      level: 1,
      extension: null,
      starting: true,
    }))
    p.routes = ['Brüssel–Paris', 'Brüssel–Amsterdam'].map(
      (id, i) =>
        tableRoutes.find(
          (r) => [r.a, r.b].sort().join() === id.split('–').sort().join()
        )?.id ?? 'missing' + i
    )
    const before = production(
      { ...s, players: [{ ...p, routes: [] }, ...s.players.slice(1)] },
      { ...p, routes: [] }
    )
    expect(production(s, p).kapital).toBe(before.kapital + 1)
  })
  it('begrenzt Beschaffung, Markt und direkte Verhandlung unabhängig von Bauaktionen', () => {
    let s = spun()
    s.table!.sector = 7
    s.players[0].stock.kapital = 7
    expect(rate(s)).toBe(5)
    s = applyAction(s, { type: 'market', give: 'kapital', take: 'wissen' })
    expect(s.ap).toBe(2)
    expect(
      validateAction(s, { type: 'market', give: 'kapital', take: 'wissen' })
    ).toBeTruthy()
    s = applyAction(s, { type: 'procure', resource: 'industrie' })
    expect(s.ap).toBe(1)
    expect(
      validateAction(s, { type: 'procure', resource: 'kapital' })
    ).toBeTruthy()
  })
  it('respektiert die Grenze eingehender Geschäfte auch nach Verbrauch aller Aktionsmarker', () => {
    const s = spun()
    s.ap = 0
    const a = getLegalActions(s).find((a) => a.type === 'offer')!
    if (a.type !== 'offer') throw Error('Angebot erwartet')
    expect(previewAction(s, a).ap).toBe(0)
    expect(applyAction(s, a).ap).toBe(0)
    s.table!.incoming[a.to] = 2
    expect(validateAction(s, a)).toContain('zwei eingehende')
  })
  it('bucht eine erschöpfte Figur, ein volles Lager und eine Projektmehrheit nicht', () => {
    const s = spun(),
      p = s.players[0]
    p.stock.wissen = 8
    expect(
      validateAction(s, { type: 'procure', resource: 'wissen' })
    ).toContain('voll')
    p.routes = tableRoutes.slice(0, 10).map((r) => r.id)
    expect(supply(s, p, 'route')).toBe(0)
    expect(
      validateAction(s, { type: 'route', route: tableRoutes[12].id })
    ).toContain('Figuren')
    s.contributions[0] = [0, 0]
    expect(validateAction(s, { type: 'project', index: 0 })).toContain('Anteil')
  })
  it('begrenzt Kaufpreis und Folgeertrag der digitalen Buchhaltung in Ausgabe drei', () => {
    const s = create(4, 'strategy')
    const p = s.players[0],
      before = production(s, p)
    expect(actionPrice(s, { type: 'tech', index: 2 }).cost).toEqual({
      wissen: 1,
      industrie: 1,
    })
    s.edition!.tech[0].push(2)
    expect(production(s, p).kapital - before.kapital).toBe(1)
  })
  it('rekonstruiert eine echte Partie der vorherigen Ausgabe', () => {
    const s = deserializeGame(
      readFileSync('tests/fixtures/klassik-2.json', 'utf8')
    )
    expect(s.version).toBe(2)
    expect(totalRounds(s)).toBe(6)
    expect(runTo(s, (t) => t.phase === 'end').round).toBe(6)
  })
  it('führt denselben Sechserspielstand unabhängig von der Darstellung identisch zu Ende', () => {
    const s = runTo(
        create(6, 'strategy'),
        (t) => t.round === 7 && t.phase === 'event'
      ),
      finish = (t: GameState) => runTo(t, (x) => x.phase === 'end')
    expect(finish(deserializeGame(serializeGame(s)))).toEqual(finish(s))
  })
})
