-- Kcal-Tracker: Vorschläge statt direkter Einträge in die gemeinsame Datenbank
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken,
-- NACH schema.sql (und nach 2026-12-gesundheit.sql, falls das noch läuft).
-- Darf mehrfach laufen.
--
-- Was jemand selbst anlegt oder korrigiert, landet als Vorschlag in der Tabelle
-- "vorschlaege". Für alle sichtbar (Tabelle "produkte") wird es erst, wenn eine
-- Verwalterin oder ein Verwalter es übernimmt.
--
-- Beim ersten Lauf werden alle bisherigen, ungeprüften Produkte zu offenen
-- Vorschlägen. Es geht nichts verloren; die Person selbst hat ihre
-- Lebensmittel weiterhin in ihren eigenen Daten.
--
-- Verwalter festlegen (einmal von Hand, Adresse NICHT ins Repository schreiben):
--   insert into public.verwalter (user_id)
--   select id from auth.users where email = 'DEINE-ADRESSE' on conflict do nothing;

create table if not exists public.verwalter (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.verwalter enable row level security;
revoke all on public.verwalter from anon, authenticated;

do $$
begin
  if to_regclass('public.vorschlaege') is null then
    create table public.vorschlaege (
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
      mikro       jsonb       check (mikro is null or (jsonb_typeof(mikro) = 'object' and pg_column_size(mikro) < 4000)),
      -- id des Lebensmittels in der App der Person, die es angelegt hat
      lokale_id   text        not null check (char_length(lokale_id) between 1 and 200),
      erstellt_von uuid       references auth.users (id) on delete set null,
      status      text        not null default 'offen' check (status in ('offen', 'uebernommen', 'abgelehnt')),
      erstellt    timestamptz not null default now(),
      geaendert   timestamptz not null default now(),
      unique (erstellt_von, lokale_id)
    );

    insert into public.vorschlaege
      (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von, erstellt, geaendert)
    select barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro,
           coalesce(nullif(lokale_id, ''), id::text), erstellt_von, erstellt, geaendert
    from public.produkte
    on conflict do nothing;
    -- nur löschen, was wirklich als Vorschlag angekommen ist
    delete from public.produkte p
    where exists (
      select 1 from public.vorschlaege v
      where v.name = p.name and v.barcode is not distinct from p.barcode
        and v.erstellt_von is not distinct from p.erstellt_von
        and v.lokale_id = coalesce(nullif(p.lokale_id, ''), p.id::text)
    );
  end if;
end;
$$;

create index if not exists vorschlaege_offen on public.vorschlaege (geaendert desc) where status = 'offen';

-- Kein direkter Zugriff; alles läuft über die Funktionen unten
alter table public.vorschlaege enable row level security;
revoke all on public.vorschlaege from anon, authenticated;

-- Geprüfte Produkte löscht niemand mehr direkt
drop policy if exists "eigene Produkte löschen" on public.produkte;
revoke insert, update, delete on public.produkte from authenticated;

create or replace function public.ist_verwalter()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.verwalter where user_id = auth.uid());
$$;

