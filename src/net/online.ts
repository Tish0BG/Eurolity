/**
 * Online-Raum: Warteraum, Anwesenheit, Veröffentlichen des Zustands und Weitergabe der Aktionen.
 *
 * Datenbaum je Raum (`rooms/CODE`):
 *   meta      – Gastgeber, Status, Plätze, Schwierigkeit, Platzzuordnung, Warten/Vertretung, Herzschlag
 *   members   – je Teilnehmer: Name, Farbe, Porträt, Wappen, bereit, online, Herzschlag
 *   lobby     – vom Gastgeber berechnete Plätze (JSON)
 *   kicked    – entfernte Teilnehmer
 *   intents   – je Teilnehmer: gesendete Aktionen (JSON), der Gastgeber verarbeitet und löscht sie
 *   pub       – öffentlicher Zustand (JSON ohne Geheimnisse) und das Protokoll Eintrag für Eintrag
 *   priv      – nur für den Gastgeber: Konfiguration und Seed (`start`) und alle Aktionen (`actions`), zum Fortsetzen.
 *               Sie werden in derselben Schreiboperation wie der öffentliche Zustand gespeichert und passen deshalb immer zusammen.
 * Zustände und Aktionen werden als JSON-Text gespeichert: Echtzeit-Datenbanken verlieren sonst `null` in Listen.
 */
import { applyAction, createGame } from '../core/rules'
import type { Difficulty, GameAction, GameState } from '../core/model'
import type { Session } from '../ui/saves'
import type { Identity } from '../ui/screens'
import type { Backend } from './backend'
import { BEAT_EVERY, BEAT_TIMEOUT, canStart, composeState, configFrom, lobbySeats, maskState, newCode, normalizeCode, WAIT_SECONDS, type LobbySeat, type Member, type Meta } from './room'

const pad = (i: number) => String(i).padStart(6, '0')
const room = (code: string) => `rooms/${code}`

/** Gemeinsame Anwesenheit: online-Markierung mit Abmeldung beim Trennen und regelmäßiger Herzschlag */
function presence(b: Backend, code: string) {
  const base = `${room(code)}/members/${b.uid}`
  b.onDisconnect(`${base}/online`, false)
  let beat = 0
  void b.update(base, { online: true })
  const t = setInterval(() => void b.update(base, { beat: ++beat, online: true }), BEAT_EVERY)
  return () => clearInterval(t)
}

export interface Presence {
  waiting: { seat: number; left: number } | null
  takeover: number[]
  offline: number[]
}

export interface LobbyView {
  meta: Meta
  seats: LobbySeat[]
  members: Record<string, Member>
}

// ------------------------------------------------------------------ Gastgeber
export class HostRoom {
  private stops: (() => void)[] = []
  private meta: Meta | null = null
  private members: Record<string, Member> = {}
  private lobbySig = ''
  private constructor(
    readonly b: Backend,
    readonly code: string
  ) {}

  static async create(b: Backend, me: Identity, seats: number, difficulty: Difficulty): Promise<HostRoom> {
    let code = ''
    for (let i = 0; i < 8; i++) {
      code = newCode()
      if (!(await b.get(`${room(code)}/meta`))) break
      code = ''
    }
    if (!code) throw new Error('Es konnte kein freier Raum-Code gefunden werden. Bitte erneut versuchen.')
    const meta: Meta = { host: b.uid, status: 'lobby', seats, difficulty, created: Date.now() }
    const member: Member = { name: me.name.trim() || 'Gastgeber', color: me.color, avatar: me.avatar, emblem: me.emblem ?? 0, ready: true, online: true, beat: 0, joined: Date.now() }
    await b.update(room(code), { meta, [`members/${b.uid}`]: member })
    const r = new HostRoom(b, code)
    r.stops.push(presence(b, code))
    sessionStorage.setItem('eurolity-online', JSON.stringify({ code, role: 'host' }))
    return r
  }
  /** Vorhandenen Raum als Gastgeber wieder übernehmen (nach Neuladen) */
  static async resume(b: Backend, code: string): Promise<HostRoom> {
    const meta = (await b.get(`${room(code)}/meta`)) as Meta | null
    if (!meta) throw new Error('Raum nicht gefunden.')
    if (meta.host !== b.uid) throw new Error('Du bist nicht der Gastgeber dieses Raums.')
    const r = new HostRoom(b, code)
    r.stops.push(presence(b, code))
    return r
  }

