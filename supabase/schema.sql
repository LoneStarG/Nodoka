-- Kcal-Tracker: Datenbank für Supabase
-- Einmal komplett im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken.
-- Das Skript darf mehrfach laufen (legt nur an, was fehlt, und ersetzt die Funktionen).
--
-- Zugriffsschutz: Row Level Security (RLS) ist auf allen Tabellen an.
-- Jede Person sieht und ändert nur ihre eigenen Tagebuch-Daten.
-- Die gemeinsame Produktdatenbank lesen alle angemeldeten Konten; hinein kommt
-- nur, was geprüft wurde. Dafür danach 2026-12-vorschlaege.sql ausführen.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- 1) Persönliche Daten (Tagebuch, Gewicht, Sport, eigene Lebensmittel, Rezepte,
--    Einstellungen). Eine Zeile je Datensatz der App; der Inhalt steht als JSON
--    darin, damit neue App-Versionen neue Felder ohne Datenbank-Umbau speichern.
-- ---------------------------------------------------------------------------
create table if not exists public.daten (
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  art         text        not null check (char_length(art) between 1 and 40),
  schluessel  text        not null check (char_length(schluessel) between 1 and 200),
  inhalt      jsonb,
  -- Zeitpunkt der Änderung auf dem Gerät (ms seit 1970); die neueste Änderung gewinnt
  geaendert   bigint      not null,
  geloescht   boolean     not null default false,
  -- Zeitpunkt auf dem Server; danach holen die Geräte neue Änderungen ab
  aktualisiert timestamptz not null default now(),
  primary key (user_id, art, schluessel),
  check (pg_column_size(inhalt) < 200000)
);

create index if not exists daten_abholen on public.daten (user_id, aktualisiert);

alter table public.daten enable row level security;
revoke all on public.daten from anon;
grant select, insert, update, delete on public.daten to authenticated;

drop policy if exists "eigene Daten lesen" on public.daten;
create policy "eigene Daten lesen" on public.daten
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "eigene Daten anlegen" on public.daten;
create policy "eigene Daten anlegen" on public.daten
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "eigene Daten ändern" on public.daten;
create policy "eigene Daten ändern" on public.daten
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "eigene Daten löschen" on public.daten;
create policy "eigene Daten löschen" on public.daten
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Änderungen hochladen. Ältere Stände überschreiben keine neueren.
create or replace function public.daten_hochladen(zeilen jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.daten (user_id, art, schluessel, inhalt, geaendert, geloescht, aktualisiert)
  select auth.uid(),
         z ->> 'art',
         z ->> 'schluessel',
         case when coalesce((z ->> 'geloescht')::boolean, false) then null else z -> 'inhalt' end,
         (z ->> 'geaendert')::bigint,
         coalesce((z ->> 'geloescht')::boolean, false),
         clock_timestamp()
  from jsonb_array_elements(zeilen) as z
  on conflict (user_id, art, schluessel) do update
    set inhalt = excluded.inhalt,
        geaendert = excluded.geaendert,
        geloescht = excluded.geloescht,
        aktualisiert = clock_timestamp()
    where public.daten.geaendert <= excluded.geaendert;
$$;

revoke all on function public.daten_hochladen(jsonb) from public, anon;
grant execute on function public.daten_hochladen(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Gemeinsame Produktdatenbank: wächst durch geprüfte Vorschläge aller Konten
-- ---------------------------------------------------------------------------
create table if not exists public.produkte (
  id          uuid        primary key default gen_random_uuid(),
  barcode     text        check (barcode ~ '^[0-9]{4,20}$'),
  name        text        not null check (char_length(name) between 1 and 200),
  marke       text        check (char_length(marke) <= 100),
  basis       text        not null default 'g' check (basis in ('g', 'ml')),
  kcal100     real        not null check (kcal100 between 0 and 1000),
  e100        real        check (e100 between 0 and 100),
  f100        real        check (f100 between 0 and 100),
  kh100       real        check (kh100 between 0 and 100),
  einheiten   jsonb       not null default '[]' check (jsonb_typeof(einheiten) = 'array' and pg_column_size(einheiten) < 5000),
  -- id des Lebensmittels in der App der Person, die es angelegt hat
  lokale_id   text        check (char_length(lokale_id) <= 200),
  erstellt_von uuid       default auth.uid() references auth.users (id) on delete set null,
  erstellt    timestamptz not null default now(),
  geaendert   timestamptz not null default now(),
  suchtext    text        generated always as (lower(name || ' ' || coalesce(marke, ''))) stored
);

create unique index if not exists produkte_barcode on public.produkte (barcode) where barcode is not null;
create unique index if not exists produkte_lokal on public.produkte (erstellt_von, lokale_id) where barcode is null;
create index if not exists produkte_suche on public.produkte using gin (suchtext extensions.gin_trgm_ops);

alter table public.produkte enable row level security;
revoke all on public.produkte from anon;
revoke insert, update, delete on public.produkte from authenticated;
grant select on public.produkte to authenticated;

drop policy if exists "Produkte lesen" on public.produkte;
create policy "Produkte lesen" on public.produkte
  for select to authenticated using (true);

-- Vorschlagen, Prüfen und Übernehmen: 2026-12-vorschlaege.sql

-- Nährstoffe vom Etikett (Gesundheits-Tab, seit Dezember 2026; Nachrüsten: 2026-12-gesundheit.sql).
alter table public.produkte add column if not exists mikro jsonb
  check (mikro is null or (jsonb_typeof(mikro) = 'object' and pg_column_size(mikro) < 4000));

-- Nur bekannte Nährstoffe mit Zahlen zwischen 0 und 100000 übernehmen
create or replace function public.mikro_saeubern(j jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select nullif(coalesce(jsonb_object_agg(e.k, e.v), '{}'::jsonb), '{}'::jsonb)
  from jsonb_each(case when jsonb_typeof(j) = 'object' then j else '{}'::jsonb end) as e(k, v)
  where e.k = any (array['FIBT','NACL','FASAT','SUGAR','CA','MG','K','FE','ZN','ID','FOL','VITC','VITB12',
                         'VITAA','VITE','THIA','RIBF','NIAEQ','VITB6','ALA','EPADHA','VITD','VITK'])
    and jsonb_typeof(e.v) = 'number'
    and (e.v #>> '{}')::numeric between 0 and 100000;
$$;

revoke all on function public.mikro_saeubern(jsonb) from public, anon;
grant execute on function public.mikro_saeubern(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Konto löschen (Recht auf Löschung). Löscht das Konto samt aller eigenen
--    Daten; geteilte Produkte und Vorschläge bleiben ohne Namensbezug erhalten.
-- ---------------------------------------------------------------------------
create or replace function public.konto_loeschen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'nicht angemeldet';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.konto_loeschen() from public, anon;
grant execute on function public.konto_loeschen() to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Lebenszeichen: Der GitHub-Workflow "Supabase wach halten" ruft das alle
--    drei Tage auf, damit das Gratis-Projekt nicht nach 7 Tagen pausiert.
-- ---------------------------------------------------------------------------
create or replace function public.lebenszeichen()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select now();
$$;

grant execute on function public.lebenszeichen() to anon, authenticated;
