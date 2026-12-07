-- EUROLITY: Datenbank für Online-Partien in Supabase.
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Inhalt einfügen → Run.
-- Das Skript kann gefahrlos erneut ausgeführt werden (zum Beispiel nach einem Update des Spiels).
--
-- Aufbau:
--   eurolity_nodes      ein Baum von Werten je Raum, Blatt für Blatt (Pfad → JSON-Text).
--                       Gelöschte Blätter bleiben als Zeile mit value = null stehen, damit die Änderung gemeldet werden kann.
--   eurolity_write()    der einzige Schreibweg. Prüft, wer was schreiben darf (wie die Regeln des Gastgeber-Prinzips).
--   eurolity_read()     der einzige Leseweg. Gibt nur zurück, was die anfragende Person sehen darf.
--   Trigger             meldet jede Änderung über Supabase Realtime (privater Broadcast-Kanal „eurolity:CODE“).
--                       Geheime Werte (Aktionen der Gäste, Spielstand des Gastgebers) werden dabei nur als Pfad gemeldet;
--                       wer sie sehen darf, holt sie über eurolity_read().
--
-- Die Tabelle selbst ist für Spielerinnen und Spieler weder lesbar noch schreibbar; man braucht den Raum-Code.
-- Voraussetzung: Authentication → Sign In / Providers → „Allow anonymous sign-ins“ eingeschaltet.

create table if not exists public.eurolity_nodes (
  room text not null,
  path text collate "C" not null,
  value text,
  updated_at timestamptz not null default now(),
  primary key (room, path)
);

alter table public.eurolity_nodes enable row level security;
revoke all on table public.eurolity_nodes from anon, authenticated;

-- ---------------------------------------------------------------- Hilfsfunktionen

