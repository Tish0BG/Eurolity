/**
 * Datenschicht für Online-Partien: ein kleiner gemeinsamer Baum von Werten (wie eine Echtzeit-Datenbank).
 *
 * - `supabase`: Supabase (Postgres + Realtime) mit anonymer Anmeldung, Konfiguration über VITE_SUPABASE_*,
 *   Datenbank aus `supabase/eurolity.sql`.
 * - `lokal`: Baum im localStorage, Änderungen über BroadcastChannel – mehrere Tabs desselben Browsers
 *   spielen miteinander. Für automatische Tests und zum Ausprobieren ohne Server (`?netz=lokal`).
 *
 * Pfade sind mit „/“ getrennt, z. B. `rooms/ABC123/meta`.
 */
import { PUBLIC_SUPABASE } from './onlineConfig'

export interface Backend {
  kind: 'supabase' | 'lokal'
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

export interface SupabaseConfig {
  /** Projekt-URL, z. B. https://abcd1234.supabase.co */
  url: string
  /** öffentlicher Schlüssel (publishable / anon), nie der geheime service_role-Schlüssel */
  key: string
}

export function supabaseConfig(): SupabaseConfig | null {
  const env = import.meta.env
  const url = ((env.VITE_SUPABASE_URL as string | undefined)?.trim() || PUBLIC_SUPABASE.url).replace(/\/+$/, '')
  const key = (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || PUBLIC_SUPABASE.key
  if (!url || !key) return null
  return { url, key }
}

/** Welche Datenschicht steht zur Verfügung? */
export function netMode(): 'supabase' | 'lokal' | null {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('netz') === 'lokal') return 'lokal'
  return supabaseConfig() ? 'supabase' : null
}

let current: Promise<Backend> | null = null
export function getBackend(): Promise<Backend> {
  if (current) return current
  const mode = netMode()
  if (!mode) return Promise.reject(new Error('Der Online-Modus ist auf diesem Server nicht eingerichtet.'))
  current = (mode === 'lokal' ? import('./localBackend').then((m) => m.createLocalBackend()) : import('./supabaseBackend').then((m) => m.createSupabaseBackend(supabaseConfig()!))).catch((e) => {
    current = null
    throw e
  })
  return current
}
