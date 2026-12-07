/**
 * Supabase-Datenschicht gegen eine echte Postgres-Datenbank (PGlite, Postgres als WebAssembly im Testprozess).
 *
 * Geprüft wird `supabase/eurolity.sql` unverändert: Berechtigungen beim Schreiben und Lesen, verdeckte Werte in
 * den Meldungen, und ein Durchlauf Gastgeber ↔ Gast mit `createTreeBackend` (dieselbe Logik wie im Browser).
 *
 * Nachgebildet (nicht getestet) sind die Teile, die nur ein Supabase-Server hat:
 * - `auth.uid()` liest die Kennung wie bei Supabase aus `request.jwt.claims`;
 * - `realtime.send()` schreibt die Meldung in eine Tabelle, der Test verteilt sie an die Abonnenten des Kanals.
 * supabase-js, die anonyme Anmeldung und der Realtime-Server selbst werden hier nicht angesprochen.
 */
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { GameAction } from '../src/core/model'
import { actorOf, applyAction, validateAction } from '../src/core/rules'
import { createTreeBackend, decodeRow, flatten, put, WriteError, type Rows, type TreeClient } from '../src/net/treeBackend'

const db = new PGlite()
const ROOM = 'ABC234'

type Sub = { topic: string; onRow: (p: string, v: unknown) => void }
const subs = new Set<Sub>()
const sent: { topic: string; payload: Record<string, unknown> }[] = []
let lastId = 0
let delivering: Promise<void> = Promise.resolve()

async function as<T>(uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    if (uid) await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })])
    await tx.exec(uid ? 'set local role authenticated' : 'set local role anon')
    return (await tx.query<T>(sql, params)).rows
  })
}

function client(uid: string): TreeClient {
  const mine = new Set<Sub>()
  return {
    uid,
    async write(room, clear, rows) {
      try {
        await as(uid, 'select public.eurolity_write($1, $2::text[], $3::jsonb)', [room, clear, JSON.stringify(rows)])
      } catch (e) {
        throw new WriteError((e as Error).message, false)
      }
    },
    async read(room, prefix) {
      const r = await as<{ r: Rows }>(uid, 'select public.eurolity_read($1, $2) as r', [room, prefix])
      return r[0].r
    },
    subscribe(room, onRow, status) {
      const s = { topic: `eurolity:${room}`, onRow }
      subs.add(s)
      mine.add(s)
      setTimeout(() => status(true), 0)
      return () => {
        subs.delete(s)
        mine.delete(s)
      }
    },
    close() {
      for (const s of mine) subs.delete(s)
    },
  }
}

beforeAll(async () => {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(coalesce(current_setting('request.jwt.claim.sub', true), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    create schema realtime;
    create table realtime.outbox (id serial primary key, topic text, event text, payload jsonb, private boolean);
    create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void language plpgsql as $$
    begin
      insert into realtime.outbox (topic, event, payload, private) values (topic, event, payload, private);
      perform pg_notify('rt', 'x');
    end $$;
    -- wie bei Supabase: neue Tabellen sind für anon/authenticated grundsätzlich freigegeben, RLS entscheidet
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  await db.exec(readFileSync('supabase/eurolity.sql', 'utf8'))
  await db.listen('rt', () => {
    delivering = delivering.then(async () => {
      const rows = (await db.query<{ id: number; topic: string; payload: Record<string, unknown> }>('select id, topic, payload from realtime.outbox where id > $1 order by id', [lastId])).rows
      for (const r of rows) {
        lastId = r.id
        sent.push(r)
        const row = decodeRow(r.payload)
        if (!row) continue
        for (const s of [...subs]) if (s.topic === r.topic) s.onRow(row.path, row.value)
      }
    })
  })
})
afterAll(async () => {
  await db.close()
})

const until = async (f: () => boolean, ms = 5000) => {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > ms) throw new Error('Zeitüberschreitung')
    await new Promise((r) => setTimeout(r, 10))
  }
}

