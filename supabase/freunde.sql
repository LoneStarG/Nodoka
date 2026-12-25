-- Kcal-Tracker: Freunde, Posteingang und Freigaben
-- Ergänzung zu schema.sql. Einmal im Supabase-Dashboard unter "SQL Editor"
-- einfügen und "Run" drücken. Darf mehrfach laufen.
--
-- Grundsatz: Alles ist privat, bis man es pro Freund freigibt.
-- - Niemand sieht fremde E-Mail-Adressen. Man findet sich über den
--   Benutzernamen oder den Freundescode (nur genaue Treffer, keine Liste).
-- - Die Tabellen sind per RLS nur für die eigene Person lesbar. Alles, was
--   eine andere Person betrifft, läuft über die Funktionen unten, die jedes
--   Mal prüfen, ob ihr befreundet seid und was freigegeben ist.
-- - Freigegebene Daten werden nicht kopiert: freund_daten() liest sie beim
--   Aufruf aus der Tabelle daten. Freigabe aus = sofort nicht mehr sichtbar.
--   Einzige Ausnahme ist die Gesundheits-Auswertung: Die rechnet die App auf dem
--   Handy aus und legt nur das Ergebnis in der Tabelle berichte ab, und auch das
--   nur, solange mindestens ein Freund sie sehen darf.
-- - Kommt eine neue Datenart dazu: in freigabe_arten() ergänzen und in
--   freund_daten() ausliefern. Sie ist dann bei allen Freunden erst einmal aus.

-- ---------------------------------------------------------------------------
-- Freundescode: 8 Zeichen ohne leicht verwechselbare Zeichen (0/O, 1/I/L)
-- ---------------------------------------------------------------------------
create or replace function public.neuer_freundescode()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  zeichen constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  code text := '';
  i int;
begin
  -- Bytes 0–5 und 9–15 einer UUID sind zufällig
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    code := code || substr(zeichen, 1 + get_byte(b, i) % 31, 1);
  end loop;
  return code;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------
create table if not exists public.profile (
  user_id      uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  benutzername text,
  freundescode text        not null unique default public.neuer_freundescode() check (freundescode ~ '^[A-Z0-9]{8}$'),
  erstellt     timestamptz not null default now()
);

-- Benutzername: 3 bis 20 Zeichen. Groß- und Kleinschreibung bleibt erhalten, zählt aber
-- nicht als Unterschied (sonst gäbe es „Michel“ und „michel“). Erlaubt sind Buchstaben
-- (auch ä, ö, ü, ß, é …), Ziffern und . _ - + ! ? # $ & * = ~, aber keine Leerzeichen
-- und Emojis und keine Schriften mit gleich aussehenden Buchstaben.
create or replace function public.name_gleich(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(normalize(n, nfc) collate "und-x-icu");
$$;
revoke all on function public.name_gleich(text) from public, anon, authenticated;

-- Früher waren nur Kleinbuchstaben erlaubt
alter table public.profile drop constraint if exists profile_benutzername_check;
alter table public.profile drop constraint if exists profile_benutzername_key;
alter table public.profile add constraint profile_benutzername_check check (
  benutzername ~ '^[A-Za-z0-9À-ÖØ-öø-ÿ._+!?#$&*=~-]{3,20}$' and benutzername ~ '[A-Za-z0-9À-ÖØ-öø-ÿ]'
);
create unique index if not exists profile_benutzername_gleich on public.profile (public.name_gleich(benutzername));

-- Ein Paar je Freundschaft (a < b), von = wer angefragt hat
create table if not exists public.freundschaften (
  a        uuid        not null references auth.users (id) on delete cascade,
  b        uuid        not null references auth.users (id) on delete cascade,
  von      uuid        not null,
  status   text        not null default 'angefragt' check (status in ('angefragt', 'freunde')),
  erstellt timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (von = a or von = b)
);
create index if not exists freundschaften_b on public.freundschaften (b);

-- Alles, was man einzeln freigeben kann (die Texte dazu stehen in src/freunde.ts)
create or replace function public.freigabe_arten()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['gewicht', 'verlauf', 'koerper', 'ziele', 'kalorien', 'wochendepot', 'naehrwerte', 'tagebuch',
               'rezepte', 'favoriten', 'sport', 'schritte', 'gesundheit'];
$$;
revoke all on function public.freigabe_arten() from public, anon, authenticated;

-- Was besitzer dem freund zeigt. Fehlt die Zeile oder die Datenart, ist es aus.
create table if not exists public.freigaben (
  besitzer  uuid        not null references auth.users (id) on delete cascade,
  freund    uuid        not null references auth.users (id) on delete cascade,
  arten     text[]      not null default '{}',
  geaendert timestamptz not null default now(),
  primary key (besitzer, freund),
  check (besitzer <> freund)
);

-- Früher gab es drei feste Spalten. Erteilte Freigaben bleiben, wie sie waren:
-- „Tagebuch“ zeigte auch den Sport, der jetzt einen eigenen Schalter hat.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'freigaben' and column_name = 'tagebuch') then
    alter table public.freigaben add column if not exists arten text[] not null default '{}';
    update public.freigaben set arten =
      case when gewicht then array['gewicht'] else '{}' end
      || case when verlauf then array['verlauf'] else '{}' end
      || case when tagebuch then array['tagebuch', 'sport'] else '{}' end;
    alter table public.freigaben drop column gewicht, drop column verlauf, drop column tagebuch;
  end if;
