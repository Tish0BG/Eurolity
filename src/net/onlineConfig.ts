/**
 * Öffentliches Supabase-Projekt der veröffentlichten Seite.
 *
 * Beide Werte sind öffentlich: Sie stehen ohnehin im ausgelieferten JavaScript. Der Schlüssel hat die Rolle „anon“;
 * was er darf, bestimmen allein die Funktionen und Berechtigungen aus supabase/eurolity.sql.
 * Hier NIE den geheimen service_role-/secret-Schlüssel eintragen.
 *
 * Umgebungsvariablen VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY haben Vorrang (z. B. für ein eigenes Projekt).
 */
export const PUBLIC_SUPABASE = {
  url: 'https://asmqwgycagiaydoyjfyi.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFzbXF3Z3ljYWdpYXlkb3lqZnlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MDU4NjgsImV4cCI6MjExMjE4MTg2OH0.rTpLmjOnTRn8p0n4XQfls39UIqzP1Q9vy6QaboRYHto',
}
