/**
 * Firebase Realtime Database mit anonymer Anmeldung. Die Spieler brauchen kein Konto;
 * die Kennung bleibt für diesen Tab gespeichert, damit man nach einem Neuladen wieder beitreten kann.
 * Wird nur geladen, wenn der Online-Modus genutzt wird (eigener Code-Teil).
 */
import { initializeApp } from 'firebase/app'
import { browserSessionPersistence, getAuth, setPersistence, signInAnonymously } from 'firebase/auth'
import { get, getDatabase, onChildAdded, onDisconnect, onValue, push, ref, remove, set, update } from 'firebase/database'
import type { Backend, FirebaseConfig } from './backend'

export async function createFirebaseBackend(config: FirebaseConfig): Promise<Backend> {
  const app = initializeApp(config, 'eurolity')
  const auth = getAuth(app)
  // Kennung je Tab (übersteht Neuladen): So können auch zwei Tabs eines Browsers gegeneinander spielen.
  await setPersistence(auth, browserSessionPersistence).catch(() => undefined)
  const cred = await signInAnonymously(auth).catch((e) => {
    throw new Error('Anmeldung beim Online-Dienst fehlgeschlagen. ' + (e?.code === 'auth/operation-not-allowed' ? 'Anonyme Anmeldung ist im Firebase-Projekt nicht aktiviert.' : 'Bitte Internetverbindung prüfen.'))
  })
  const db = getDatabase(app)
  const subs = new Set<() => void>()
  return {
    kind: 'firebase',
    uid: cred.user.uid,
    async get(path) {
      const snap = await get(ref(db, path))
      return snap.exists() ? snap.val() : null
    },
    set: (path, value) => set(ref(db, path), value),
    update: (path, patch) => update(ref(db, path), patch),
    remove: (path) => remove(ref(db, path)),
    watch(path, cb) {
      const off = onValue(ref(db, path), (snap) => cb(snap.exists() ? snap.val() : null))
      subs.add(off)
      return () => {
        off()
        subs.delete(off)
      }
    },
    watchAdded(path, cb) {
      const off = onChildAdded(ref(db, path), (snap) => cb(snap.key!, snap.val()))
      subs.add(off)
      return () => {
        off()
        subs.delete(off)
      }
    },
    onDisconnect(path, value) {
      void onDisconnect(ref(db, path)).set(value)
    },
    key: () => push(ref(db, 'keys')).key!,
    close() {
      for (const off of subs) off()
      subs.clear()
    },
  }
}