describe('Baum in Blättern', () => {
  it('zerlegt Objekte, behält Listen und Texte als Blätter, löscht leere Eltern', () => {
    expect(flatten('meta', { host: 'h', wait: null, acks: [1, 2], seatOf: { a: 0, b: 1 }, x: {} })).toEqual({ 'meta/host': 'h', 'meta/acks': [1, 2], 'meta/seatOf/a': 0, 'meta/seatOf/b': 1 })
    const t: Record<string, unknown> = {}
    put(t, 'a/b/c', 1)
    put(t, 'a/d', 2)
    put(t, 'a/b/c', null)
    expect(t).toEqual({ a: { d: 2 } })
    put(t, 'a/d', null)
    expect(t).toEqual({})
  })
  it('liest Meldungen: Wert, gelöscht, nur Pfad', () => {
    expect(decodeRow({ path: 'pub/state', value: '"{}"' })).toEqual({ path: 'pub/state', value: '{}' })
    expect(decodeRow({ path: 'meta/wait/seat', value: null })).toEqual({ path: 'meta/wait/seat', value: null })
    expect(decodeRow({ path: 'intents/u/k' })).toEqual({ path: 'intents/u/k', value: undefined })
    expect(decodeRow({})).toBeNull()
  })
})

describe('Berechtigungen in der Datenbank (supabase/eurolity.sql)', () => {
  const host = randomUUID()
  const guest = randomUUID()
  const other = randomUUID()
  const write = (uid: string | null, clear: string[], rows: Rows, room = ROOM) => as(uid, 'select public.eurolity_write($1, $2::text[], $3::jsonb)', [room, clear, JSON.stringify(rows)])
  const read = async (uid: string, prefix = '') => (await as<{ r: Rows }>(uid, 'select public.eurolity_read($1, $2) as r', [ROOM, prefix]))[0].r

  it('Raum anlegen nur als eigener Gastgeber', async () => {
    await expect(write(guest, [], { 'meta/host': host })).rejects.toThrow(/Berechtigung/)
    await write(host, [], { 'meta/host': host, 'meta/status': 'lobby', [`members/${host}/name`]: 'Hana' })
    expect(await read(guest)).toMatchObject({ 'meta/host': host, 'meta/status': 'lobby' })
  })
  it('Gäste schreiben nur ihren eigenen Eintrag und ihre eigenen Aktionen', async () => {
    await write(guest, [], { [`members/${guest}/name`]: 'Ben', [`members/${guest}/ready`]: true })
    await expect(write(guest, [], { 'meta/host': guest })).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [], { 'meta/status': 'playing' })).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [], { 'pub/state': '{}' })).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [], { 'priv/start': '{}' })).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [], { lobby: '[]' })).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [`members/${host}`], {})).rejects.toThrow(/Berechtigung/)
    await expect(write(guest, [], { [`intents/${other}/k1`]: '{}' })).rejects.toThrow(/Berechtigung/)
    await write(guest, [], { [`intents/${guest}/k1`]: '{"type":"pick","city":"Paris"}' })
    // nichts teilweise geschrieben, wenn ein Pfad abgelehnt wird
    await expect(write(guest, [], { [`members/${guest}/ready`]: false, 'pub/state': 'x' })).rejects.toThrow()
    expect((await read(host))[`members/${guest}/ready`]).toBe(true)
  })
  it('Gastgeber schreibt alles im Raum, auch Einträge der Gäste (Entfernen)', async () => {
    await write(host, [], { 'pub/state': '{"phase":"setup"}', 'priv/start': '{"seed":42}', 'priv/actions/000000': '{}', lobby: '[]' })
    await write(host, [`members/${other}`], { [`kicked/${other}`]: true })
  })
  it('Geheimes bleibt geheim: Spielstand nur für den Gastgeber, Aktionen nur für Absender und Gastgeber', async () => {
    const g = await read(guest)
    expect(Object.keys(g).some((p) => p.startsWith('priv/'))).toBe(false)
    expect(g[`intents/${guest}/k1`]).toBeDefined()
    const o = await read(other)
    expect(o[`intents/${guest}/k1`]).toBeUndefined()
    expect(o['pub/state']).toBe('{"phase":"setup"}')
    const h = await read(host)
    expect(h['priv/start']).toBe('{"seed":42}')
    expect(h[`intents/${guest}/k1`]).toBe('{"type":"pick","city":"Paris"}')
    // Meldungen: geheime Werte nur als Pfad
    await until(() => sent.some((s) => s.payload.path === 'priv/start'))
    for (const s of sent) {
      const p = String(s.payload.path)
      if (p.startsWith('priv/') || p.startsWith('intents/')) expect('value' in s.payload).toBe(false)
      expect(s.topic).toBe(`eurolity:${ROOM}`)
    }
    expect(sent.find((s) => s.payload.path === 'pub/state')!.payload.value).toBe(JSON.stringify('{"phase":"setup"}'))
  })
  it('Tabelle selbst ist gesperrt; ohne Anmeldung und mit falschen Codes oder Pfaden geht nichts', async () => {
    await expect(as(guest, 'select * from public.eurolity_nodes')).rejects.toThrow(/permission denied/)
    await expect(as(guest, `insert into public.eurolity_nodes (room, path, value) values ('${ROOM}', 'meta/host', '"x"')`)).rejects.toThrow(/permission denied/)
    await expect(write(null, [], { 'meta/x': 1 })).rejects.toThrow(/permission denied|Nicht angemeldet/)
    await expect(write(host, [], { 'meta/x': 1 }, 'abc234')).rejects.toThrow(/Raum-Code/)
    await expect(write(host, [], { 'meta/../x': 1 })).rejects.toThrow(/Pfad/)
    await expect(write(host, [''], {})).rejects.toThrow(/Pfad/)
    await expect(as(guest, 'select public.eurolity_cleanup()')).rejects.toThrow(/permission denied/)
  })
  it('Löschen eines Teilbaums lässt neu gesetzte Pfade stehen', async () => {
    await write(host, [], { 'meta/wait/seat': 1, 'meta/wait/left': 30 })
    await write(host, ['meta/wait'], { 'meta/wait/seat': 2 })
    const h = await read(host, 'meta/wait')
    expect(h).toEqual({ 'meta/wait/seat': 2 })
  })
})

