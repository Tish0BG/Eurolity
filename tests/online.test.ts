/**
 * Online-Regeln: Raum-Code, Plätze im Warteraum, Berechtigung der Absender, verdeckte Antworten,
 * und ein Durchlauf Gastgeber ↔ Gast über die lokale Datenschicht (localStorage + BroadcastChannel,
 * in Node nachgebildet). Die Supabase-Datenschicht prüft tests/supabase.test.ts.
 */
import { afterAll, describe, expect, it } from 'vitest'
import { colorIds, type GameAction } from '../src/core/model'
import { actorOf, applyAction, createGame, validateAction } from '../src/core/rules'
import { actionAllowed, canStart, CODE_CHARS, composeState, configFrom, HIDDEN, lobbySeats, maskState, newCode, normalizeCode, type Member, type Meta } from '../src/net/room'

const member = (name: string, joined: number, extra: Partial<Member> = {}): Member => ({ name, color: 'blau', avatar: 1, emblem: 0, ready: false, online: true, beat: 0, joined, ...extra })
const meta = (seats: number, host = 'h'): Meta => ({ host, status: 'lobby', seats, difficulty: 'normal', created: 0 })

describe('Raum-Code', () => {
  it('nutzt nur eindeutige Zeichen und normalisiert Eingaben', () => {
    for (let i = 0; i < 200; i++) {
      const c = newCode()
      expect(c).toHaveLength(6)
      for (const ch of c) expect(CODE_CHARS).toContain(ch)
    }
    expect(CODE_CHARS).not.toMatch(/[0O1I]/)
    expect(normalizeCode(' ab-c 23x9z7 ')).toBe('ABC23X')
    expect(normalizeCode('o0i1')).toBe('')
  })
})

describe('Warteraum', () => {
  it('Gastgeber zuerst, Gäste nach Beitritt, Rest Computer, Farben eindeutig', () => {
    const seats = lobbySeats(meta(5), { g2: member('Zoe', 20), h: member('Hana', 5), g1: member('Ben', 10, { ready: true }) })
    expect(seats.map((x) => x.kind)).toEqual(['host', 'guest', 'guest', 'bot', 'bot'])
    expect(seats.map((x) => x.name).slice(0, 3)).toEqual(['Hana', 'Ben', 'Zoe'])
    expect(new Set(seats.map((x) => x.color)).size).toBe(5)
    seats.forEach((x) => expect(colorIds).toContain(x.color))
    expect(canStart(seats)).toBe(false)
  })
  it('Start erst, wenn alle Gäste bereit und verbunden sind', () => {
    const m = { h: member('Hana', 1), g: member('Ben', 2, { ready: true }) }
    expect(canStart(lobbySeats(meta(4), m))).toBe(true)
    expect(canStart(lobbySeats(meta(4), { ...m, g: { ...m.g, online: false } }))).toBe(false)
  })
  it('Konfiguration: Menschen ohne Bot, Platzzuordnung je Kennung', () => {
    const seats = lobbySeats(meta(4), { h: member('Hana', 1), g: member('Ben', 2, { ready: true }) })
    const { config, seatOf } = configFrom(meta(4), seats)
    expect(config.online).toBe(true)
    expect(config.players.map((p) => p.bot)).toEqual([false, false, true, true])
    expect(seatOf).toEqual({ h: 0, g: 1 })
    expect(() => createGame(config, 7)).not.toThrow()
  })
})

describe('Berechtigung und verdeckte Antworten', () => {
  const seats = lobbySeats(meta(4), { h: member('Hana', 1), g: member('Ben', 2, { ready: true }) })
  const { config } = configFrom(meta(4), seats)

  it('nur der Platz am Zug darf handeln; Systemaktionen nie', () => {
    const s = createGame(config, 11)
    const seat = actorOf(s)!
    const a: GameAction = { type: 'pick', city: 'Paris' }
    expect(actionAllowed(s, a, seat)).toBe(true)
    expect(actionAllowed(s, a, (seat + 1) % 4)).toBe(false)
    expect(actionAllowed(s, { type: 'ack' }, seat)).toBe(false)
    expect(actionAllowed(s, { type: 'tick' }, seat)).toBe(false)
    expect(actionAllowed(s, { type: 'showQuestion' }, seat)).toBe(false)
  })

  it('richtige Antwort und fremde Antworten bleiben bis zur Auflösung verdeckt', () => {
    let s = createGame(config, 3)
    // Startstädte wählen lassen, bis eine Frage offen ist
    for (let i = 0; i < 400 && !(s.phase === 'question' && s.question?.shown); i++) {
      if (s.phase === 'question' && !s.question!.shown) {
        s = applyAction(s, { type: 'showQuestion', ms: 0 } as GameAction)
        continue
      }
      const actor = actorOf(s)
      const legal = ['Paris', 'Berlin', 'Rom', 'Madrid', 'Warschau', 'Stockholm'].map((city) => ({ type: 'pick', city }) as GameAction).find((a) => !validateAction(s, { ...a, ms: 0 } as GameAction))
      if (s.phase === 'setup' && actor !== null && legal) s = applyAction(s, { ...legal, ms: 0 } as GameAction)
      else if (s.phase === 'epoch') s = applyAction(s, { type: 'ack', ms: 0 } as GameAction)
      else break
    }
    expect(s.phase).toBe('question')
    expect(actionAllowed(s, { type: 'answer', player: 1, option: 2 }, 1)).toBe(true)
    expect(actionAllowed(s, { type: 'answer', player: 0, option: 2 }, 1)).toBe(false)
    s = applyAction(s, { type: 'answer', player: 0, option: 1, ms: 0 } as GameAction)
    const pub = maskState(s)
    expect(pub.question!.correct).toBe(-1)
    expect(pub.seed).toBe(0)
    expect(pub.question!.answers[0]).toBe(HIDDEN)
    expect(pub.question!.answers[1]).toBeNull()
    // Bots haben schon geantwortet, aber verdeckt
    expect(pub.question!.answers[2]).toBe(HIDDEN)
    expect(JSON.stringify(pub)).not.toContain('"correct":' + s.question!.correct + ',')
    // Gast 0 sieht seine eigene Antwort, Gast 1 nicht die von Gast 0
    const me = composeState(pub, s.log, 0, { id: s.question!.id, option: 1 })!
    expect(me.question!.answers[0]).toBe(1)
    const other = composeState(pub, s.log, 1)!
    expect(other.question!.answers[0]).toBe(HIDDEN)
    // unvollständiges Protokoll: noch kein Zustand
    expect(composeState(pub, s.log.slice(0, -1), 1)).toBeNull()
  })
})

