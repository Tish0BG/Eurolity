/**
 * Lokale Datenschicht: gemeinsamer Baum im localStorage, Benachrichtigung über BroadcastChannel.
 * Alle Tabs desselben Browsers (gleiche Herkunft) sehen dieselben Räume. Gedacht für Tests und
 * zum Ausprobieren ohne Firebase. Die Kennung gilt je Tab (sessionStorage), damit ein Browser
 * mehrere Mitspieler darstellen kann.
 */
import type { Backend } from './backend'

const KEY = 'eurolity-netz-lokal'
type Tree = Record<string, unknown>

const split = (p: string) => p.split('/').filter(Boolean)
function read(): Tree {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}
function at(tree: unknown, path: string): unknown {
  let x = tree
  for (const k of split(path)) {
    if (x === null || typeof x !== 'object') return null
    x = (x as Tree)[k]
  }
  return x === undefined ? null : x
}
function put(tree: Tree, path: string, value: unknown) {
  const ks = split(path)
  let x: Tree = tree
  for (let i = 0; i < ks.length - 1; i++) {
    if (x[ks[i]] === null || typeof x[ks[i]] !== 'object') x[ks[i]] = {}
    x = x[ks[i]] as Tree
  }
  const last = ks[ks.length - 1]
  if (value === null || value === undefined) delete x[last]
  else x[last] = JSON.parse(JSON.stringify(value))
}

export function createLocalBackend(): Backend {
  let uid = sessionStorage.getItem('eurolity-netz-uid')
  if (!uid) {
    uid = 'u' + Math.random().toString(36).slice(2, 10)
    sessionStorage.setItem('eurolity-netz-uid', uid)
  }
  const ch = new BroadcastChannel('eurolity-netz')
  const watchers = new Set<() => void>()
  const notify = () => {
    for (const w of [...watchers]) w()
  }
  ch.onmessage = () => notify()
  const changed = () => {
    ch.postMessage(1)
    // eigene Beobachter asynchron, wie bei einer echten Datenbank
    setTimeout(notify, 0)
  }
  const disconnects: [string, unknown][] = []
  const onHide = () => {
    if (!disconnects.length) return
    const t = read()
    for (const [p, v] of disconnects) put(t, p, v)
    localStorage.setItem(KEY, JSON.stringify(t))
    ch.postMessage(1)
  }
  addEventListener('pagehide', onHide)
  let n = 0
  return {
    kind: 'lokal',
    uid,
    async get(path) {
      return at(read(), path)
    },
    async set(path, value) {
      const t = read()
      put(t, path, value)
      localStorage.setItem(KEY, JSON.stringify(t))
      changed()
    },
    async update(path, patch) {
      const t = read()
      for (const [k, v] of Object.entries(patch)) put(t, `${path}/${k}`, v)
      localStorage.setItem(KEY, JSON.stringify(t))
      changed()
    },
    async remove(path) {
      const t = read()
      put(t, path, null)
      localStorage.setItem(KEY, JSON.stringify(t))
      changed()
    },
    watch(path, cb) {
      let last = '\u0000'
      const check = () => {
        const v = at(read(), path)
        const j = JSON.stringify(v)
        if (j !== last) {
          last = j
          cb(v)
        }
      }
      watchers.add(check)
      setTimeout(check, 0)
      return () => watchers.delete(check)
    },
    watchAdded(path, cb) {
      const seen = new Set<string>()
      const check = () => {
        const v = at(read(), path)
        if (!v || typeof v !== 'object') return
        for (const k of Object.keys(v as Tree).sort())
          if (!seen.has(k)) {
            seen.add(k)
            cb(k, (v as Tree)[k])
          }
      }
      watchers.add(check)
      setTimeout(check, 0)
      return () => watchers.delete(check)
    },
    onDisconnect(path, value) {
      disconnects.push([path, value])
    },
    key() {
      return Date.now().toString(36).padStart(9, '0') + (n++).toString(36).padStart(4, '0') + uid!.slice(-4)
    },
    close() {
      removeEventListener('pagehide', onHide)
      ch.close()
      watchers.clear()
    },
  }
}
