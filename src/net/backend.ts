/**
 * Datenschicht für Online-Partien: ein kleiner gemeinsamer Baum von Werten (wie eine Echtzeit-Datenbank).
 *
 * - `firebase`: Firebase Realtime Database mit anonymer Anmeldung (Konfiguration über VITE_FIREBASE_*).
 * - `lokal`: Baum im localStorage, Änderungen über BroadcastChannel – mehrere Tabs desselben Browsers
 *   spielen miteinander. Für automatische Tests und zum Ausprobieren ohne Firebase (`?netz=lokal`).
 *
 * Pfade sind mit „/“ getrennt, z. B. `rooms/ABC123/meta`.
 */
export interface Backend {
  kind: 'firebase' | 'lokal'
  /** Anonyme, im Browser gespeicherte Kennung dieses Geräts */
  uid: string
  get(path: string): Promise<unknown>
  set(path: string, value: unknown): Promise<void>
  /** Mehrere Pfade (relativ zu `path`) in einem Schritt schreiben; `null` löscht */
  update(path: string, patch: Record<string, unknown>): Promise<void>
  remove(path: string): Promise<void>
  /** Wert beobachten; Rückgabe beendet die Beobachtung */
  watch(path: string, cb: (value: unknown) => void): () => void
  /** Kinder beobachten (neue Einträge, z. B. Aktionen der Gäste) */
  watchAdded(path: string, cb: (key: string, value: unknown) => void): () => void
  /** Wert setzen, sobald die Verbindung abreißt (Fenster zu, Netz weg) */
  onDisconnect(path: string, value: unknown): void
  /** Eindeutiger, zeitlich sortierbarer Schlüssel */
  key(): string
  close(): void
}

export interface FirebaseConfig {
  apiKey: string
  authDomain?: string
  databaseURL: string
  projectId: string
  appId?: string
}

export function firebaseConfig(): FirebaseConfig | null {
  const env = import.meta.env
  if (!env.VITE_FIREBASE_API_KEY || !env.VITE_FIREBASE_DATABASE_URL || !env.VITE_FIREBASE_PROJECT_ID) return null
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  }
}

/** Welche Datenschicht steht zur Verfügung? */
export function netMode(): 'firebase' | 'lokal' | null {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('netz') === 'lokal') return 'lokal'
  return firebaseConfig() ? 'firebase' : null
}

let current: Promise<Backend> | null = null
export function getBackend(): Promise<Backend> {
  if (current) return current
  const mode = netMode()
  if (!mode) return Promise.reject(new Error('Der Online-Modus ist auf diesem Server nicht eingerichtet.'))
  current = (mode === 'lokal' ? import('./localBackend').then((m) => m.createLocalBackend()) : import('./firebaseBackend').then((m) => m.createFirebaseBackend(firebaseConfig()!))).catch((e) => {
    current = null
    throw e
  })
  return current
}