-- Gastgeber eines Raums (Kennung als Text) oder null
create or replace function public.eurolity_host(p_room text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select n.value::jsonb #>> '{}'
  from public.eurolity_nodes n
  where n.room = p_room and n.path = 'meta/host' and n.value is not null
$$;

-- Darf p_me unter p_path schreiben?
create or replace function public.eurolity_may_write(p_path text, p_me text, p_host text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    case split_part(p_path, '/', 1)
      when 'members' then split_part(p_path, '/', 2) = p_me or p_host = p_me
      when 'intents' then split_part(p_path, '/', 2) = p_me or p_host = p_me
      when 'meta' then p_host = p_me
      when 'lobby' then p_host = p_me
      when 'kicked' then p_host = p_me
      when 'pub' then p_host = p_me
      when 'priv' then p_host = p_me
      else false
    end,
    false)
$$;

-- Darf p_me den Wert unter p_path sehen? (Aktionen nur der Absender und der Gastgeber, Spielstand nur der Gastgeber)
create or replace function public.eurolity_may_read(p_path text, p_me text, p_host text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    case split_part(p_path, '/', 1)
      when 'priv' then p_host = p_me
      when 'intents' then split_part(p_path, '/', 2) = p_me or p_host = p_me
      else true
    end,
    false)
$$;

-- Wird nur als Pfad gemeldet (Inhalt über eurolity_read)?
create or replace function public.eurolity_secret(p_path text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select split_part(p_path, '/', 1) in ('priv', 'intents')
$$;

-- ---------------------------------------------------------------- Schreiben
-- p_clear: Pfade, deren Teilbaum gelöscht wird (außer den Pfaden in p_rows)
-- p_rows:  Objekt Pfad → JSON-Wert (Blätter)
-- Alles in einer Transaktion; Schreibvorgänge in denselben Raum werden nacheinander ausgeführt.
create or replace function public.eurolity_write(p_room text, p_clear text[], p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me text := auth.uid()::text;
  host text;
  p text;
  new_paths text[];
begin
  if me is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if p_room is null or p_room !~ '^[A-HJKMNP-Z2-9]{6}$' then
    raise exception 'Ungültiger Raum-Code.' using errcode = '22023';
  end if;
  p_rows := coalesce(p_rows, '{}'::jsonb);
  p_clear := coalesce(p_clear, '{}'::text[]);
  if jsonb_typeof(p_rows) <> 'object' then
    raise exception 'Ungültige Daten.' using errcode = '22023';
  end if;
  if octet_length(p_rows::text) > 1000000 or cardinality(p_clear) > 500 then
    raise exception 'Zu viele Daten auf einmal.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('eurolity:' || p_room));

  host := public.eurolity_host(p_room);
  -- Neuer Raum: wer meta/host auf sich selbst setzt, wird Gastgeber
  if host is null and (p_rows ->> 'meta/host') = me then
    host := me;
  end if;

  select coalesce(array_agg(k), '{}'::text[]) into new_paths from jsonb_object_keys(p_rows) as k;

  foreach p in array (p_clear || new_paths) loop
    if p !~ '^[A-Za-z0-9_-]{1,64}(/[A-Za-z0-9_-]{1,64}){0,5}$' then
      raise exception 'Ungültiger Pfad: %', p using errcode = '22023';
    end if;
    if not public.eurolity_may_write(p, me, host) then
      raise exception 'Keine Berechtigung für %', p using errcode = '42501';
    end if;
  end loop;

  if cardinality(p_clear) > 0 then
    update public.eurolity_nodes n
       set value = null, updated_at = now()
     where n.room = p_room
       and n.value is not null
       and exists (select 1 from unnest(p_clear) c where n.path = c or starts_with(n.path, c || '/'))
       and not (n.path = any (new_paths));
  end if;

  insert into public.eurolity_nodes as n (room, path, value, updated_at)
  select p_room, e.key, e.value::text, now()
  from jsonb_each(p_rows) e
  where jsonb_typeof(e.value) <> 'null'
  on conflict (room, path) do update
    set value = excluded.value, updated_at = excluded.updated_at
    where n.value is distinct from excluded.value;
end
$$;

-- ---------------------------------------------------------------- Lesen
-- Objekt Pfad → JSON-Wert aller sichtbaren Blätter unter p_prefix ('' = ganzer Raum)
create or replace function public.eurolity_read(p_room text, p_prefix text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me text := auth.uid()::text;
  host text;
begin
  if me is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  host := public.eurolity_host(p_room);
  return coalesce((
    select jsonb_object_agg(n.path, n.value::jsonb)
    from public.eurolity_nodes n
    where n.room = p_room
      and n.value is not null
      and (coalesce(p_prefix, '') = '' or n.path = p_prefix or starts_with(n.path, p_prefix || '/'))
      and public.eurolity_may_read(n.path, me, host)
  ), '{}'::jsonb);
end
$$;

revoke all on function public.eurolity_write(text, text[], jsonb) from public, anon;
revoke all on function public.eurolity_read(text, text) from public, anon;
grant execute on function public.eurolity_write(text, text[], jsonb) to authenticated;
grant execute on function public.eurolity_read(text, text) to authenticated;
revoke all on function public.eurolity_host(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- Änderungen melden (Realtime Broadcast)
create or replace function public.eurolity_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(
    case
      when new.value is null
        then jsonb_build_object('path', new.path, 'value', null)
      when public.eurolity_secret(new.path) or octet_length(new.value) > 100000
        then jsonb_build_object('path', new.path)
      else jsonb_build_object('path', new.path, 'value', new.value)
    end,
    'row',
    'eurolity:' || new.room,
    true
  );
  return null;
end
$$;

drop trigger if exists eurolity_notify on public.eurolity_nodes;
create trigger eurolity_notify
  after insert or update on public.eurolity_nodes
  for each row execute function public.eurolity_notify();

-- Angemeldete (auch anonyme) Personen dürfen Kanäle „eurolity:…“ empfangen. Wer den Raum-Code nicht kennt, kennt den Kanal nicht.
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "eurolity empfangen" on realtime.messages';
    execute $p$
      create policy "eurolity empfangen" on realtime.messages
        for select to authenticated
        using (realtime.topic() like 'eurolity:%' and extension = 'broadcast')
    $p$;
  end if;
end
$$;

-- ---------------------------------------------------------------- Aufräumen
-- Räume löschen, in denen sich seit p_days Tagen nichts geändert hat.
-- Von Hand: select public.eurolity_cleanup();
-- Automatisch (Erweiterung pg_cron unter Database → Extensions einschalten):
--   select cron.schedule('eurolity-aufraeumen', '17 4 * * *', 'select public.eurolity_cleanup()');
create or replace function public.eurolity_cleanup(p_days integer default 2)
returns integer
language sql
security definer
set search_path = ''
as $$
  with old as (
    select room from public.eurolity_nodes group by room
    having max(updated_at) < now() - make_interval(days => p_days)
  ), del as (
    delete from public.eurolity_nodes n using old where n.room = old.room returning 1
  )
  select count(*)::integer from del
$$;

revoke all on function public.eurolity_cleanup(integer) from public, anon, authenticated;