  watchLobby(cb: (v: LobbyView) => void): () => void {
    const emit = () => {
      if (!this.meta) return
      const seats = lobbySeats(this.meta, this.members)
      const sig = JSON.stringify(seats)
      if (sig !== this.lobbySig && this.meta.status === 'lobby') {
        this.lobbySig = sig
        void this.b.set(`${room(this.code)}/lobby`, sig)
      }
      cb({ meta: this.meta, seats, members: this.members })
    }
    const offs = [
      this.b.watch(`${room(this.code)}/meta`, (v) => {
        this.meta = v as Meta
        emit()
      }),
      this.b.watch(`${room(this.code)}/members`, (v) => {
        this.members = (v as Record<string, Member>) ?? {}
        emit()
      }),
    ]
    return () => offs.forEach((f) => f())
  }
  setSettings(x: { seats?: number; difficulty?: Difficulty }) {
    return this.b.update(`${room(this.code)}/meta`, x)
  }
  setIdentity(me: Identity) {
    return this.b.update(`${room(this.code)}/members/${this.b.uid}`, { name: me.name, color: me.color, avatar: me.avatar, emblem: me.emblem ?? 0 })
  }
  async kick(uid: string) {
    await this.b.update(room(this.code), { [`kicked/${uid}`]: true, [`members/${uid}`]: null })
  }

  /** Partie starten: Konfiguration aus dem Warteraum, neuer Seed, alles veröffentlichen. */
  async start(): Promise<{ session: Session; seat: number; seatOf: Record<string, number> }> {
    if (!this.meta) throw new Error('Der Raum ist noch nicht geladen.')
    const seats = lobbySeats(this.meta, this.members)
    if (!canStart(seats)) throw new Error('Noch nicht alle Mitspieler sind bereit.')
    const { config, seatOf } = configFrom(this.meta, seats)
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0
    const state = createGame(config, seed)
    const session: Session = { state, actions: [] }
    this.published = 0
    this.savedActions = 0
    await this.b.update(room(this.code), {
      'priv/start': JSON.stringify({ config, seed }),
      'pub/state': JSON.stringify(maskState(state)),
      ...Object.fromEntries(state.log.map((e, i) => [`pub/log/${pad(i)}`, JSON.stringify(e)])),
      'meta/status': 'playing',
      'meta/seatOf': seatOf,
    })
    this.published = state.log.length
    sessionStorage.setItem('eurolity-online', JSON.stringify({ code: this.code, role: 'host' }))
    return { session, seat: seatOf[this.b.uid], seatOf }
  }
  /** Gespeicherte Partie des Gastgebers laden (Fortsetzen nach Neuladen) */
  async loadGame(): Promise<{ session: Session; seat: number; seatOf: Record<string, number> } | null> {
    const start = (await this.b.get(`${room(this.code)}/priv/start`)) as string | null
    const meta = (await this.b.get(`${room(this.code)}/meta`)) as Meta | null
    if (!start || !meta?.seatOf) return null
    const { config, seed } = JSON.parse(start)
    const stored = ((await this.b.get(`${room(this.code)}/priv/actions`)) as Record<string, string> | null) ?? {}
    const actions = Object.keys(stored)
      .sort()
      .map((k) => JSON.parse(stored[k]) as GameAction)
    let state = createGame(config, seed)
    for (const a of actions) state = applyAction(state, a)
    this.published = state.log.length
    this.savedActions = actions.length
    return { session: { state, actions }, seat: meta.seatOf[this.b.uid], seatOf: meta.seatOf }
  }

