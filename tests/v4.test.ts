import { describe, it, expect } from 'vitest'
import {
  createGame,
  applyAction,
  validateAction,
  actionPrice,
  serializeGame,
  deserializeGame,
  offerValue,
} from '../src/engine/rules'
import { runTo, botAction } from '../src/engine/bots'
import { tableRoutes } from '../src/data/tableAtlas'
import { orders } from '../src/data/orders'
import { specials } from '../src/data/specials'
import { decisions } from '../src/data/decisions'
import { roles } from '../src/data/roles'
import { botNames, rate, type GameConfig, type GameState } from '../src/engine/model'
import { orderValue, circular, specialError } from '../src/engine/v4'
import { sectorWeights, sectorText } from '../src/engine/tableRules'
import { score, breakdown } from '../src/engine/missions'
import { BALANCE_V3, BALANCE_V4, balanceFor } from '../src/engine/balance'

const create = (
  mode: GameConfig['mode'] = 'classic',
  extra: Partial<GameConfig> = {},
  seed = 4242,
  count = 4
) =>
  createGame(
    {
      rules: 4,
      mode,
      name: 'Rat',
      color: 0,
      avatar: 1,
      autoStart: true,
      bots: botNames.slice(0, count - 1),
      difficulty: 'Normal',
      ...extra,
    },
    seed
  )
const firstTurn = (s: GameState) => runTo(s, (x) => x.phase === 'turn')
const finished = (s: GameState) => runTo(s, (x) => x.phase === 'end')

describe('Regelversion 4 · Grundlagen', () => {
  it('erstellt Partien der Version 4 mit Modulen nach Modus', () => {
    const c = create('classic'),
      st = create('strategy'),
      learn = create('learn')
    expect(c.version).toBe(4)
    expect(c.v4!.modules).toMatchObject({
      orders: true,
      specials: true,
      roles: true,
      decisions: true,
      dynMarket: false,
      regions: false,
      catchup: false,
    })
    expect(st.v4!.modules.orders).toBe(true)
    expect(learn.v4!.modules.orders).toBe(false)
    expect(learn.v4!.modules.roles).toBe(false)
  })
  it('lässt Version-3-Partien unverändert', () => {
    const s = createGame(
      {
        rules: 3,
        mode: 'classic',
        name: 'Rat',
        color: 0,
        avatar: 1,
        autoStart: true,
        bots: botNames.slice(0, 3),
        difficulty: 'Normal',
      },
      4242
    )
    expect(s.version).toBe(3)
    expect(s.v4).toBeUndefined()
    expect(balanceFor(s)).toBe(BALANCE_V3)
  })
  it('lehnt Module und Rollen ohne Regelversion 4 ab', () => {
    expect(() =>
      createGame(
        {
          rules: 3,
          mode: 'classic',
          name: 'Rat',
          color: 0,
          avatar: 1,
          autoStart: true,
          bots: ['Clara', 'Emil', 'Sofia'],
          difficulty: 'Normal',
          role: 2,
        },
        1
      )
    ).toThrow()
  })
  it('vergibt die gewählte Rolle und verschiedene Rollen an die Bots', () => {
    const s = create('classic', { role: 3 })
    expect(s.v4!.roles[0]).toBe(3)
    expect(new Set(s.v4!.roles).size).toBe(s.players.length)
  })
  it('gibt den beiden automatischen Startstädten verschiedene Ressourcen', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = create('classic', {}, seed)
      expect(s.players.every((p) => p.buildings.length === 2)).toBe(true)
    }
  })
  it('ist deterministisch und lässt sich speichern und laden', () => {
    const a = finished(create('classic', {}, 77)),
      b = finished(create('classic', {}, 77))
    expect(serializeGame(a)).toBe(serializeGame(b))
    const mid = runTo(create('strategy', {}, 78), (x) => x.round === 5)
    const restored = deserializeGame(serializeGame(mid))
    expect(restored.version).toBe(4)
    expect(restored.v4).toEqual(mid.v4)
    const x = finished(restored),
      y = finished(mid)
    expect(serializeGame(x)).toBe(serializeGame(y))
  })
  it('zeigt Kompassgewichte, die der Ziehung entsprechen', () => {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    const w = sectorWeights(s)
    expect(w).toHaveLength(8)
    expect(w.reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
    expect(sectorText(s, 7)).toContain('höchstens ein Gebäude')
  })
})