end;
$$;
create index if not exists freigaben_freund on public.freigaben (freund);

-- Fertige Gesundheits-Auswertung einer Person (nur Prozentwerte und Einstufung)
create table if not exists public.berichte (
  user_id uuid        primary key references auth.users (id) on delete cascade,
  inhalt  jsonb       not null check (jsonb_typeof(inhalt) = 'object' and pg_column_size(inhalt) < 20000),
  stand   timestamptz not null default now()
);

-- Posteingang: Freundschaftsanfragen, geteilte Rezepte, Hinweise
create table if not exists public.mitteilungen (
  id       uuid        primary key default gen_random_uuid(),
  an       uuid        not null references auth.users (id) on delete cascade,
  von      uuid        references auth.users (id) on delete set null,
  art      text        not null check (art in ('anfrage', 'angenommen', 'rezept', 'freigabe')),
  inhalt   jsonb       not null default '{}' check (pg_column_size(inhalt) < 70000),
  gelesen  boolean     not null default false,
  erstellt timestamptz not null default now()
);
create index if not exists mitteilungen_an on public.mitteilungen (an, gelesen, erstellt desc);
create index if not exists mitteilungen_von on public.mitteilungen (von, art, erstellt);

-- ---------------------------------------------------------------------------
-- Zugriffsschutz: direkt lesen nur Eigenes, schreiben nur über die Funktionen
-- ---------------------------------------------------------------------------
alter table public.profile enable row level security;
alter table public.freundschaften enable row level security;
alter table public.freigaben enable row level security;
alter table public.mitteilungen enable row level security;
alter table public.berichte enable row level security; -- keine Regel: nur über die Funktionen

revoke all on public.profile, public.freundschaften, public.freigaben, public.mitteilungen, public.berichte from anon, authenticated;
grant select on public.profile, public.freundschaften, public.freigaben, public.mitteilungen to authenticated;
grant delete on public.mitteilungen to authenticated;

drop policy if exists "eigenes Profil lesen" on public.profile;
create policy "eigenes Profil lesen" on public.profile
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "eigene Freundschaften lesen" on public.freundschaften;
create policy "eigene Freundschaften lesen" on public.freundschaften
  for select to authenticated using ((select auth.uid()) in (a, b));

drop policy if exists "eigene Freigaben lesen" on public.freigaben;
create policy "eigene Freigaben lesen" on public.freigaben
  for select to authenticated using ((select auth.uid()) in (besitzer, freund));

drop policy if exists "eigene Mitteilungen lesen" on public.mitteilungen;
create policy "eigene Mitteilungen lesen" on public.mitteilungen
  for select to authenticated using ((select auth.uid()) = an);

drop policy if exists "eigene Mitteilungen löschen" on public.mitteilungen;
create policy "eigene Mitteilungen löschen" on public.mitteilungen
  for delete to authenticated using ((select auth.uid()) = an);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (nicht von außen aufrufbar)
-- ---------------------------------------------------------------------------
create or replace function public.ich()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'nicht angemeldet';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.sind_freunde(x uuid, y uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.freundschaften
    where a = least(x, y) and b = greatest(x, y) and status = 'freunde'
  );
$$;

