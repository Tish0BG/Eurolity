/**
 * Baum von Werten über eine Tabelle mit einem Blatt je Zeile (Supabase, siehe `supabase/eurolity.sql`).
 *
 * Der Dienst selbst kennt nur drei Dinge (`TreeClient`): Blätter schreiben, Blätter lesen und Änderungen
 * je Raum melden. Daraus baut diese Datei die Datenschicht `Backend` mit derselben Bedeutung wie die lokale:
 * - Objekte werden in Blätter zerlegt (`meta/host`, `members/<id>/ready`, …); Listen und Texte sind Blätter.
 * - `set`/`update`/`remove` ersetzen bzw. löschen ganze Teilbäume.
 * - Schreibvorgänge eines Geräts laufen streng nacheinander (gebündelt, solange einer unterwegs ist) und werden bei
 *   Netzfehlern wiederholt; so überholt ein späterer Stand nie einen früheren.
 * - Beobachtet wird ein lokaler Spiegel der beobachteten Teilbäume. Nach jeder (Wieder-)Verbindung wird er neu
 *   geladen; ohne Echtzeitverbindung wird regelmäßig nachgeladen.
 */
import type { Backend } from './backend'

export type Rows = Record<string, unknown>

export class WriteError extends Error {
  constructor(
    message: string,
    /** Netz- oder Serverfehler: später erneut versuchen */
    readonly retry: boolean
  ) {
    super(message)
  }
}

export interface TreeClient {
  uid: string
  /** Teilbäume `clear` löschen (außer den Pfaden in `rows`) und Blätter `rows` setzen, in einem Schritt */
  write(room: string, clear: string[], rows: Rows): Promise<void>
  /** Alle sichtbaren Blätter unter `prefix` ('' = ganzer Raum) */
  read(room: string, prefix: string): Promise<Rows>
  /**
   * Änderungen eines Raums empfangen. `value` ist der neue Wert (null = gelöscht) oder `undefined`,
   * wenn nur der Pfad gemeldet wurde (dann neu lesen). `status(true)` nach jeder erfolgreichen Verbindung.
   */
  subscribe(room: string, onRow: (path: string, value: unknown) => void, status: (live: boolean) => void): () => void
  /** Beim Schließen der Seite noch schnell schreiben (ohne Antwort abzuwarten) */
  writeOnExit?(room: string, clear: string[], rows: Rows): void
  close(): void
}

/**
 * Meldung des Datenbank-Triggers lesen: `{ path, value }` mit dem Wert als JSON-Text (null = gelöscht)
 * oder nur `{ path }` (geheim oder zu groß: neu lesen → `undefined`).
 */
export function decodeRow(payload: unknown): { path: string; value: unknown } | null {
  const p = payload as { path?: unknown; value?: unknown } | null | undefined
  if (!p || typeof p.path !== 'string') return null
  if (!('value' in p) || p.value === undefined) return { path: p.path, value: undefined }
  if (p.value === null) return { path: p.path, value: null }
  try {
    return { path: p.path, value: JSON.parse(p.value as string) }
  } catch {
    return { path: p.path, value: undefined }
  }
}

type Tree = Record<string, unknown>
const split = (p: string) => p.split('/').filter(Boolean)
const isObj = (v: unknown): v is Tree => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Pfad `rooms/CODE/rest` zerlegen */
export function locate(path: string): { room: string; rel: string } {
  const s = split(path)
  if (s[0] !== 'rooms' || !s[1]) throw new Error(`Pfad außerhalb eines Raums: ${path}`)
  return { room: s[1], rel: s.slice(2).join('/') }
}

/** Wert in Blätter zerlegen; leere Objekte und null verschwinden */
export function flatten(rel: string, value: unknown, out: Rows = {}): Rows {
  if (value === null || value === undefined) return out
  if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) flatten(rel ? `${rel}/${k}` : k, v, out)
    return out
  }
  if (!rel) throw new Error('Ein Blatt braucht einen Pfad.')
  out[rel] = Array.isArray(value) ? JSON.parse(JSON.stringify(value)) : value
  return out
}