  // ---------------------------------------------------------------- während der Partie
  private published = 0
  private savedActions = 0
  private pending: Session | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Zustand veröffentlichen (gebündelt, höchstens etwa alle 120 ms) */
  publish(session: Session, force = false) {
    this.pending = session
    if (this.timer && !force) return
    const run = () => {
      this.timer = null
      const sess = this.pending
      if (!sess) return
      this.pending = null
      const s = sess.state
      const patch: Record<string, unknown> = { 'pub/state': JSON.stringify(maskState(s)) }
      for (let i = this.published; i < s.log.length; i++) patch[`pub/log/${pad(i)}`] = JSON.stringify(s.log[i])
      this.published = s.log.length
      for (let i = this.savedActions; i < sess.actions.length; i++) patch[`priv/actions/${pad(i)}`] = JSON.stringify(sess.actions[i])
      this.savedActions = sess.actions.length
      if (s.phase === 'end') patch['meta/status'] = 'ended'
      void this.b.update(room(this.code), patch)
    }
    if (force) run()
    else this.timer = setTimeout(run, 120)
  }
  /** Aktionen der Gäste empfangen; jede wird genau einmal gemeldet und danach gelöscht. */
  listenIntents(seatOf: Record<string, number>, on: (seat: number, a: GameAction) => void): () => void {
    const offs: (() => void)[] = []
    for (const [uid, seat] of Object.entries(seatOf)) {
      if (uid === this.b.uid) continue
      offs.push(
        this.b.watchAdded(`${room(this.code)}/intents/${uid}`, (key, v) => {
          void this.b.remove(`${room(this.code)}/intents/${uid}/${key}`)
          try {
            on(seat, JSON.parse(v as string) as GameAction)
          } catch {
            /* unlesbare Nachricht ignorieren */
          }
        })
      )
    }
    return () => offs.forEach((f) => f())
  }
  /**
   * Anwesenheit der Menschen überwachen. Wer getrennt ist, lässt die Partie WAIT_SECONDS warten;
   * danach übernimmt der Computer, bis die Person zurück ist.
   */
  watchPresence(seatOf: Record<string, number>, cb: (x: Presence) => void): () => void {
    const lastBeat = new Map<string, { beat: number; at: number }>()
    const since = new Map<number, number>()
    let takeover: number[] = []
    let members: Record<string, Member> = {}
    let sig = ''
    const offMembers = this.b.watch(`${room(this.code)}/members`, (v) => (members = (v as Record<string, Member>) ?? {}))
    let hostBeat = 0
    const tick = () => {
      const now = Date.now()
      void this.b.update(`${room(this.code)}/meta`, { hostBeat: ++hostBeat })
      const offline: number[] = []
      for (const [uid, seat] of Object.entries(seatOf)) {
        if (uid === this.b.uid) continue
        const m = members[uid]
        const lb = lastBeat.get(uid)
        if (m && (!lb || lb.beat !== m.beat)) lastBeat.set(uid, { beat: m.beat, at: now })
        const gone = !m || m.online === false || now - (lastBeat.get(uid)?.at ?? now) > BEAT_TIMEOUT
        if (gone) {
          offline.push(seat)
          if (!since.has(seat)) since.set(seat, now)
        } else {
          since.delete(seat)
          takeover = takeover.filter((x) => x !== seat)
        }
      }
      let waiting: { seat: number; left: number } | null = null
      for (const seat of offline) {
        if (takeover.includes(seat)) continue
        const left = Math.ceil(WAIT_SECONDS - (now - since.get(seat)!) / 1000)
        if (left <= 0) takeover = [...takeover, seat]
        else if (!waiting || left < waiting.left) waiting = { seat, left }
      }
      const out = { waiting, takeover, offline }
      const nsig = JSON.stringify(out)
      if (nsig !== sig) {
        sig = nsig
        void this.b.update(`${room(this.code)}/meta`, { wait: waiting, takeover })
        cb(out)
      }
    }
    const t = setInterval(tick, 1000)
    tick()
    return () => {
      clearInterval(t)
      offMembers()
    }
  }
  setAcks(seats: number[]) {
    return this.b.set(`${room(this.code)}/meta/acks`, seats)
  }
  async closeRoom() {
    await this.b.update(`${room(this.code)}/meta`, { status: 'closed' })
    this.dispose()
    sessionStorage.removeItem('eurolity-online')
  }
  dispose() {
    for (const s of this.stops) s()
    this.stops = []
    if (this.timer) clearTimeout(this.timer)
  }
}

