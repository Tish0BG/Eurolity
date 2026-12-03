import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import {
  createGame,
  applyAction,
  getLegalActions,
  validateAction,
  serializeGame,
  deserializeGame,
  actionPrice,
} from '../src/engine/rules'
import { regularIncome, previewAction } from '../src/engine/preview'
import { botAction, runTo } from '../src/engine/bots'
import { assembly } from '../src/engine/economy'
import { technologies, dynamics } from '../src/data/strategy'
import {
  resources,
  totalRounds,
  type GameConfig,
  type GameState,
} from '../src/engine/model'
import { score } from '../src/engine/missions'
const create = (mode: GameConfig['mode'] = 'strategy', seed = 1989) =>
  createGame(
    {
      mode,
      name: 'Donaurat',
      color: 1,
      avatar: 2,
      autoStart: true,
      difficulty: 'Normal',
      bots: ['Clara', 'Emil'],
    },
    seed
  )
const turn = (s: GameState) => runTo(s, (t) => t.phase === 'turn')
const load = (s: GameState) => deserializeGame(serializeGame(s))
describe('Zweite Ausgabe', () => {
  it('führt ein von der Originalversion erzeugtes Schnellspiel mit drei Aktionen fort', () => {
    const s = deserializeGame(
      readFileSync('tests/fixtures/schnellspiel-1.json', 'utf8')
    )
    expect(s.version).toBe(1)
    expect(s.round).toBe(3)
    expect(applyAction(s, { type: 'next' }).ap).toBe(3)
    expect(runTo(s, (t) => t.phase === 'end').round).toBe(6)
  })
  it.each(['classic', 'strategy'] as const)(
    'startet %s mit zwei Aktionen, getrennten Städten und legalem Bau',
    (mode) => {
      const s = turn(create(mode))
      expect(s.version).toBe(2)
      expect(s.ap).toBe(2)
      expect(
        new Set(s.players.flatMap((p) => p.buildings.map((b) => b.city))).size
      ).toBe(6)
      expect(getLegalActions(s).some((a) => a.type === 'build')).toBe(true)
      expect(totalRounds(s)).toBe(mode === 'classic' ? 6 : 12)
    }
  )
  it('erhält Ereignis, Einnahmen, aktive Spieler, Angebote und Abstimmungen im Speicherformat', () => {
    const event = create(),
      income = applyAction(event, { type: 'next' }),
      own = turn(event),
      bot = applyAction(own, { type: 'end' })
    const offer = getLegalActions(bot).find(
      (a) => a.type === 'offer' && a.to === 0
    )!
    const pending = applyAction(bot, offer),
      vote = runTo(event, (t) => t.phase === 'decision')
    for (const s of [event, income, own, bot, pending, vote]) {
      expect(load(s)).toEqual(s)
      const a = botAction(s)
      expect(applyAction(load(s), a)).toEqual(applyAction(s, a))
    }
    expect(pending.offer).toBeTruthy()
    expect(validateAction(own, { type: 'next' })).toBeTruthy()
  })
  it('gleicht Kosten, Punkte, Inventar und regelmäßigen Ertrag mit der echten Ausführung ab', () => {
    const s = turn(create()),
      me = s.players[0]
    for (const a of getLegalActions(s).filter(
      (a) => !['end', 'offer'].includes(a.type)
    )) {
      const preview = previewAction(s, a),
        after = applyAction(s, a)
      expect(preview.reason).toBeNull()
      expect(preview.after).toEqual(after.players[0].stock)
      expect(preview.earned).toBe(score(after, after.players[0]) - score(s, me))
      for (const r of resources)
        expect(preview.income[r]).toBe(
          regularIncome(after, 0)[r] - regularIncome(s, 0)[r]
        )
    }
  })
  it('weist volle Lager und gespeicherte Netto-Auszahlung aus', () => {
    const s = applyAction(create(), { type: 'next' })
    s.players[0].stock.kapital = 19
    const t = applyAction(s, { type: 'next' })
    expect(t.edition!.before[0].kapital).toBe(19)
    expect(t.edition!.received[0].kapital).toBe(1)
    expect(t.edition!.sources[0].some((row) => row.city)).toBe(true)
    expect(t.players[0].stock.kapital).toBe(20)
  })
  it('bucht bei einer Abstimmung nur bei Mehrheit und nur bei Zustimmenden ab', () => {
    const s = runTo(create(), (t) => t.phase === 'decision' && !!assembly(t))
    expect(s.phase).toBe('decision')
    for (const ballot of [
      [true, false, true],
      [true, false, false],
    ]) {
      let t = s
      const passed = ballot.filter(Boolean).length > 1
      for (const yes of ballot)
        t = applyAction(t, { type: 'vote', pay: yes ? 'kapital' : null })
      for (const p of s.players)
        expect(t.players[p.id].stock.kapital).toBe(
          p.stock.kapital - (passed && ballot[p.id] ? 1 : 0)
        )
      expect(t.edition!.programRound).toBe(passed ? s.round + 1 : 0)
    }
  })
  it('zieht fiktive Ereignisse reproduzierbar und jeweils nur einmal', () => {
    const finish = (s: GameState) => runTo(s, (t) => t.phase === 'end')
    const a = finish(create())
    expect(a.edition!.drawn.length).toBeGreaterThan(0)
    expect(new Set(a.edition!.drawn).size).toBe(a.edition!.drawn.length)
    expect(a).toEqual(finish(create()))
    expect(finish(create('classic')).edition!.drawn).toEqual([])
  })
  it('zeigt nur wirksame Rabatte und lässt einen Zuschlag nach einem Rabatt zu', () => {
    const s = turn(create()),
      route = getLegalActions(s).find((a) => a.type === 'route')!
    const i = technologies.findIndex(
      (t) => t.kind === 'route' && t.resource === 'kapital'
    )
    s.edition!.tech[0] = [i]
    s.edition!.dynamic = dynamics.findIndex(
      (d) => d.kind === 'route' && d.resource === 'kapital' && d.amount > 0
    )
    const { cost, modifiers } = actionPrice(s, route)
    expect(modifiers.some((m) => m.n > 0)).toBe(true)
    expect(modifiers.some((m) => m.n < 0)).toBe(true)
    expect(cost.kapital).toBe(
      1 +
        modifiers.filter((m) => m.r === 'kapital').reduce((n, m) => n + m.n, 0)
    )
  })
})