function at(tree: Tree, rel: string): unknown {
  let x: unknown = tree
  for (const k of split(rel)) {
    if (!isObj(x)) return null
    x = x[k]
  }
  return x === undefined ? null : x
}

/** Blatt setzen bzw. (null) Teilbaum löschen; leere Elternobjekte verschwinden */
export function put(tree: Tree, rel: string, value: unknown) {
  const ks = split(rel)
  if (!ks.length) return
  const chain: Tree[] = [tree]
  let x = tree
  for (let i = 0; i < ks.length - 1; i++) {
    if (!isObj(x[ks[i]])) {
      if (value === null || value === undefined) return
      x[ks[i]] = {}
    }
    x = x[ks[i]] as Tree
    chain.push(x)
  }
  const last = ks[ks.length - 1]
  if (value === null || value === undefined) {
    delete x[last]
    for (let i = chain.length - 1; i > 0; i--) {
      if (Object.keys(chain[i]).length) break
      delete chain[i - 1][ks[i - 1]]
    }
  } else x[last] = value
}

const covers = (a: string, b: string) => a === '' || a === b || b.startsWith(a + '/')

interface Op {
  room: string
  clear: string[]
  rows: Rows
  done: (e?: unknown) => void
}

/** Zwei aufeinanderfolgende Schreibvorgänge zu einem zusammenfassen (gleiche Wirkung) */
function merge(a: { clear: string[]; rows: Rows }, b: { clear: string[]; rows: Rows }) {
  const rows: Rows = {}
  for (const [p, v] of Object.entries(a.rows)) if (!b.clear.some((c) => covers(c, p))) rows[p] = v
  Object.assign(rows, b.rows)
  return { clear: [...new Set([...a.clear, ...b.clear])], rows }
}

interface Watcher {
  rel: string
  check: () => void
}

interface Mirror {
  room: string
  tree: Tree
  watchers: Set<Watcher>
  /** Ladevorgänge unterwegs; währenddessen werden Meldungen gepuffert */
  loading: number
  buffer: [string, unknown][]
  live: boolean
  ready: boolean
  stop: () => void
  poll: ReturnType<typeof setInterval> | null
  flush: ReturnType<typeof setTimeout> | null
  release: ReturnType<typeof setTimeout> | null
}