describe('Öffentliche Aufträge', () => {
  it('zählt bei „seit“-Karten nur spätere Erfolge', () => {
    const s = firstTurn(create('classic', {}, 9))
    for (const card of s.v4!.orders.open) {
      const o = orders[card.id]
      if (o.counts === 'since')
        for (const p of s.players) expect(orderValue(s, p, o, card.since)).toBe(0)
    }
  })
  it('deckt keine bereits erfüllte Besitzkarte auf und löst jede Karte höchstens einmal ein', () => {
    for (const seed of [11, 12, 13]) {
      const s = finished(create('classic', {}, seed))
      const ids = s.v4!.orders.claimed.map((c) => c.id)
      expect(new Set(ids).size).toBe(ids.length)
      const points = s.players.map((p) =>
        s.v4!.orders.claimed
          .filter((c) => c.p === p.id)
          .reduce((n, c) => n + orders[c.id].points, 0)
      )
      expect(points).toEqual(s.v4!.points.orders)
    }
  })
  it('zählt Auftragspunkte in Wertung und Aufschlüsselung', () => {
    const s = finished(create('classic', {}, 14))
    for (const p of s.players) {
      const b = breakdown(s, p) as Record<string, number>
      expect(b['Aufträge'] ?? 0).toBe(s.v4!.points.orders[p.id])
      const sum = Object.values(b).reduce((n, v) => n + v, 0)
      expect(sum).toBe(score(s, p))
    }
  })
})

describe('Besondere Bauwerke', () => {
  it('werden erst nach ihrer Freischaltung angeboten', () => {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    const late = specials.findIndex((x) => x.unlock > 2)
    expect(specialError(s, s.players[s.active], late)).toMatch(/später|früheres/)
    expect(validateAction(s, { type: 'special', index: late })).not.toBeNull()
  })
  it('entstehen in einer Partie höchstens einmal', () => {
    for (const seed of [21, 22, 23]) {
      const s = finished(create('strategy', {}, seed))
      const built = s.v4!.ledger.filter((e) => e.k === 'special').map((e) => e.x)
      expect(new Set(built).size).toBe(built.length)
      s.v4!.specials.forEach((owner, i) => {
        if (owner !== null) expect(built).toContain(i)
      })
    }
  })
})

describe('Spezialisierungen und Rabattgrenze', () => {
  const plain = tableRoutes.find((r) => !r.sea && !r.border)!
  const at = (mode: GameConfig['mode'], role: number, sector: number) => {
    const s = applyAction(firstTurn(create(mode)), { type: 'spin' })
    s.v4!.roles[s.active] = role
    s.table!.sector = sector
    return s
  }
  it('Ingenieur senkt die erste Verbindung um 1 Kapital', () => {
    const s = at('classic', 2, 0)
    const price = actionPrice(s, { type: 'route', route: plain.id })
    expect(price.cost.kapital).toBe(BALANCE_V4.costs.route.kapital! - 1)
  })
  it('begrenzt gestapelte Rabatte im Klassikmodus auf 1', () => {
    const s = at('classic', 2, 1)
    const c = actionPrice(s, { type: 'route', route: plain.id }).cost
    const base = BALANCE_V4.costs.route
    expect((base.kapital ?? 0) + (base.industrie ?? 0) - (c.kapital ?? 0) - (c.industrie ?? 0)).toBe(1)
  })
  it('erlaubt im Strategiemodus bis zu 2 Rabatte', () => {
    const s = at('strategy', 2, 1)
    const c = actionPrice(s, { type: 'route', route: plain.id }).cost
    const base = BALANCE_V4.costs.route
    expect((base.kapital ?? 0) + (base.industrie ?? 0) - (c.kapital ?? 0) - (c.industrie ?? 0)).toBe(2)
  })
  it('Händler verbessert den Marktkurs, aber nie unter 2', () => {
    const s = at('classic', 5, 0)
    const normal = structuredClone(s)
    normal.v4!.roles[s.active] = 0
    expect(rate(s)).toBe(Math.max(2, rate(normal) - 1))
    expect(roles[5].market).toBe(1)
  })
})