-- Auswertung löschen, wenn sie niemand mehr sehen darf
create or replace function public.bericht_aufraeumen(wer uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.berichte r
  where r.user_id = wer
    and not exists (select 1 from public.freigaben g where g.besitzer = wer and 'gesundheit' = any (g.arten));
$$;

revoke all on function public.bericht_aufraeumen(uuid) from public, anon, authenticated;
revoke all on function public.neuer_freundescode() from public, anon, authenticated;
revoke all on function public.ich() from public, anon, authenticated;
revoke all on function public.sind_freunde(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profil
-- ---------------------------------------------------------------------------

-- Eigenes Profil holen (legt es beim ersten Mal mit Freundescode an)
create or replace function public.mein_profil()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  p public.profile;
begin
  insert into public.profile (user_id) values (me) on conflict (user_id) do nothing;
  select * into p from public.profile where user_id = me;
  return jsonb_build_object('benutzername', p.benutzername, 'freundescode', p.freundescode);
end;
$$;

create or replace function public.benutzername_setzen(name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  n text := normalize(trim(coalesce(name, '')), nfc);
begin
  if n !~ '^[A-Za-z0-9À-ÖØ-öø-ÿ._+!?#$&*=~-]{3,20}$' or n !~ '[A-Za-z0-9À-ÖØ-öø-ÿ]' then
    raise exception 'Benutzername: 3 bis 20 Zeichen. Buchstaben, Ziffern und . _ - + ! ? # $ & * = ~ sind erlaubt, Leerzeichen und Emojis nicht.';
  end if;
  insert into public.profile (user_id) values (me) on conflict (user_id) do nothing;
  begin
    update public.profile set benutzername = n where user_id = me;
  exception when unique_violation then
    raise exception 'Dieser Benutzername ist schon vergeben.';
  end;
  return public.mein_profil();
end;
$$;

-- ---------------------------------------------------------------------------
-- Freundschaften
-- ---------------------------------------------------------------------------

-- Anfrage per Benutzername oder Freundescode. Ergebnis: 'angefragt' oder 'freunde'
-- (wenn die andere Person dich schon angefragt hatte).
create or replace function public.freund_anfragen(suche text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  s text := trim(coalesce(suche, ''));
  code text := upper(regexp_replace(s, '[^A-Za-z0-9]', '', 'g'));
  ziel uuid;
  f public.freundschaften;
begin
  if not exists (select 1 from public.profile where user_id = me and benutzername is not null) then
    raise exception 'Bitte wähle zuerst einen Benutzernamen.';
  end if;

  select user_id into ziel from public.profile
  where public.name_gleich(benutzername) = public.name_gleich(ltrim(s, '@')) or (char_length(code) = 8 and freundescode = code)
  -- der Code gewinnt, falls jemand einen fremden Code als Namen gewählt hat
  order by (freundescode = code) desc
  limit 1;
  if ziel is null then
    raise exception 'Niemand mit diesem Namen oder Code gefunden.';
  end if;
  if ziel = me then
    raise exception 'Das bist du selbst.';
  end if;

  select * into f from public.freundschaften where a = least(me, ziel) and b = greatest(me, ziel);
  if found then
    if f.status = 'freunde' then
      return 'freunde';
    elsif f.von = me then
      return 'angefragt';
    else
      -- Die andere Person hat dich schon angefragt: damit seid ihr Freunde
      perform public.freund_annehmen(ziel);
      return 'freunde';
    end if;
  end if;

  if (select count(*) from public.freundschaften where von = me and status = 'angefragt') >= 30 then
    raise exception 'Du hast schon viele offene Anfragen. Warte, bis sie beantwortet sind.';
  end if;

  insert into public.freundschaften (a, b, von) values (least(me, ziel), greatest(me, ziel), me)
  on conflict do nothing;
  insert into public.mitteilungen (an, von, art) values (ziel, me, 'anfrage');
  return 'angefragt';
end;
$$;

create or replace function public.freund_annehmen(freund_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
begin
  update public.freundschaften set status = 'freunde'
  where a = least(me, freund_id) and b = greatest(me, freund_id) and status = 'angefragt' and von = freund_id;
  if not found then
    raise exception 'Keine offene Anfrage von dieser Person.';
  end if;
  update public.mitteilungen set gelesen = true where an = me and von = freund_id and art = 'anfrage';
  insert into public.mitteilungen (an, von, art) values (freund_id, me, 'angenommen');
end;
$$;

-- Ablehnen, Anfrage zurückziehen oder Freundschaft beenden. Freigaben in beide
-- Richtungen enden damit sofort.
create or replace function public.freund_entfernen(freund_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
begin
  delete from public.freundschaften where a = least(me, freund_id) and b = greatest(me, freund_id);
  delete from public.freigaben g
  where (g.besitzer = me and g.freund = freund_id) or (g.besitzer = freund_id and g.freund = me);
  perform public.bericht_aufraeumen(me);
  perform public.bericht_aufraeumen(freund_id);
  -- offene Anfrage-Hinweise zwischen euch verschwinden
  delete from public.mitteilungen
  where art in ('anfrage', 'freigabe') and ((an = me and von = freund_id) or (an = freund_id and von = me));
end;
$$;

-- Freunde und offene Anfragen mit Namen und Freigaben in beide Richtungen
create or replace function public.freunde_liste()
returns table (id uuid, benutzername text, status text, seit timestamptz, ich_teile jsonb, ich_sehe jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.ich() as id)
  select o.id,
         p.benutzername,
         case when f.status = 'freunde' then 'freund' when f.von = me.id then 'ausgehend' else 'eingehend' end,
         f.erstellt,
         case when f.status = 'freunde' then (
           select jsonb_object_agg(x, x = any (coalesce(g1.arten, '{}'))) from unnest(public.freigabe_arten()) x) end,
         case when f.status = 'freunde' then (
           select jsonb_object_agg(x, x = any (coalesce(g2.arten, '{}'))) from unnest(public.freigabe_arten()) x) end
  from me
  join public.freundschaften f on me.id in (f.a, f.b)
  cross join lateral (select case when f.a = me.id then f.b else f.a end as id) o
  left join public.profile p on p.user_id = o.id
  left join public.freigaben g1 on g1.besitzer = me.id and g1.freund = o.id
  left join public.freigaben g2 on g2.besitzer = o.id and g2.freund = me.id
  order by 3 desc, 2;
$$;

-- ---------------------------------------------------------------------------
-- Freigaben
-- ---------------------------------------------------------------------------

-- Eine oder mehrere Datenarten für einen Freund an- oder ausschalten.
-- Alle anderen Schalter bleiben, wie sie sind.
create or replace function public.freigaben_schalten(freund_id uuid, teile text[], an boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  alt text[];
  neu text[];
  dazu text[];
begin
  if not public.sind_freunde(me, freund_id) then
    raise exception 'Ihr seid nicht (mehr) befreundet.';
  end if;
  if teile is null or an is null or not teile <@ public.freigabe_arten() then
    raise exception 'Diese Freigabe gibt es nicht.';
  end if;
  insert into public.freigaben (besitzer, freund) values (me, freund_id) on conflict do nothing;
  select g.arten into alt from public.freigaben g where g.besitzer = me and g.freund = freund_id for update;
  select coalesce(array_agg(x), '{}') into neu
  from unnest(public.freigabe_arten()) x
  where case when x = any (teile) then an else x = any (alt) end;
  update public.freigaben g set arten = neu, geaendert = now() where g.besitzer = me and g.freund = freund_id;
  perform public.bericht_aufraeumen(me);

  select coalesce(array_agg(x), '{}') into dazu from unnest(neu) x where not x = any (alt);
  if cardinality(dazu) > 0 then
    -- einen älteren, ungelesenen Hinweis zusammenfassen, damit nichts doppelt erscheint
    with weg as (
      delete from public.mitteilungen m
      where m.an = freund_id and m.von = me and m.art = 'freigabe' and not m.gelesen
      returning m.inhalt
    )
    select array(select distinct x from (
      select unnest(dazu) as x
      union select jsonb_array_elements_text(w.inhalt -> 'neu') from weg w
    ) u where x = any (neu) order by 1) into dazu;
    insert into public.mitteilungen (an, von, art, inhalt) values (freund_id, me, 'freigabe', jsonb_build_object('neu', to_jsonb(dazu)));
  end if;
end;
$$;

-- Für ältere App-Versionen mit nur drei Schaltern. Dort gehörte der Sport zum Tagebuch.
create or replace function public.freigabe_setzen(freund_id uuid, gewicht_an boolean, verlauf_an boolean, tagebuch_an boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  alt text[] := coalesce((select g.arten from public.freigaben g where g.besitzer = me and g.freund = freund_id), '{}');
  an text[] := '{}';
  aus text[] := '{}';
begin
  if coalesce(gewicht_an, false) then an := an || array['gewicht']; else aus := aus || array['gewicht']; end if;
  if coalesce(verlauf_an, false) then an := an || array['verlauf']; else aus := aus || array['verlauf']; end if;
  if coalesce(tagebuch_an, false) and not 'tagebuch' = any (alt) then
    an := an || array['tagebuch', 'sport'];
  elsif not coalesce(tagebuch_an, false) and 'tagebuch' = any (alt) then
    aus := aus || array['tagebuch', 'sport'];
  end if;
  perform public.freigaben_schalten(freund_id, aus, false);
  perform public.freigaben_schalten(freund_id, an, true);
end;
$$;

-- Darf gerade jemand meine Gesundheits-Auswertung sehen? Nur dann rechnet die App sie aus.
create or replace function public.bericht_noetig()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.freigaben g where g.besitzer = public.ich() and 'gesundheit' = any (g.arten));
$$;

-- Eigene Auswertung ablegen (null = löschen)
create or replace function public.bericht_setzen(neu jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
begin
  if neu is null or jsonb_typeof(neu) = 'null' or not public.bericht_noetig() then
    delete from public.berichte where user_id = me;
    return;
  end if;
  insert into public.berichte as r (user_id, inhalt, stand) values (me, neu, now())
  on conflict (user_id) do update set inhalt = excluded.inhalt, stand = now();
end;
$$;

-- Zahl aus einem JSON-Feld, null bei allem anderen
create or replace function public.json_zahl(x jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(x) = 'number' then (x #>> '{}')::numeric end;
$$;
revoke all on function public.json_zahl(jsonb) from public, anon, authenticated;

-- kcal im Wochendepot (Mo–So) am Tag „heute“, nie negativ. Rechnet wie src/depot.ts:
-- 0, sobald ein fertiger Tag der Woche unter 60 % des Ziels liegt (nicht ausgefüllt), von heute zählt nur, was über dem Ziel liegt,
-- und beim Zunehmen gilt umgekehrt, was über dem Ziel gegessen wurde.
create or replace function public.wochendepot(wer uuid, heute date)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  with einst as (
    select (select d.inhalt from public.daten d
            where d.user_id = wer and d.art = 'einstellungen' and d.schluessel = '_' and not d.geloescht) as e
  ),
  tage as (
    select g::date as tag, to_char(g, 'YYYY-MM-DD') as datum
    from generate_series(date_trunc('week', heute::timestamp), heute::timestamp, interval '1 day') g
  ),
  werte as (
    select t.tag,
           coalesce(public.json_zahl(z.inhalt -> 'ziel'), public.json_zahl(einst.e -> 'ziel'), 2000) as ziel,
           case when z.inhalt is null then public.json_zahl(einst.e #> '{profil,plan}') else public.json_zahl(z.inhalt -> 'plan') end as plan,
           (select coalesce(sum(public.json_zahl(d.inhalt -> 'kcal')), 0) from public.daten d
            where d.user_id = wer and d.art = 'sport' and not d.geloescht and d.inhalt ->> 'datum' = t.datum) as sport,
           (select coalesce(sum(public.json_zahl(d.inhalt -> 'kcal')), 0) from public.daten d
            where d.user_id = wer and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' = t.datum) as kcal
    from tage t
    cross join einst
    left join lateral (
      -- Vor dem ersten Abschnitt gilt der erste
      select d.inhalt from public.daten d
      where d.user_id = wer and d.art = 'zielAbschnitte' and not d.geloescht
      order by d.schluessel <= t.datum desc, case when d.schluessel <= t.datum then d.schluessel end desc, d.schluessel
      limit 1
    ) z on true
  )
  select greatest(0, round(
    sum(case when w.tag = heute then least(0, w.ziel + w.sport - w.kcal)
             else w.ziel + w.sport - w.kcal end)
    * case when bool_or(w.tag < heute and w.kcal < w.ziel * 0.6) then 0 else 1 end
    * case when max(w.plan) filter (where w.tag = heute) > 0 then -1 else 1 end))
  from werte w;
$$;
revoke all on function public.wochendepot(uuid, date) from public, anon, authenticated;

-- Was ein Freund mit dir teilt, für die letzten „tage“ Tage (höchstens 365,
-- Tagebuch und Sport höchstens 31). Nur freigegebene Teile sind im Ergebnis.
-- Was dabei absichtlich fehlt:
-- - Ohne Freigabe „gewicht“ enthält der Verlauf nur die Veränderung in kg.
-- - Das Tagebuch enthält Eiweiß, Fett und Kohlenhydrate nur mit „naehrwerte“.
-- - Sport und Sport-Favoriten kommen ohne das Gewicht, mit dem gerechnet wurde.
create or replace function public.freund_daten(freund_id uuid, tage int default 90)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  darf text[];
  heute date := (now() at time zone 'Europe/Berlin')::date;
  ab text := to_char(heute - least(greatest(coalesce(tage, 90), 1), 365), 'YYYY-MM-DD');
  ab_tb text := to_char(heute - least(greatest(coalesce(tage, 90), 1), 31), 'YYYY-MM-DD');
  -- einen Tag Spielraum für andere Zeitzonen
  bis text := to_char(heute + 1, 'YYYY-MM-DD');
  -- Lebensmittel aus den öffentlichen Datenbanken; eigene ids gehen niemanden etwas an
  offen constant text := '^(p|bls|liste|off):';
  einst jsonb;
  prof jsonb;
  -- Zeitabschnitt des Tagesziels, der heute gilt
  jetzt jsonb;
  erg jsonb := '{}';
  reihe jsonb;
  start numeric;
  jahr numeric;
begin
  if not public.sind_freunde(me, freund_id) then
    raise exception 'Ihr seid nicht (mehr) befreundet.';
  end if;
  select f.arten into darf from public.freigaben f where f.besitzer = freund_id and f.freund = me;
  if darf is null or cardinality(darf) = 0 then
    return erg;
  end if;

  if darf && array['ziele', 'koerper', 'kalorien', 'tagebuch'] then
    select d.inhalt into einst from public.daten d
    where d.user_id = freund_id and d.art = 'einstellungen' and d.schluessel = '_' and not d.geloescht;
    prof := einst -> 'profil';
    -- Vor dem ersten Abschnitt gilt der erste
    select d.inhalt into jetzt from public.daten d
    where d.user_id = freund_id and d.art = 'zielAbschnitte' and not d.geloescht
    order by d.schluessel <= to_char(heute, 'YYYY-MM-DD') desc,
             case when d.schluessel <= to_char(heute, 'YYYY-MM-DD') then d.schluessel end desc, d.schluessel
    limit 1;
  end if;

  if 'gewicht' = any (darf) then
    select jsonb_build_object('datum', d.schluessel, 'kg', d.inhalt) into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
    order by d.schluessel desc limit 1;
    erg := erg || jsonb_build_object('gewicht', reihe);
  end if;

  if 'verlauf' = any (darf) then
    select public.json_zahl(d.inhalt) into start
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
      and d.schluessel >= ab
    order by d.schluessel limit 1;
    select coalesce(jsonb_agg(jsonb_build_array(d.schluessel,
             case when 'gewicht' = any (darf) then public.json_zahl(d.inhalt)
                  else round(public.json_zahl(d.inhalt) - start, 2) end)
             order by d.schluessel), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
      and d.schluessel >= ab;
    erg := erg || jsonb_build_object('verlauf', reihe, 'verlauf_relativ', not 'gewicht' = any (darf));
  end if;

  if 'koerper' = any (darf) then
    jahr := coalesce(nullif(public.json_zahl(prof -> 'geburtsjahr'), 0), public.json_zahl(einst #> '{gesundheit,geburtsjahr}'));
    erg := erg || jsonb_build_object('koerper', jsonb_build_object(
      'geschlecht', coalesce(prof ->> 'geschlecht', einst #>> '{gesundheit,geschlecht}'),
      'alter', case when jahr > 1900 then extract(year from heute) - jahr end,
      'groesse', nullif(public.json_zahl(prof -> 'groesse'), 0),
      'kfa', nullif(public.json_zahl(prof -> 'kfa'), 0)));
  end if;

  if 'ziele' = any (darf) then
    erg := erg || jsonb_build_object('ziele', jsonb_build_object(
      'plan', coalesce(public.json_zahl(jetzt -> 'plan'), public.json_zahl(prof -> 'plan')),
      'zielgewicht', nullif(public.json_zahl(prof -> 'zielgewicht'), 0)));
  end if;

  -- Tagesziel in kcal: gehört zu allem, was kcal zeigt
  if darf && array['ziele', 'kalorien', 'tagebuch'] then
    erg := erg || jsonb_build_object('ziel', coalesce(public.json_zahl(jetzt -> 'ziel'), public.json_zahl(einst -> 'ziel')));
    -- Ziel je Zeitabschnitt, damit frühere Tage mit ihrem damaligen Ziel zählen. Nur bis heute:
    -- Geplantes geht niemanden etwas an. Was vor dem Zeitraum begann, bekommt dessen ersten Tag.
    select jsonb_agg(jsonb_build_array(t.ab, t.kcal) order by t.ab) into reihe
    from (
      select distinct on (greatest(d.schluessel, ab)) greatest(d.schluessel, ab) as ab, public.json_zahl(d.inhalt -> 'ziel') as kcal
      from public.daten d
      where d.user_id = freund_id and d.art = 'zielAbschnitte' and not d.geloescht
        and d.schluessel <= to_char(heute, 'YYYY-MM-DD')
      order by greatest(d.schluessel, ab), d.schluessel desc
    ) t;
    if reihe is not null then
      erg := erg || jsonb_build_object('ziel_verlauf', reihe);
    end if;
  end if;

  if 'kalorien' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_array(t.datum, t.kcal) order by t.datum), '[]') into reihe
    from (
      select d.inhalt ->> 'datum' as datum, round(sum(public.json_zahl(d.inhalt -> 'kcal'))) as kcal
      from public.daten d
      where d.user_id = freund_id and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' between ab and bis
      group by 1
    ) t;
    erg := erg || jsonb_build_object('kalorien', reihe);
  end if;

  if 'wochendepot' = any (darf) then
    erg := erg || jsonb_build_object('wochendepot', public.wochendepot(freund_id, heute));
  end if;

  if 'naehrwerte' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_array(t.datum, t.e, t.f, t.kh) order by t.datum), '[]') into reihe
    from (
      select d.inhalt ->> 'datum' as datum,
             round(coalesce(sum(public.json_zahl(d.inhalt -> 'e')), 0), 1) as e,
             round(coalesce(sum(public.json_zahl(d.inhalt -> 'f')), 0), 1) as f,
             round(coalesce(sum(public.json_zahl(d.inhalt -> 'kh')), 0), 1) as kh
      from public.daten d
      where d.user_id = freund_id and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' between ab and bis
      group by 1
    ) t;
    erg := erg || jsonb_build_object('naehrwerte', reihe);
  end if;

  if 'tagebuch' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_object(
             'datum', d.inhalt ->> 'datum', 'mahlzeit', d.inhalt ->> 'mahlzeit', 'name', d.inhalt ->> 'name',
             'menge', d.inhalt ->> 'menge', 'kcal', d.inhalt -> 'kcal', 'zeit', d.inhalt -> 'zeit')
             || case when 'naehrwerte' = any (darf)
                     then jsonb_build_object('e', d.inhalt -> 'e', 'f', d.inhalt -> 'f', 'kh', d.inhalt -> 'kh')
                     else '{}' end), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' >= ab_tb;
    erg := erg || jsonb_build_object('tagebuch', reihe);

    -- Namen eigener oder umbenannter Mahlzeiten, aber nur die in diesen Tagen benutzten
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', m.schluessel, 'name', m.inhalt ->> 'name', 'pos', public.json_zahl(m.inhalt -> 'pos'))), '[]')
      into reihe
    from public.daten m
    where m.user_id = freund_id and m.art = 'mahlzeiten' and not m.geloescht
      and m.schluessel in (
        select d.inhalt ->> 'mahlzeit' from public.daten d
        where d.user_id = freund_id and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' >= ab_tb);
    erg := erg || jsonb_build_object('mahlzeiten', reihe);
  end if;

  if 'sport' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_object('datum', d.inhalt ->> 'datum', 'name', d.inhalt ->> 'name',
             'details', d.inhalt ->> 'details', 'kcal', d.inhalt -> 'kcal',
             'minuten', d.inhalt -> 'minuten', 'km', d.inhalt -> 'km')), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'sport' and not d.geloescht and d.inhalt ->> 'datum' >= ab_tb;
    erg := erg || jsonb_build_object('sport', reihe);
  end if;

  if 'schritte' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_array(d.schluessel, public.json_zahl(d.inhalt)) order by d.schluessel), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'schritte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
      and d.schluessel between ab and bis;
    erg := erg || jsonb_build_object('schritte', reihe);
  end if;

  if 'rezepte' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_object(
             'name', r.inhalt ->> 'name',
             'einheiten', r.inhalt -> 'einheiten',
             'portionen', r.inhalt #> '{rezept,portionen}',
             'zutaten', (select jsonb_agg(z - 'lmId') from jsonb_array_elements(r.inhalt #> '{rezept,zutaten}') z
                         where jsonb_typeof(z) = 'object'))
             order by lower(r.inhalt ->> 'name')), '[]')
      into reihe
    from (
      select d.inhalt from public.daten d
      where d.user_id = freund_id and d.art = 'lebensmittel' and not d.geloescht and d.inhalt ->> 'quelle' = 'rezept'
        and jsonb_typeof(d.inhalt #> '{rezept,zutaten}') = 'array'
      order by d.geaendert desc limit 200
    ) r;
    erg := erg || jsonb_build_object('rezepte', reihe);
  end if;

  if 'favoriten' = any (darf) then
    select coalesce(jsonb_agg(jsonb_build_object(
             'name', r.inhalt ->> 'name',
             'mahlzeit', r.inhalt ->> 'mahlzeit',
             'teile', (select jsonb_agg(case when t ->> 'lmId' ~ offen then t else t - 'lmId' end)
                       from jsonb_array_elements(r.inhalt -> 'teile') t where jsonb_typeof(t) = 'object'))
             order by lower(r.inhalt ->> 'name')), '[]')
      into reihe
    from (
      select d.inhalt from public.daten d
      where d.user_id = freund_id and d.art = 'gruppen' and not d.geloescht and jsonb_typeof(d.inhalt -> 'teile') = 'array'
      order by d.geaendert desc limit 100
    ) r;
    erg := erg || jsonb_build_object('favoriten', reihe);

    select coalesce(jsonb_agg(r.inhalt - array['id', 'kg', 'genutzt', 'zuletzt'] order by lower(r.inhalt ->> 'name')), '[]')
      into reihe
    from (
      select d.inhalt from public.daten d
      where d.user_id = freund_id and d.art = 'sportFavoriten' and not d.geloescht and jsonb_typeof(d.inhalt) = 'object'
      order by d.geaendert desc limit 100
    ) r;
    erg := erg || jsonb_build_object('sport_favoriten', reihe);
  end if;

  if 'gesundheit' = any (darf) then
    select r.inhalt || jsonb_build_object('stand', r.stand) into reihe
    from public.berichte r where r.user_id = freund_id;
    erg := erg || jsonb_build_object('gesundheit', reihe);
  end if;

  return erg;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rezepte schicken und Posteingang
-- ---------------------------------------------------------------------------

-- code = derselbe Rezept-Code wie im Teilen-Link (#rezept=…)
create or replace function public.rezept_senden(an_id uuid, name text, code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
begin
  if not public.sind_freunde(me, an_id) then
    raise exception 'Ihr seid nicht (mehr) befreundet.';
  end if;
  if code is null or code !~ '^[zj][A-Za-z0-9_-]+$' or char_length(code) not between 5 and 60000 or char_length(coalesce(trim(name), '')) not between 1 and 120 then
    raise exception 'Das Rezept ist zu groß oder beschädigt.';
  end if;
  if (select count(*) from public.mitteilungen m
      where m.von = me and m.art = 'rezept' and m.erstellt > now() - interval '1 day') >= 100 then
    raise exception 'Heute wurden schon sehr viele Rezepte verschickt. Bitte morgen weiter.';
  end if;
  insert into public.mitteilungen (an, von, art, inhalt)
  values (an_id, me, 'rezept', jsonb_build_object('name', trim(name), 'code', code));
end;
$$;

-- Posteingang mit Absendernamen (neueste zuerst)
create or replace function public.posteingang()
returns table (id uuid, von uuid, von_name text, art text, inhalt jsonb, gelesen boolean, erstellt timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.von, p.benutzername, m.art, m.inhalt, m.gelesen, m.erstellt
  from public.mitteilungen m
  left join public.profile p on p.user_id = m.von
  where m.an = public.ich()
  order by m.erstellt desc
  limit 200;
$$;

-- Als gelesen markieren (ids = null: alle). Räumt alte gelesene Hinweise auf.
create or replace function public.mitteilungen_gelesen(ids uuid[] default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
begin
  update public.mitteilungen set gelesen = true
  where an = me and not gelesen and (ids is null or id = any (ids));
  delete from public.mitteilungen where an = me and gelesen and erstellt < now() - interval '180 days';
end;
$$;

-- Anzahl ungelesener Mitteilungen für das Zähler-Badge
create or replace function public.ungelesen()
returns int
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::int from public.mitteilungen where an = (select auth.uid()) and not gelesen;
$$;

-- ---------------------------------------------------------------------------
-- Rechte: nur angemeldete Konten
-- ---------------------------------------------------------------------------
revoke all on function public.mein_profil() from public, anon;
revoke all on function public.benutzername_setzen(text) from public, anon;
revoke all on function public.freund_anfragen(text) from public, anon;
revoke all on function public.freund_annehmen(uuid) from public, anon;
revoke all on function public.freund_entfernen(uuid) from public, anon;
revoke all on function public.freunde_liste() from public, anon;
revoke all on function public.freigabe_setzen(uuid, boolean, boolean, boolean) from public, anon;
revoke all on function public.freigaben_schalten(uuid, text[], boolean) from public, anon;
revoke all on function public.bericht_noetig() from public, anon;
revoke all on function public.bericht_setzen(jsonb) from public, anon;
revoke all on function public.freund_daten(uuid, int) from public, anon;
revoke all on function public.rezept_senden(uuid, text, text) from public, anon;
revoke all on function public.posteingang() from public, anon;
revoke all on function public.mitteilungen_gelesen(uuid[]) from public, anon;
revoke all on function public.ungelesen() from public, anon;

grant execute on function public.mein_profil() to authenticated;
grant execute on function public.benutzername_setzen(text) to authenticated;
grant execute on function public.freund_anfragen(text) to authenticated;
grant execute on function public.freund_annehmen(uuid) to authenticated;
grant execute on function public.freund_entfernen(uuid) to authenticated;
grant execute on function public.freunde_liste() to authenticated;
grant execute on function public.freigabe_setzen(uuid, boolean, boolean, boolean) to authenticated;
grant execute on function public.freigaben_schalten(uuid, text[], boolean) to authenticated;
grant execute on function public.bericht_noetig() to authenticated;
grant execute on function public.bericht_setzen(jsonb) to authenticated;
grant execute on function public.freund_daten(uuid, int) to authenticated;
grant execute on function public.rezept_senden(uuid, text, text) to authenticated;
grant execute on function public.posteingang() to authenticated;
grant execute on function public.mitteilungen_gelesen(uuid[]) to authenticated;
grant execute on function public.ungelesen() to authenticated;
