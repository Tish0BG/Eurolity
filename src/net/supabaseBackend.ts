/**
 * Supabase: anonyme Anmeldung, Schreiben und Lesen über die Funktionen aus `supabase/eurolity.sql`,
 * Änderungen über einen privaten Realtime-Kanal je Raum. Die Spieler brauchen kein Konto; die Kennung bleibt
 * für diesen Tab gespeichert (sessionStorage), damit man nach einem Neuladen wieder beitreten kann.
 * Wird nur geladen, wenn der Online-Modus genutzt wird (eigener Code-Teil).
 */
import { createClient } from '@supabase/supabase-js'
import type { Backend, SupabaseConfig } from './backend'
import { createTreeBackend, decodeRow, WriteError, type Rows, type TreeClient } from './treeBackend'

/** Netz- und Serverfehler werden wiederholt, abgelehnte Anfragen nicht */
const retryable = (status: number) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500

export async function createSupabaseBackend(config: SupabaseConfig): Promise<Backend> {
  const sb = createClient(config.url, config.key, {
    auth: { storage: sessionStorage, storageKey: 'eurolity-supabase', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  let session = (await sb.auth.getSession()).data.session
  if (!session) {
    const { data, error } = await sb.auth.signInAnonymously()
    if (error || !data.session) {
      const why =
        error?.code === 'anonymous_provider_disabled'
          ? 'Anonyme Anmeldung ist im Supabase-Projekt nicht aktiviert.'
          : error?.code === 'over_request_rate_limit'
            ? 'Zu viele Anmeldungen von diesem Netz. Bitte später erneut versuchen.'
            : 'Bitte Internetverbindung prüfen.'
      throw new Error('Anmeldung beim Online-Dienst fehlgeschlagen. ' + why)
    }
    session = data.session
  }
  let token = session.access_token
  const { data: authSub } = sb.auth.onAuthStateChange((_event, s) => {
    if (s) token = s.access_token
  })
  await sb.realtime.setAuth(token)

  const client: TreeClient = {
    uid: session.user.id,
    async write(room, clear, rows) {
      const { error, status } = await sb.rpc('eurolity_write', { p_room: room, p_clear: clear, p_rows: rows })
      if (error) {
        if (error.code === 'PGRST202') throw new WriteError('Die Datenbank ist nicht eingerichtet (supabase/eurolity.sql fehlt).', false)
        throw new WriteError(error.message, retryable(status))
      }
    },
    async read(room, prefix) {
      const { data, error } = await sb.rpc('eurolity_read', { p_room: room, p_prefix: prefix })
      if (error) throw new Error(error.code === 'PGRST202' ? 'Die Datenbank ist nicht eingerichtet (supabase/eurolity.sql fehlt).' : error.message)
      const out: Rows = {}
      for (const [p, v] of Object.entries((data as Rows | null) ?? {})) out[p] = v
      return out
    },
    subscribe(room, onRow, status) {
      const ch = sb.channel(`eurolity:${room}`, { config: { private: true } })
      ch.on('broadcast', { event: 'row' }, (msg) => {
        const row = decodeRow(msg.payload)
        if (row) onRow(row.path, row.value)
      })
      ch.subscribe((s, err) => {
        if (s === 'SUBSCRIBED') status(true)
        else {
          if (err) console.warn('EUROLITY Realtime:', s, err.message)
          status(false)
        }
      })
      return () => void sb.removeChannel(ch)
    },
    writeOnExit(room, clear, rows) {
      try {
        void fetch(`${config.url}/rest/v1/rpc/eurolity_write`, {
          method: 'POST',
          keepalive: true,
          headers: { apikey: config.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_room: room, p_clear: clear, p_rows: rows }),
        })
      } catch {
        /* Seite schließt ohnehin */
      }
    },
    close() {
      authSub.subscription.unsubscribe()
      void sb.removeAllChannels()
    },
  }
  return createTreeBackend(client, 'supabase')
}