// ------------------------------------------------------------------ Durchlauf über die lokale Datenschicht
describe('Gastgeber und Gast (lokale Datenschicht)', async () => {
  const store = new Map<string, string>()
  const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) }
  const g = globalThis as unknown as Record<string, unknown>
  g.localStorage = ls
  g.addEventListener ??= () => undefined
  g.removeEventListener ??= () => undefined
  const tab = (uid: string) => {
    const m = new Map([['eurolity-netz-uid', uid]])
    g.sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  }
  const { createLocalBackend } = await import('../src/net/localBackend')
  const { GuestRoom, HostRoom } = await import('../src/net/online')
  tab('host')
  const hb = createLocalBackend()
  const host = await HostRoom.create(hb, { name: 'Hana', color: 'blau', avatar: 1 }, 4, 'normal')
  tab('gast')
  const gb = createLocalBackend()
  const until = async (f: () => boolean, ms = 3000) => {
    const t = Date.now()
    while (!f()) {
      if (Date.now() - t > ms) throw new Error('Zeitüberschreitung')
      await new Promise((r) => setTimeout(r, 10))
    }
  }
  afterAll(() => {
    host.dispose()
    hb.close()
    gb.close()
  })

  it('Beitritt, Fehlermeldungen, Bereitschaft und Start', async () => {
    await expect(GuestRoom.join(gb, 'ZZZZZZ', { name: 'X', color: 'rot', avatar: 0 })).rejects.toThrow(/nicht gefunden/)
    const guest = await GuestRoom.join(gb, host.code.toLowerCase(), { name: 'Ben', color: 'blau', avatar: 2 })
    let seats: { name: string; color: string; ready: boolean }[] = []
    const off = host.watchLobby((v) => (seats = v.seats))
    await until(() => seats.length === 4 && seats[1]?.name === 'Ben')
    expect(seats[1].color).not.toBe(seats[0].color)
    await expect(host.start()).rejects.toThrow(/bereit/)
    await guest.setReady(true)
    await until(() => seats[1].ready)
    off()
    const started = await host.start()
    expect(started.seat).toBe(0)
    expect(started.seatOf).toEqual({ host: 0, gast: 1 })

    // Gast sieht den Zustand des Gastgebers
    let remote: ReturnType<typeof createGame> | null = null
    const stop = guest.watchGame(1, (s) => (remote = s), () => undefined)
    await until(() => !!remote)
    expect(remote!.players.map((p) => p.name)).toEqual(started.session.state.players.map((p) => p.name))
    expect(remote!.seed).toBe(0)

    // Aktion des Gastes: nur gültig, wenn er am Zug ist; der Gastgeber prüft und veröffentlicht
    let session = started.session
    const offIntents = host.listenIntents(started.seatOf, (seat, a) => {
      if (!actionAllowed(session.state, a, seat) || validateAction(session.state, { ...a, ms: 0 } as GameAction)) return
      const full = { ...a, ms: 0 } as GameAction
      session = { state: applyAction(session.state, full), actions: [...session.actions, full] }
      host.publish(session, true)
    })
    // Bis der Gast am Zug ist, wählt der Gastgeber für alle anderen
    for (let i = 0; i < 6 && actorOf(session.state) !== 1; i++) {
      const city = ['Madrid', 'Stockholm', 'Rom', 'Warschau'].find((c) => !validateAction(session.state, { type: 'pick', city: c, ms: 0 } as GameAction))!
      const full = { type: 'pick', city, ms: 0 } as GameAction
      session = { state: applyAction(session.state, full), actions: [...session.actions, full] }
      host.publish(session, true)
    }
    expect(actorOf(session.state)).toBe(1)
    const before = session.actions.length
    // Startstädte dürfen nicht direkt verbunden sein: eine für den Gast gültige Stadt wählen
    const mine = ['Paris', 'Dublin', 'Athen', 'Helsinki', 'Lissabon', 'Bukarest'].find((c) => !validateAction(session.state, { type: 'pick', city: c, ms: 0 } as GameAction))!
    await guest.send({ type: 'pick', city: mine })
    await until(() => session.actions.length === before + 1)
    await until(() => remote!.players[1].start === mine)
    // Fremde Aktion (nicht am Zug) wird ignoriert
    await guest.send({ type: 'pick', city: 'Berlin' })
    await new Promise((r) => setTimeout(r, 80))
    expect(session.actions.length).toBe(before + 1)

    // Fortsetzen nach Neuladen: gleicher Zustand aus gespeicherten Aktionen
    await new Promise((r) => setTimeout(r, 50))
    tab('host')
    const again = await HostRoom.resume(hb, host.code)
    const loaded = await again.loadGame()
    expect(JSON.stringify(loaded!.session.state)).toBe(JSON.stringify(session.state))
    again.dispose()
    offIntents()
    stop()
    guest.dispose()
  })
})
