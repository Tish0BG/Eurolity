import { describe, it, expect } from 'vitest'
import { cities, routes, countries } from '../src/data/board'
import { events, archive, questions } from '../src/data/history'
import {
  createGame,
  validateAction,
  applyAction,
  collectIncome,
  resolveHistoricalEvent,
  costFor,
  getLegalActions,
  deserializeGame,
  serializeGame,
  production,
} from '../src/engine/rules'
import { botAction, runTo } from '../src/engine/bots'
import { missions, score, results, cityById } from '../src/engine/missions'
import {
  balance,
  eventIndex,
  epoch,
  resources,
  rate,
  type GameConfig,
  type GameAction,
  type GameState,
} from '../src/engine/model'
const config: GameConfig = {
  mode: 'standard',
  name: 'Testdelegation',
  color: 1,
  avatar: 2,
  autoStart: true,
  difficulty: 'Normal',
  bots: ['Clara', 'Emil'],
}
const create = (part: Partial<GameConfig> = {}) =>
  createGame({ ...config, ...part }, 9245)
const turn = () => runTo(create(), (s) => s.phase === 'turn')
const rich = (s: GameState) => {
  resources.forEach((r) => (s.players[s.active].stock[r] = 16))
  return s
}
describe('Spielbrett und historisches Material', () => {
  it('führt eindeutige Standorte und vollständige Verbindungen', () => {
    expect(cities).toHaveLength(24)
    expect(new Set(routes.map((r) => r.id)).size).toBe(38)
    expect(routes.every((r) => cityById.has(r.a) && cityById.has(r.b))).toBe(
      true
    )
    expect(countries.length).toBeGreaterThan(30)
  })
  it('enthält die chronologischen Karten, Quellen und eindeutige Quizlösungen', () => {
    expect(events.length).toBe(12)
    expect(archive.length).toBeGreaterThanOrEqual(24)
    expect(questions.length).toBeGreaterThanOrEqual(36)
    expect(
      questions.every(
        (q) =>
          new Set(q.options).size === 4 &&
          q.options[q.correct] &&
          q.source.startsWith('https://')
      )
    ).toBe(true)
    expect(events.map((e) => e.year)).toEqual(
      [...events.map((e) => e.year)].sort((a, b) => a - b)
    )
  })
})
describe('Aufstellung und Wirtschaft', () => {
  it('startet mit vorgegebenen Vorräten, privater Auswahl und null EP', () => {
    const s = create()
    for (const p of s.players) {
      expect(p.stock).toEqual(balance.start)
      expect(score(s, p)).toBe(0)
      expect(p.buildings).toHaveLength(2)
    }
    expect(s.players[0].missions).toHaveLength(3)
    expect(s.players[1].missions).toHaveLength(2)
  })
  it('verteilt sechs verschiedene Startstädte und verschiedene Spezialisierungen', () => {
    const s = create()
    expect(
      new Set(s.players.flatMap((p) => p.buildings.map((b) => b.city))).size
    ).toBe(6)
    expect(
      s.players.every(
        (p) =>
          new Set(p.buildings.map((b) => cityById.get(b.city)!.resource))
            .size === 2
      )
    ).toBe(true)
  })
  it('nutzt im Entwurf die Schlangenreihenfolge und verhindert doppelte Städte', () => {
    let s = create({ autoStart: false })
    const order = []
    while (s.phase === 'draft') {
      order.push(s.active)
      const a = botAction(s)
      s = applyAction(s, a)
      if (s.phase === 'draft') expect(validateAction(s, a)).toBeTruthy()
    }
    expect(order).toEqual([0, 1, 2, 2, 1, 0])
  })
  it('berechnet Produktion, Stabilität und Lagerlimit', () => {
    const s = turn(),
      p = s.players[0]
    p.buildings = [
      { city: 'Frankfurt', starting: true, level: 2, extension: 'research' },
    ]
    s.stability = 8
    expect(production(s, p)).toEqual({
      kapital: 5,
      industrie: 1,
      wissen: 1,
      diplomatie: 0,
    })
    p.stock.kapital = 19
    const old = p.stock.wissen
    collectIncome(s)
    expect(p.stock.kapital).toBe(20)
    expect(p.stock.wissen).toBe(old + 1)
    s.stability = 3
    expect(production(s, p).kapital).toBe(3)
  })
  it('wendet gebündelte Ereignisse und Epochen chronologisch an', () => {
    let s = create({ mode: 'quick' })
    s = applyAction(s, botAction(s))
    const t = applyAction(s, { type: 'next' })
    expect(t.players[0].stock.industrie).toBe(4)
    expect(t.log.map((l) => l.text)).toEqual(
      events.slice(0, 2).map((e) => e.date + ' · ' + e.title)
    )
    t.round = 4
    expect(epoch(t)).toBe(3)
    expect(eventIndex(t)).toBe(7)
  })
})
describe('Bauen und Aktionsgrenzen', () => {
  it('prüft Voraussetzungen, Kosten und genau einen Aktionspunkt', () => {
    const s = turn()
    const a = getLegalActions(s).find((a) => a.type === 'route')!
    const before = s.players[0].stock.industrie
    const t = applyAction(s, a)
    expect(t.ap).toBe(1)
    expect(t.players[0].stock.industrie).toBe(before - costFor(s, a).industrie!)
    expect(score(t, t.players[0])).toBe(1)
    expect(validateAction(t, a)).toBeTruthy()
    expect(s.ap).toBe(2)
  })
  it('weist Bau außerhalb des Netzes und Bau ohne Mittel zurück', () => {
    const s = turn()
    const remote = routes.find((r) =>
      s.players[0].buildings.every((b) => b.city !== r.a && b.city !== r.b)
    )!
    expect(validateAction(s, { type: 'route', route: remote.id })).toMatch(
      /anschließen/
    )
    const a = getLegalActions(s).find((a) => a.type === 'route')!
    s.players[0].stock.industrie = 0
    expect(() => applyAction(s, a)).toThrow(/Ressourcen/)
    s.ap = 0
    expect(getLegalActions(s)).toEqual([{ type: 'end' }])
  })
  it('respektiert Belegung und fremde Gebäude beim Streckenbau', () => {
    const s = rich(turn()),
      r = routes[0]
    s.players[0].buildings[0].city = r.a
    for (const p of s.players.slice(1)) p.buildings[0].city = r.b
    expect(validateAction(s, { type: 'route', route: r.id })).toBeNull()
    s.players[0].routes = [r.id]
    expect(
      validateAction(s, { type: 'build', kind: 'office', city: r.b })
    ).toMatch(/belegt|vertreten/)
    s.players[0].routes = []
    s.players.slice(1).forEach((p) => (p.routes = [r.id]))
    expect(validateAction(s, { type: 'route', route: r.id })).toMatch(/belegt/)
  })
  it('unterscheidet Ausbau, Erweiterung und deren Produktion', () => {
    const s = rich(turn())
    const city = s.players[0].buildings[0].city
    const center = { type: 'build', kind: 'center', city } as const
    expect(validateAction(s, center)).toMatch(/1957/)
    s.round = 3
    const t = applyAction(s, center)
    const u = applyAction(t, { type: 'build', kind: 'research', city })
    expect(score(u, u.players[0])).toBe(3)
    u.ap = 1
    expect(validateAction(u, { type: 'build', kind: 'culture', city })).toMatch(
      /belegt/
    )
  })
  it('beendet den Ost-West-Aufpreis und gewährt 1993/1995 nur einen Rabatt', () => {
    const s = rich(turn()),
      r = routes.find((r) => r.border)!
    s.players[0].buildings[0].city = r.a
    const a = { type: 'route', route: r.id } as const
    expect(costFor(s, a).industrie).toBe(3)
    s.round = 7
    expect(costFor(s, a).industrie).toBe(2)
    s.round = 8
    expect(costFor(s, a).kapital).toBe(0)
    const t = applyAction(s, a)
    expect(costFor(t, a).kapital).toBe(1)
  })
})
describe('Handel, Kooperation und Missionen', () => {
  it('wendet die Marktverhältnisse und das Lagerlimit an', () => {
    const s = rich(turn())
    const a = { type: 'market', give: 'kapital', take: 'wissen' } as const
    expect(rate(s)).toBe(3)
    s.round = 4
    const t = applyAction(s, a)
    expect(t.players[0].stock.kapital).toBe(14)
    expect(t.players[0].stock.wissen).toBe(17)
    s.players[0].stock.wissen = 20
    expect(validateAction(s, a)).toMatch(/voll/)
  })
  it('überträgt Ressourcen bei Annahme gleichzeitig und prüft beide Lager', () => {
    const s = rich(turn())
    s.active = 1
    const a = {
      type: 'offer',
      to: 0,
      give: 'kapital',
      take: 'wissen',
      giveN: 2,
      takeN: 1,
    } as const
    const t = applyAction(s, a)
    expect(t.offer).toBeTruthy()
    expect(t.ap).toBe(1)
    expect(t.players[0].stock).toEqual(s.players[0].stock)
    const u = applyAction(t, { type: 'reply', accept: true })
    expect(u.players[0].stock.kapital).toBe(s.players[0].stock.kapital + 2)
    expect(u.players[1].stock.wissen).toBe(s.players[1].stock.wissen + 1)
    expect(u.ap).toBe(1)
    s.players[0].stock.kapital = 20
    expect(validateAction(s, a)).toMatch(/Lagerlimit/)
  })
  it('verhindert negative, gebrochene und ressourcenlose Angebote', () => {
    const s = turn()
    for (const n of [-1, 0, 0.5, 21])
      expect(
        validateAction(s, {
          type: 'offer',
          to: 1,
          give: 'kapital',
          take: 'wissen',
          giveN: n,
          takeN: 1,
        })
      ).toBeTruthy()
  })
  it('zählt Projektmarker erst bei Vollendung und sperrt doppelte Beiträge', () => {
    let s = rich(turn())
    s.round = 2
    const a = { type: 'project', index: 0 } as const
    s = applyAction(s, a)
    expect(score(s, s.players[0])).toBe(0)
    expect(validateAction(s, a)).toMatch(/Zug/)
    s.active = 1
    s.ap = 2
    s = applyAction(s, a)
    s.active = 2
    s.ap = 1
    s = applyAction(s, a)
    expect(s.stability).toBe(8)
    for (const p of s.players) expect(score(s, p)).toBe(2)
  })
  it('schließt eine erfüllte Mission einmalig durch eine Aktion ab', () => {
    let s = rich(turn())
    s.players[0].missions = [15, 16]
    s.players[0].routes = routes.slice(0, 2).map((r) => r.id)
    const a = { type: 'mission', index: 15 } as const
    s = applyAction(s, a)
    expect(s.players[0].done).toEqual([15])
    expect(score(s, s.players[0])).toBe(2 + missions[15].points)
    expect(validateAction(s, a)).toBeTruthy()
  })
  it('lässt bei null Stabilität die letzte Rettung zu', () => {
    let s = turn()
    s.stability = 0
    s.turn = 2
    s.active = 2
    s = applyAction(s, { type: 'end' })
    expect(s.phase).toBe('decision')
    for (let i = 0; i < 3; i++)
      s = applyAction(s, { type: 'vote', pay: i < 2 ? 'kapital' : null })
    expect(s.stability).toBe(2)
    expect(s.phase).toBe('summary')
  })
  it('beendet die gescheiterte gemeinsame Rettung ohne Gewinner', () => {
    let s = turn()
    s.round = 11
    s.stability = 1
    resolveHistoricalEvent(s)
    s.turn = 2
    s.active = 2
    s = applyAction(s, { type: 'end' })
    for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'vote', pay: null })
    s = applyAction(s, { type: 'next' })
    expect(s.phase).toBe('end')
    expect(results(s).winners).toEqual([])
  })
})
describe('Wertung, Speicherformat und vollständige Partien', () => {
  it('vergibt geteilte Preise und einen gemeinsamen Sieg bei völligem Gleichstand', () => {
    const s = create()
    for (const p of s.players) p.routes = routes.slice(0, 2).map((r) => r.id)
    const r = results(s)
    expect(r.rows.every((x) => x.awards[0] === 2)).toBe(true)
    expect(r.winners).toHaveLength(3)
    s.players[1].stock.kapital++
    expect(results(s).winners).toEqual([1])
  })
  it('rekonstruiert die Einkommensphase und Einnahmen ohne Doppelauszahlung', () => {
    let s = create()
    s = applyAction(s, botAction(s))
    s = applyAction(s, { type: 'next' })
    expect(deserializeGame(serializeGame(s))).toEqual(s)
    s = applyAction(s, { type: 'next' })
    expect(deserializeGame(serializeGame(s))).toEqual(s)
  })
  it('lehnt beschädigte Konfigurationen und illegale Aktionshistorien ab', () => {
    expect(() => deserializeGame('[')).toThrow()
    const d = JSON.parse(serializeGame(create()))
    d.actions = [{ type: 'route', route: 'falsch' }]
    expect(() => deserializeGame(JSON.stringify(d))).toThrow()
    d.config.bots = []
    expect(() => deserializeGame(JSON.stringify(d))).toThrow()
  })
  it('liefert für gleiche Seeds und Aktionen dieselbe vollständige Partie', () => {
    const finish = () =>
      runTo(create({ mode: 'quick' }), (s) => s.phase === 'end')
    const a = finish()
    expect(a).toEqual(finish())
    expect(a.round).toBe(6)
    expect(a.series).toHaveLength(6)
    expect(deserializeGame(serializeGame(a))).toEqual(a)
  })
  it('spielt zwölf Runden auch mit drei Gegnern', () => {
    const s = runTo(
      create({ bots: ['Clara', 'Emil', 'Alexander'] }),
      (t) => t.phase === 'end'
    )
    expect(s.round).toBe(12)
    expect(s.series).toHaveLength(12)
    expect(
      s.players.every((p) =>
        resources.every((r) => p.stock[r] >= 0 && p.stock[r] <= 20)
      )
    ).toBe(true)
  })
})
describe('Grenzfälle über Phasenwechsel', () => {
  it('erlaubt nur einen kostenlosen zweiten Handelsvorschlag samt Gegenvorschlag', () => {
    let s = rich(turn())
    s.round = 8
    s.active = 1
    const a = {
      type: 'offer',
      to: 0,
      give: 'kapital',
      take: 'wissen',
      giveN: 1,
      takeN: 1,
    } as const
    s = applyAction(s, a)
    s = applyAction(s, { type: 'reply', accept: false })
    expect(s.retry).toBe(true)
    const before = s.ap
    s = applyAction(s, a)
    expect(s.ap).toBe(before)
    s = applyAction(s, { type: 'reply', accept: false })
    expect(s.retry).toBe(false)
    s.ap = 0
    expect(validateAction(s, a)).toBeTruthy()
  })
  it.each(['standard', 'quick'] as const)(
    'erlaubt das gemeinsame Scheitern aus einer regulären Eröffnung im Modus %s',
    (mode) => {
      let s = create({ mode })
      while (s.phase !== 'end') {
        const a: GameAction =
          s.phase === 'turn'
            ? { type: 'end' }
            : s.phase === 'decision'
              ? { type: 'vote', pay: null }
              : s.phase === 'quiz'
                ? { type: 'answer', choice: -1 }
                : botAction(s)
        s = applyAction(s, a)
      }
      expect(s.stability).toBe(0)
      expect(results(s).winners).toHaveLength(0)
    }
  )
  it('prüft Beitragshöchstgrenzen bei vier Teilnehmern', () => {
    let s = rich(turn())
    s.round = 2
    s.contributions[0] = [0, 0]
    expect(validateAction(s, { type: 'project', index: 0 })).toMatch(
      /ausgeschöpft/
    )
  })
  it('hält die Einkommens- und Epochenphase beim Fortsetzen stabil', () => {
    let s = runTo(
      create({ mode: 'quick' }),
      (s) => s.round === 2 && s.phase === 'income'
    )
    let loaded = deserializeGame(serializeGame(s))
    expect(applyAction(loaded, { type: 'next' })).toEqual(
      applyAction(s, { type: 'next' })
    )
  })
})
it('erkennt einen beschädigten Snapshot trotz gültiger Aktionshistorie', () => {
  const d = JSON.parse(serializeGame(turn()))
  d.state.players[0].stock.kapital = -1
  expect(() => deserializeGame(JSON.stringify(d))).toThrow(/Aktionshistorie/)
})