-- Produkt vorschlagen (gleicher Name wie früher, damit ältere App-Versionen weiterlaufen).
-- Schreibt nie in "produkte".
create or replace function public.produkt_teilen(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  code text := nullif(regexp_replace(coalesce(p ->> 'barcode', ''), '\D', '', 'g'), '');
  m jsonb := public.mikro_saeubern(p -> 'mikro');
  lid text := coalesce(nullif(p ->> 'lokale_id', ''), code);
begin
  if ich is null then
    raise exception 'nicht angemeldet';
  end if;

  -- Steht es genau so schon in der Datenbank, gibt es nichts zu prüfen
  if code is not null and exists (
    select 1 from public.produkte q
    where q.barcode = code and q.name = p ->> 'name' and q.marke is not distinct from p ->> 'marke'
      and q.basis = coalesce(p ->> 'basis', 'g') and q.kcal100 = (p ->> 'kcal100')::real
      and q.e100 is not distinct from (p ->> 'e100')::real
      and q.f100 is not distinct from (p ->> 'f100')::real
      and q.kh100 is not distinct from (p ->> 'kh100')::real
      and q.einheiten = coalesce(p -> 'einheiten', '[]'::jsonb)
      and coalesce(q.mikro, '{}'::jsonb) @> coalesce(m, '{}'::jsonb)
  ) then
    return;
  end if;

  -- Schutz vor Überflutung
  if (select count(*) from public.vorschlaege where erstellt_von = ich and status = 'offen') >= 500
     and not exists (select 1 from public.vorschlaege where erstellt_von = ich and lokale_id = lid) then
    raise exception 'Zu viele offene Vorschläge';
  end if;

  insert into public.vorschlaege as v
    (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von)
  values (code, p ->> 'name', p ->> 'marke', coalesce(p ->> 'basis', 'g'), (p ->> 'kcal100')::real,
          (p ->> 'e100')::real, (p ->> 'f100')::real, (p ->> 'kh100')::real,
          coalesce(p -> 'einheiten', '[]'::jsonb), m, lid, ich)
  on conflict (erstellt_von, lokale_id) do update
    set barcode = excluded.barcode, name = excluded.name, marke = excluded.marke, basis = excluded.basis,
        kcal100 = excluded.kcal100, e100 = excluded.e100, f100 = excluded.f100, kh100 = excluded.kh100,
        einheiten = excluded.einheiten, mikro = excluded.mikro, status = 'offen', geaendert = now()
    -- unverändert noch einmal gespeichert: Entscheidung bleibt stehen
    where (v.barcode, v.name, v.marke, v.basis, v.kcal100, v.e100, v.f100, v.kh100, v.einheiten, v.mikro)
      is distinct from
      (excluded.barcode, excluded.name, excluded.marke, excluded.basis, excluded.kcal100, excluded.e100,
       excluded.f100, excluded.kh100, excluded.einheiten, excluded.mikro);
end;
$$;

-- Anzahl offener Vorschläge; null = kein Verwalter
create or replace function public.vorschlaege_anzahl()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.ist_verwalter()
    then (select count(*)::integer from public.vorschlaege where status = 'offen') end;
$$;

-- Offene Vorschläge, bewusst ohne Angabe, von wem sie stammen.
-- "vorhanden" = Produkt mit gleichem Strichcode bzw. (ohne Strichcode) gleichem Namen.
create or replace function public.vorschlaege_liste()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ist_verwalter() then
    raise exception 'Nur für die Verwaltung.';
  end if;
  return coalesce((
    select jsonb_agg(x.zeile order by x.geaendert desc)
    from (
      select v.geaendert,
             to_jsonb(v) - 'erstellt_von' - 'lokale_id' - 'status' || jsonb_build_object('vorhanden', (
               select to_jsonb(q) - 'erstellt_von' - 'lokale_id' - 'suchtext'
               from public.produkte q
               where case when v.barcode is not null then q.barcode = v.barcode
                          else q.suchtext = lower(v.name || ' ' || coalesce(v.marke, '')) end
               limit 1)) as zeile
      from public.vorschlaege v
      where v.status = 'offen'
      order by v.geaendert desc
      limit 200
    ) x), '[]'::jsonb);
end;
$$;

-- Vorschlag für alle freigeben; "p" enthält die (evtl. korrigierten) Werte.
-- "stand" ist der Änderungszeitpunkt, den die Verwaltung gesehen hat.
create or replace function public.vorschlag_uebernehmen(vorschlag uuid, stand timestamptz, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vorschlaege;
  code text := nullif(regexp_replace(coalesce(p ->> 'barcode', ''), '\D', '', 'g'), '');
begin
  if not public.ist_verwalter() then
    raise exception 'Nur für die Verwaltung.';
  end if;
  select * into v from public.vorschlaege where id = vorschlag and status = 'offen' for update;
  if not found then
    raise exception 'Der Vorschlag ist schon erledigt.';
  end if;
  if v.geaendert is distinct from stand then
    raise exception 'Der Vorschlag wurde inzwischen geändert. Bitte neu öffnen.';
  end if;

  if code is not null then
    insert into public.produkte as q (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von)
    values (code, p ->> 'name', p ->> 'marke', coalesce(p ->> 'basis', 'g'), (p ->> 'kcal100')::real,
            (p ->> 'e100')::real, (p ->> 'f100')::real, (p ->> 'kh100')::real,
            coalesce(p -> 'einheiten', '[]'::jsonb), v.mikro, v.lokale_id, v.erstellt_von)
    on conflict (barcode) where barcode is not null do update
      set name = excluded.name, marke = excluded.marke, basis = excluded.basis,
          kcal100 = excluded.kcal100, e100 = excluded.e100, f100 = excluded.f100, kh100 = excluded.kh100,
          einheiten = excluded.einheiten,
          mikro = nullif(coalesce(q.mikro, '{}'::jsonb) || coalesce(excluded.mikro, '{}'::jsonb), '{}'::jsonb),
          geaendert = now();
  else
    insert into public.produkte as q (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von)
    values (null, p ->> 'name', p ->> 'marke', coalesce(p ->> 'basis', 'g'), (p ->> 'kcal100')::real,
            (p ->> 'e100')::real, (p ->> 'f100')::real, (p ->> 'kh100')::real,
            coalesce(p -> 'einheiten', '[]'::jsonb), v.mikro, v.lokale_id, v.erstellt_von)
    on conflict (erstellt_von, lokale_id) where barcode is null do update
      set name = excluded.name, marke = excluded.marke, basis = excluded.basis,
          kcal100 = excluded.kcal100, e100 = excluded.e100, f100 = excluded.f100, kh100 = excluded.kh100,
          einheiten = excluded.einheiten,
          mikro = nullif(coalesce(q.mikro, '{}'::jsonb) || coalesce(excluded.mikro, '{}'::jsonb), '{}'::jsonb),
          geaendert = now();
  end if;
  update public.vorschlaege set status = 'uebernommen' where id = vorschlag;
end;
$$;

-- Vorschlag nicht übernehmen (die Person behält ihr Lebensmittel für sich)
create or replace function public.vorschlag_ablehnen(vorschlag uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.ist_verwalter() then
    raise exception 'Nur für die Verwaltung.';
  end if;
  update public.vorschlaege set status = 'abgelehnt' where id = vorschlag and status = 'offen';
end;
$$;

revoke all on function public.ist_verwalter() from public, anon, authenticated;
revoke all on function public.produkt_teilen(jsonb) from public, anon;
revoke all on function public.vorschlaege_anzahl() from public, anon;
revoke all on function public.vorschlaege_liste() from public, anon;
revoke all on function public.vorschlag_uebernehmen(uuid, timestamptz, jsonb) from public, anon;
revoke all on function public.vorschlag_ablehnen(uuid) from public, anon;
grant execute on function public.produkt_teilen(jsonb) to authenticated;
grant execute on function public.vorschlaege_anzahl() to authenticated;
grant execute on function public.vorschlaege_liste() to authenticated;
grant execute on function public.vorschlag_uebernehmen(uuid, timestamptz, jsonb) to authenticated;
grant execute on function public.vorschlag_ablehnen(uuid) to authenticated;