// ------------------------------------------------------------------ Gast
export class GuestRoom {
  private stops: (() => void)[] = []
  private constructor(
    readonly b: Backend,
    readonly code: string
  ) {}

  /** Einem Raum beitreten (oder nach Neuladen wieder beitreten) */
  static async join(b: Backend, rawCode: string, me: Identity): Promise<GuestRoom> {
    const code = normalizeCode(rawCode)
    if (code.length !== 6) throw new Error('Der Code hat 6 Zeichen.')
    const meta = (await b.get(`${room(code)}/meta`)) as Meta | null
    if (!meta || meta.status === 'closed') throw new Error('Raum nicht gefunden. Bitte den Code prüfen.')
    if (meta.host === b.uid) throw new Error('Das ist dein eigener Raum.')
    if (await b.get(`${room(code)}/kicked/${b.uid}`)) throw new Error('Du wurdest aus diesem Raum entfernt.')
    const members = ((await b.get(`${room(code)}/members`)) as Record<string, Member> | null) ?? {}
    const known = !!members[b.uid] || (meta.seatOf && meta.seatOf[b.uid] !== undefined)
    if (meta.status !== 'lobby' && !known) throw new Error('Die Partie in diesem Raum läuft bereits.')
    if (meta.status === 'ended' && !known) throw new Error('Die Partie in diesem Raum ist schon beendet.')
    if (!known && Object.keys(members).length >= meta.seats) throw new Error('Der Raum ist voll.')
    const prev = members[b.uid]
    const member: Member = { name: me.name.trim() || 'Gast', color: me.color, avatar: me.avatar, emblem: me.emblem ?? 0, ready: prev?.ready ?? false, online: true, beat: prev?.beat ?? 0, joined: prev?.joined ?? Date.now() }
    await b.set(`${room(code)}/members/${b.uid}`, member)
    const r = new GuestRoom(b, code)
    r.stops.push(presence(b, code))
    sessionStorage.setItem('eurolity-online', JSON.stringify({ code, role: 'guest' }))
    return r
  }

  watchLobby(cb: (v: { meta: Meta; seats: LobbySeat[]; kicked: boolean }) => void): () => void {
    let meta: Meta | null = null
    let seats: LobbySeat[] = []
    let kicked = false
    const emit = () => meta && cb({ meta, seats, kicked })
    const offs = [
      this.b.watch(`${room(this.code)}/meta`, (v) => {
        meta = v as Meta
        emit()
      }),
      this.b.watch(`${room(this.code)}/lobby`, (v) => {
        try {
          seats = v ? JSON.parse(v as string) : []
        } catch {
          seats = []
        }
        emit()
      }),
      this.b.watch(`${room(this.code)}/kicked/${this.b.uid}`, (v) => {
        kicked = !!v
        emit()
      }),
    ]
    return () => offs.forEach((f) => f())
  }
  setIdentity(me: Identity) {
    return this.b.update(`${room(this.code)}/members/${this.b.uid}`, { name: me.name, color: me.color, avatar: me.avatar, emblem: me.emblem ?? 0 })
  }
  setReady(ready: boolean) {
    return this.b.update(`${room(this.code)}/members/${this.b.uid}`, { ready })
  }
  async leave() {
    await this.b.remove(`${room(this.code)}/members/${this.b.uid}`)
    this.dispose()
    sessionStorage.removeItem('eurolity-online')
  }