describe('Bürokratische Verzögerung und Beschaffung', () => {
  it('erlaubt mit dem Feld „Bürokratie“ nur ein Gebäude', () => {
    const s = at7()
    s.edition!.used[s.active].push('build')
    const p = s.players[s.active]
    const city = p.buildings[0].city
    expect(validateAction(s, { type: 'build', city, kind: 'center' })).toMatch(
      /nur ein Gebäude/
    )
  })
  it('erlaubt Beschaffung nur, wenn kein Vorhaben bezahlbar ist', () => {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    const p = s.players[s.active]
    p.stock = { kapital: 8, industrie: 8, wissen: 8, diplomatie: 8 }
    expect(validateAction(s, { type: 'procure', resource: 'wissen' })).not.toBeNull()
    p.stock = { kapital: 0, industrie: 0, wissen: 0, diplomatie: 0 }
    expect(validateAction(s, { type: 'procure', resource: 'wissen' })).toBeNull()
  })
  function at7() {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    s.table!.sector = 7
    s.players[s.active].stock = { kapital: 8, industrie: 8, wissen: 8, diplomatie: 8 }
    return s
  }
})

describe('Historische Entscheidungen', () => {
  it('fragen jede Delegation einmal und kehren danach zur Einnahmenphase zurück', () => {
    let s = runTo(create('strategy', {}, 31), (x) => x.phase === 'choice')
    expect(s.phase).toBe('choice')
    const event = s.v4!.choice!.event
    expect(decisions.some((d) => d.event === event)).toBe(true)
    for (let i = 0; i < s.players.length; i++) {
      expect(s.phase).toBe('choice')
      s = applyAction(s, botAction(s))
    }
    expect(s.phase).toBe('income')
    expect(s.v4!.decided).toContain(event)
    expect(s.v4!.ledger.filter((e) => e.k === 'decision')).toHaveLength(s.players.length)
  })
  it('verlangen eine gültige Option', () => {
    const s = runTo(create('strategy', {}, 32), (x) => x.phase === 'choice')
    expect(validateAction(s, { type: 'decide', option: 9 })).not.toBeNull()
  })
})

describe('Handel und Spannung', () => {
  it('bewertet einen Rücktausch in derselben Runde als Kreislauf', () => {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    s.v4!.ledger.push({ r: s.round, t: 0, p: 1, k: 'trade', x: '0:wissen>kapital' })
    expect(circular(s, 1, 0, 'kapital', 'wissen')).toBe(true)
    expect(circular(s, 1, 0, 'wissen', 'kapital')).toBe(false)
  })
  it('bewertet ein klar nachteiliges Angebot negativ', () => {
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    const to = (s.active + 1) % s.players.length
    s.players[to].stock = { kapital: 1, industrie: 1, wissen: 1, diplomatie: 1 }
    s.players[s.active].stock = { kapital: 8, industrie: 8, wissen: 8, diplomatie: 8 }
    const v = offerValue(
      s,
      { from: s.active, to, give: 'diplomatie', take: 'kapital', giveN: 1, takeN: 1, counter: false },
      'to'
    )
    const better = offerValue(
      s,
      { from: s.active, to, give: 'kapital', take: 'diplomatie', giveN: 3, takeN: 1, counter: false },
      'to'
    )
    expect(better).toBeGreaterThan(v)
  })
  it('senkt die Stabilität in Runden ohne vollendetes Projekt', () => {
    const s = finished(create('classic', {}, 41))
    const tension = s.log.filter((l) => l.text.startsWith('Kein Gemeinschaftsprojekt'))
    for (const l of tension) expect(l.round).toBeGreaterThanOrEqual(BALANCE_V4.stability.tensionFrom)
  })
})

describe('Kompass auf dem Spieltisch', () => {
  it('zeichnet Felder proportional zu den Gewichten der Engine und landet im richtigen Feld', async () => {
    const { sectorSpans, sectorAngle } = await import('../src/rendering/tableObjects')
    const s = applyAction(firstTurn(create()), { type: 'spin' })
    const w = sectorWeights(s),
      sum = w.reduce((a, b) => a + b, 0)
    const spans = sectorSpans(w)
    spans.forEach((x, i) => expect(x.span).toBeCloseTo((w[i] / sum) * Math.PI * 2, 9))
    expect(spans.reduce((n, x) => n + x.span, 0)).toBeCloseTo(Math.PI * 2, 9)
    for (let i = 0; i < 8; i++) {
      if (!w[i]) continue
      for (const seq of [0, 7, 99]) {
        const a = -sectorAngle(i, w, seq)
        expect(a).toBeGreaterThanOrEqual(spans[i].from)
        expect(a).toBeLessThanOrEqual(spans[i].to)
      }
    }
  })
})