export function createTreeBackend(client: TreeClient, kind: Backend['kind'] = 'supabase'): Backend {
  const mirrors = new Map<string, Mirror>()
  let closed = false

  // ---------------------------------------------------------------- Schreiben, streng nacheinander
  const queue: Op[] = []
  let busy = false
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  async function pump() {
    if (busy) return
    busy = true
    try {
      while (queue.length && !closed) {
        // alle wartenden Schreibvorgänge desselben Raums bündeln
        const room = queue[0].room
        let n = 0
        let batch = { clear: [] as string[], rows: {} as Rows }
        while (n < queue.length && queue[n].room === room) batch = merge(batch, queue[n++])
        const ops = queue.slice(0, n)
        let wait = 400
        for (;;) {
          try {
            await client.write(room, batch.clear, batch.rows)
            queue.splice(0, n)
            applyLocal(room, batch.clear, batch.rows)
            ops.forEach((o) => o.done())
            break
          } catch (e) {
            if (closed) return
            if (e instanceof WriteError && e.retry) {
              await sleep(wait)
              wait = Math.min(wait * 2, 5000)
              continue
            }
            // abgelehnt: einzeln wiederholen, damit nur der fehlerhafte Schreibvorgang verloren geht
            queue.splice(0, n)
            for (const o of ops) {
              if (ops.length === 1) {
                o.done(e)
                continue
              }
              try {
                await client.write(o.room, o.clear, o.rows)
                applyLocal(o.room, o.clear, o.rows)
                o.done()
              } catch (e2) {
                o.done(e2)
              }
            }
            break
          }
        }
      }
    } finally {
      busy = false
    }
  }
  function enqueue(path: string, clear: string[], rows: Rows): Promise<void> {
    const { room } = locate(path)
    return new Promise<void>((resolve, reject) => {
      queue.push({ room, clear, rows, done: (e) => (e ? reject(e) : resolve()) })
      void pump()
    })
  }
  /** Warten, bis alle eigenen Schreibvorgänge durch sind (für `get`) */
  async function drained() {
    while (queue.length && !closed) await sleep(15)
  }

  /** Eigene, bestätigte Schreibvorgänge sofort im Spiegel zeigen */
  function applyLocal(room: string, clear: string[], rows: Rows) {
    const m = mirrors.get(room)
    if (!m) return
    if (m.loading) {
      for (const c of clear) m.buffer.push([c, null])
      for (const [p, v] of Object.entries(rows)) m.buffer.push([p, v])
      return
    }
    if (!m.ready) return
    for (const c of clear) put(m.tree, c, null)
    for (const [p, v] of Object.entries(rows)) put(m.tree, p, v)
    schedule(m)
  }

  // ---------------------------------------------------------------- Spiegel und Beobachter
  function schedule(m: Mirror) {
    if (m.flush) return
    // kurz sammeln: Änderungen einer Transaktion kommen als mehrere Meldungen
    m.flush = setTimeout(() => {
      m.flush = null
      for (const w of [...m.watchers]) w.check()
    }, 12)
  }
  function hostOf(m: Mirror) {
    const h = at(m.tree, 'meta/host')
    return typeof h === 'string' ? h : null
  }
  /** Teilbäume neu laden und einsetzen; Meldungen in der Zwischenzeit werden danach angewendet */
  async function load(m: Mirror, rels: string[]) {
    if (!rels.length) return
    // überlappende Pfade nur einmal laden
    const uniq = [...new Set(rels)].filter((r, _, all) => !all.some((o) => o !== r && covers(o, r)))
    m.loading++
    try {
      const parts = await Promise.all(
        uniq.map((rel) =>
          client.read(m.room, rel).catch(async () => {
            await sleep(800)
            return client.read(m.room, rel)
          })
        )
      )
      if (closed || mirrors.get(m.room) !== m) return
      uniq.forEach((rel, i) => {
        if (rel) put(m.tree, rel, null)
        else m.tree = {}
        for (const [p, v] of Object.entries(parts[i])) put(m.tree, p, v)
      })
    } catch {
      /* nächster Versuch beim nächsten Abgleich */
    } finally {
      m.loading--
      if (!m.loading) {
        for (const [p, v] of m.buffer.splice(0)) put(m.tree, p, v)
        m.ready = true
        schedule(m)
      }
    }
  }
  function watchedPaths(m: Mirror) {
    return [...m.watchers].map((w) => w.rel)
  }
  function onRow(m: Mirror, path: string, value: unknown) {
    const relevant = [...m.watchers].some((w) => covers(w.rel, path) || covers(path, w.rel))
    if (!relevant) return
    if (value === undefined) {
      // nur der Pfad wurde gemeldet: neu lesen, wenn wir ihn sehen dürfen
      // (Gastgeber unbekannt: trotzdem lesen, der Server gibt nur Erlaubtes heraus)
      const s = split(path)
      const host = hostOf(m)
      const notHost = host !== null && host !== client.uid
      if (s[0] === 'priv' && notHost) return
      if (s[0] === 'intents' && s[1] !== client.uid && notHost) return
      void load(m, [path])
      return
    }
    if (m.loading) m.buffer.push([path, value])
    else {
      put(m.tree, path, value)
      schedule(m)
    }
  }
  function mirror(room: string): Mirror {
    let m = mirrors.get(room)
    if (m) {
      if (m.release) clearTimeout(m.release)
      m.release = null
      return m
    }
    const nm: Mirror = { room, tree: {}, watchers: new Set(), loading: 0, buffer: [], live: false, ready: false, stop: () => undefined, poll: null, flush: null, release: null }
    m = nm
    mirrors.set(room, nm)
    nm.stop = client.subscribe(
      room,
      (p, v) => onRow(nm, p, v),
      (live) => {
        nm.live = live
        if (live) {
          if (nm.poll) clearInterval(nm.poll)
          nm.poll = null
          void load(nm, watchedPaths(nm))
        } else if (!nm.poll) {
          // ohne Echtzeitverbindung regelmäßig nachladen
          nm.poll = setInterval(() => void load(nm, watchedPaths(nm)), 2000)
          void load(nm, watchedPaths(nm))
        }
      }
    )
    return nm
  }
  function release(m: Mirror) {
    if (m.watchers.size || m.release) return
    m.release = setTimeout(() => {
      m.release = null
      if (m.watchers.size) return
      m.stop()
      if (m.poll) clearInterval(m.poll)
      if (m.flush) clearTimeout(m.flush)
      mirrors.delete(m.room)
    }, 3000)
  }
  function addWatcher(path: string, make: (m: Mirror, rel: string) => () => void): () => void {
    const { room, rel } = locate(path)
    const m = mirror(room)
    const w: Watcher = { rel, check: make(m, rel) }
    m.watchers.add(w)
    void load(m, [rel])
    return () => {
      m.watchers.delete(w)
      release(m)
    }
  }

  // ---------------------------------------------------------------- beim Schließen der Seite
  const exits: { room: string; rel: string; value: unknown }[] = []
  const onHide = () => {
    if (!client.writeOnExit) return
    const byRoom = new Map<string, { clear: string[]; rows: Rows }>()
    for (const x of exits) {
      const b = byRoom.get(x.room) ?? { clear: [], rows: {} }
      byRoom.set(x.room, merge(b, { clear: [x.rel], rows: flatten(x.rel, x.value) }))
    }
    for (const [room, b] of byRoom) client.writeOnExit(room, b.clear, b.rows)
  }
  if (typeof addEventListener === 'function') addEventListener('pagehide', onHide)

  let n = 0
  return {
    kind,
    uid: client.uid,
    async get(path) {
      const { room, rel } = locate(path)
      await drained()
      const rows = await client.read(room, rel)
      const t: Tree = {}
      for (const [p, v] of Object.entries(rows)) put(t, p, v)
      return rel ? at(t, rel) : Object.keys(t).length ? t : null
    },
    set(path, value) {
      const { rel } = locate(path)
      return enqueue(path, [rel], flatten(rel, value))
    },
    update(path, patch) {
      const { rel } = locate(path)
      let b = { clear: [] as string[], rows: {} as Rows }
      for (const [k, v] of Object.entries(patch)) {
        const full = rel ? `${rel}/${k}` : k
        b = merge(b, { clear: [full], rows: flatten(full, v) })
      }
      return enqueue(path, b.clear, b.rows)
    },
    remove(path) {
      const { rel } = locate(path)
      return enqueue(path, [rel], {})
    },
    watch(path, cb) {
      return addWatcher(path, (m, rel) => {
        let last = '\u0000'
        return () => {
          if (!m.ready || m.loading) return
          const v = rel ? at(m.tree, rel) : m.tree
          const j = JSON.stringify(v ?? null)
          if (j === last) return
          last = j
          cb(JSON.parse(j))
        }
      })
    },
    watchAdded(path, cb) {
      return addWatcher(path, (m, rel) => {
        const seen = new Set<string>()
        return () => {
          if (!m.ready || m.loading) return
          const v = at(m.tree, rel)
          if (!isObj(v)) return
          for (const k of Object.keys(v).sort())
            if (!seen.has(k)) {
              seen.add(k)
              cb(k, JSON.parse(JSON.stringify(v[k])))
            }
        }
      })
    },
    onDisconnect(path, value) {
      const { room, rel } = locate(path)
      exits.push({ room, rel, value })
    },
    key() {
      // zeitlich sortierbar je Gerät, kurz (Pfade bleiben unter 64 Zeichen)
      return Date.now().toString(36).padStart(9, '0') + (n++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 5)
    },
    close() {
      closed = true
      if (typeof removeEventListener === 'function') removeEventListener('pagehide', onHide)
      for (const m of mirrors.values()) {
        m.stop()
        if (m.poll) clearInterval(m.poll)
        if (m.flush) clearTimeout(m.flush)
        if (m.release) clearTimeout(m.release)
      }
      mirrors.clear()
      client.close()
    },
  }
}