// ------------------------------------------------------------------ Durchlauf mit der Spiellogik
describe('Gastgeber und Gast über Supabase-Datenschicht (PGlite)', () => {
  const store = new Map<string, string>()
  const g = globalThis as unknown as Record<string, unknown>
  g.sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) }

  it('Raum, Beitritt, Bereitschaft, Start, verdeckte Aktion des Gastes, Entfernen, Fortsetzen', async () => {
    const { GuestRoom, HostRoom, peekRoom } = await import('../src/net/online')
    const hostUid = randomUUID()
    const guestUid = randomUUID()
    const hb = createTreeBackend(client(hostUid))
    const gb = createTreeBackend(client(guestUid))
    const host = await HostRoom.create(hb, { name: 'Hana', color: 'blau', avatar: 1 }, 4, 'normal')
    await expect(GuestRoom.join(gb, 'ZZZZZZ', { name: 'X', color: 'rot', avatar: 0 })).rejects.toThrow(/nicht gefunden/)

    let seats: { name: string; color: string; ready: boolean; online: boolean }[] = []
    const off = host.watchLobby((v) => (seats = v.seats))
    await until(() => seats.length === 4)
    const peek = await peekRoom(gb, host.code)
    expect(peek?.host).toBe('Hana')
    const guest = await GuestRoom.join(gb, host.code.toLowerCase(), { name: 'Ben', color: 'blau', avatar: 2 })
    await until(() => seats[1]?.name === 'Ben')
    expect(seats[1].color).not.toBe(seats[0].color)
    let guestSeats: { name: string }[] = []
    const offG = guest.watchLobby((v) => (guestSeats = v.seats))
    await until(() => guestSeats.length === 4 && guestSeats[1]?.name === 'Ben')
    await expect(host.start()).rejects.toThrow(/bereit/)
    await guest.setReady(true)
    await until(() => seats[1].ready)
    off()
    offG()
    const started = await host.start()
    expect(started.seatOf).toEqual({ [hostUid]: 0, [guestUid]: 1 })

    let remote: ReturnType<typeof createGameType> | null = null
    const stop = guest.watchGame(1, (s) => (remote = s), () => undefined)
    await until(() => !!remote)
    expect(remote!.seed).toBe(0)
    expect(remote!.players.map((p) => p.name)).toEqual(started.session.state.players.map((p) => p.name))

    let session = started.session
    const offIntents = host.listenIntents(started.seatOf, (seat, a) => {
      if (seat !== actorOf(session.state) || validateAction(session.state, { ...a, ms: 0 } as GameAction)) return
      const full = { ...a, ms: 0 } as GameAction
      session = { state: applyAction(session.state, full), actions: [...session.actions, full] }
      host.publish(session, true)
    })
    for (let i = 0; i < 6 && actorOf(session.state) !== 1; i++) {
      const city = ['Madrid', 'Stockholm', 'Rom', 'Warschau'].find((c) => !validateAction(session.state, { type: 'pick', city: c, ms: 0 } as GameAction))!
      const full = { type: 'pick', city, ms: 0 } as GameAction
      session = { state: applyAction(session.state, full), actions: [...session.actions, full] }
      host.publish(session, true)
    }
    expect(actorOf(session.state)).toBe(1)
    const before = session.actions.length
    const mine = ['Paris', 'Dublin', 'Athen', 'Helsinki', 'Lissabon', 'Bukarest'].find((c) => !validateAction(session.state, { type: 'pick', city: c, ms: 0 } as GameAction))!
    await guest.send({ type: 'pick', city: mine })
    await until(() => session.actions.length === before + 1)
    await until(() => remote!.players[1].start === mine)
    // Die Aktion ging nur als Pfad über den Kanal, der Gastgeber hat sie nachgelesen; danach gelöscht
    const intentMsgs = sent.filter((s) => String(s.payload.path).startsWith(`intents/${guestUid}/`))
    expect(intentMsgs.length).toBeGreaterThan(0)
    expect(intentMsgs.every((s) => !('value' in s.payload) || s.payload.value === null)).toBe(true)
    await until(() => sent.some((s) => String(s.payload.path).startsWith(`intents/${guestUid}/`) && s.payload.value === null))

    // Fortsetzen nach Neuladen: gleicher Zustand aus dem gespeicherten Spielstand
    await new Promise((r) => setTimeout(r, 100))
    const again = await HostRoom.resume(hb, host.code)
    const loaded = await again.loadGame()
    expect(JSON.stringify(loaded!.session.state)).toBe(JSON.stringify(session.state))
    // Der Gast kann den Spielstand des Gastgebers nicht laden
    await expect(HostRoom.resume(gb, host.code)).rejects.toThrow(/nicht der Gastgeber/)
    expect(await gb.get(`rooms/${host.code}/priv/start`)).toBeNull()

    // Entfernen: Gast sieht es
    let kicked = false
    const offK = guest.watchLobby((v) => (kicked = v.kicked))
    await host.kick(guestUid)
    await until(() => kicked)
    offK()

    again.dispose()
    offIntents()
    stop()
    guest.dispose()
    host.dispose()
    hb.close()
    gb.close()
  }, 30000)
})

// nur für den Typ
import type { createGame as createGameType } from '../src/core/rules'