  // ---------------------------------------------------------------- während der Partie
  private myAnswer: { id: string; option: number } | undefined
  private emit: () => void = () => undefined
  /** Zustand des Gastgebers verfolgen; meldet nur vollständige Stände (Protokoll eingetroffen). */
  watchGame(seat: number, cb: (s: GameState) => void, onHost: (x: { meta: Meta; hostLost: boolean; lostFor: number }) => void): () => void {
    const offs: (() => void)[] = []
    let pub: (Omit<GameState, 'log'> & { logLen: number }) | null = null
    const log: GameState['log'] = []
    const emit = () => {
      if (!pub) return
      const s = composeState(pub, log, seat, this.myAnswer)
      if (s) cb(s)
    }
    this.emit = emit
    offs.push(
      this.b.watch(`${room(this.code)}/pub/state`, (v) => {
        if (!v) return
        pub = JSON.parse(v as string)
        emit()
      }),
      this.b.watchAdded(`${room(this.code)}/pub/log`, (k, v) => {
        log[Number(k)] = JSON.parse(v as string)
        emit()
      })
    )
    // Gastgeber noch da? Herzschlag beobachten
    let beat = -1
    let at = Date.now()
    let meta: Meta | null = null
    const report = () => meta && onHost({ meta, hostLost: Date.now() - at > BEAT_TIMEOUT + 2000, lostFor: Date.now() - at })
    offs.push(
      this.b.watch(`${room(this.code)}/meta`, (v) => {
        meta = v as Meta
        if (meta && meta.hostBeat !== beat) {
          beat = meta.hostBeat ?? -1
          at = Date.now()
        }
        report()
      })
    )
    const t = setInterval(report, 1000)
    return () => {
      clearInterval(t)
      offs.forEach((f) => f())
      this.emit = () => undefined
    }
  }
  send(a: GameAction) {
    return this.b.set(`${room(this.code)}/intents/${this.b.uid}/${this.b.key()}`, JSON.stringify(a))
  }
  /** Frage-ID für die eigene Antwort merken (damit sie bis zur Auflösung sichtbar bleibt) */
  rememberAnswer(questionId: string, option: number) {
    this.myAnswer = { id: questionId, option }
    this.emit()
  }
  dispose() {
    for (const s of this.stops) s()
    this.stops = []
  }
}

export function savedOnline(): { code: string; role: 'host' | 'guest' } | null {
  try {
    return JSON.parse(sessionStorage.getItem('eurolity-online') || 'null')
  } catch {
    return null
  }
}
export function forgetOnline() {
  sessionStorage.removeItem('eurolity-online')
}

/** Raum vor dem Beitreten ansehen: Gastgeber, Plätze, belegte Farben */
export async function peekRoom(b: Backend, rawCode: string): Promise<{ host: string; seats: number; taken: LobbySeat['color'][]; humans: number; status: Meta['status'] } | null> {
  const code = normalizeCode(rawCode)
  if (code.length !== 6) return null
  const meta = (await b.get(`${room(code)}/meta`)) as Meta | null
  if (!meta) return null
  let seats: LobbySeat[] = []
  try {
    seats = JSON.parse(((await b.get(`${room(code)}/lobby`)) as string) || '[]')
  } catch {
    seats = []
  }
  const humans = seats.filter((x) => x.kind !== 'bot' && x.uid !== b.uid)
  return { host: seats.find((x) => x.kind === 'host')?.name ?? 'Gastgeber', seats: meta.seats, taken: humans.map((x) => x.color), humans: humans.length, status: meta.status }
}
