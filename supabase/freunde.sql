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

-- Was besitzer dem freund zeigt. Fehlt die Zeile, ist alles aus.
create table if not exists public.freigaben (
  besitzer  uuid        not null references auth.users (id) on delete cascade,
  freund    uuid        not null references auth.users (id) on delete cascade,
  gewicht   boolean     not null default false,
  verlauf   boolean     not null default false,
  tagebuch  boolean     not null default false,
  geaendert timestamptz not null default now(),
  primary key (besitzer, freund),
  check (besitzer <> freund)
);
create index if not exists freigaben_freund on public.freigaben (freund);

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

revoke all on public.profile, public.freundschaften, public.freigaben, public.mitteilungen from anon, authenticated;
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
         case when f.status = 'freunde' then jsonb_build_object(
           'gewicht', coalesce(g1.gewicht, false), 'verlauf', coalesce(g1.verlauf, false), 'tagebuch', coalesce(g1.tagebuch, false)) end,
         case when f.status = 'freunde' then jsonb_build_object(
           'gewicht', coalesce(g2.gewicht, false), 'verlauf', coalesce(g2.verlauf, false), 'tagebuch', coalesce(g2.tagebuch, false)) end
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
create or replace function public.freigabe_setzen(freund_id uuid, gewicht_an boolean, verlauf_an boolean, tagebuch_an boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  alt public.freigaben;
  neu_an text[] := '{}';
begin
  if not public.sind_freunde(me, freund_id) then
    raise exception 'Ihr seid nicht (mehr) befreundet.';
  end if;
  select * into alt from public.freigaben g where g.besitzer = me and g.freund = freund_id;
  insert into public.freigaben as g (besitzer, freund, gewicht, verlauf, tagebuch, geaendert)
  values (me, freund_id, coalesce(gewicht_an, false), coalesce(verlauf_an, false), coalesce(tagebuch_an, false), now())
  on conflict (besitzer, freund) do update
    set gewicht = excluded.gewicht, verlauf = excluded.verlauf, tagebuch = excluded.tagebuch, geaendert = now();

  if gewicht_an and not coalesce(alt.gewicht, false) then neu_an := array_append(neu_an, 'gewicht'); end if;
  if verlauf_an and not coalesce(alt.verlauf, false) then neu_an := array_append(neu_an, 'verlauf'); end if;
  if tagebuch_an and not coalesce(alt.tagebuch, false) then neu_an := array_append(neu_an, 'tagebuch'); end if;
  if cardinality(neu_an) > 0 then
    -- einen älteren, ungelesenen Hinweis zusammenfassen, damit nichts doppelt erscheint
    with weg as (
      delete from public.mitteilungen m
      where m.an = freund_id and m.von = me and m.art = 'freigabe' and not m.gelesen
      returning m.inhalt
    )
    select array(select distinct x from (
      select unnest(neu_an) as x
      union select jsonb_array_elements_text(w.inhalt -> 'neu') from weg w
    ) u order by 1) into neu_an;
    insert into public.mitteilungen (an, von, art, inhalt) values (freund_id, me, 'freigabe', jsonb_build_object('neu', to_jsonb(neu_an)));
  end if;
end;
$$;

-- Was ein Freund mit dir teilt, für die letzten „tage“ Tage (höchstens 365).
-- Nur freigegebene Teile sind im Ergebnis. Ohne Freigabe „gewicht“ enthält der
-- Verlauf nur die Veränderung (kg seit dem ersten Wert), nicht das Gewicht.
create or replace function public.freund_daten(freund_id uuid, tage int default 90)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := public.ich();
  g public.freigaben;
  ab text := to_char((now() at time zone 'Europe/Berlin')::date - least(greatest(coalesce(tage, 90), 1), 365), 'YYYY-MM-DD');
  ab_tb text := to_char((now() at time zone 'Europe/Berlin')::date - least(greatest(coalesce(tage, 90), 1), 31), 'YYYY-MM-DD');
  erg jsonb := '{}';
  reihe jsonb;
  start real;
begin
  if not public.sind_freunde(me, freund_id) then
    raise exception 'Ihr seid nicht (mehr) befreundet.';
  end if;
  select * into g from public.freigaben f where f.besitzer = freund_id and f.freund = me;
  if not found then
    return erg;
  end if;

  if g.gewicht then
    select jsonb_build_object('datum', d.schluessel, 'kg', d.inhalt) into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
    order by d.schluessel desc limit 1;
    erg := erg || jsonb_build_object('gewicht', reihe);
  end if;

  if g.verlauf then
    select (d.inhalt)::text::real into start
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
      and d.schluessel >= ab
    order by d.schluessel limit 1;
    select coalesce(jsonb_agg(jsonb_build_array(d.schluessel,
             case when g.gewicht then (d.inhalt)::text::real
                  else round(((d.inhalt)::text::real - start)::numeric, 1)::real end)
             order by d.schluessel), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'gewichte' and not d.geloescht and jsonb_typeof(d.inhalt) = 'number'
      and d.schluessel >= ab;
    erg := erg || jsonb_build_object('verlauf', reihe, 'verlauf_relativ', not g.gewicht);
  end if;

  if g.tagebuch then
    select coalesce(jsonb_agg(jsonb_build_object(
             'datum', d.inhalt ->> 'datum', 'mahlzeit', d.inhalt ->> 'mahlzeit', 'name', d.inhalt ->> 'name',
             'menge', d.inhalt ->> 'menge', 'kcal', d.inhalt -> 'kcal', 'e', d.inhalt -> 'e', 'f', d.inhalt -> 'f',
             'kh', d.inhalt -> 'kh', 'zeit', d.inhalt -> 'zeit')), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'eintraege' and not d.geloescht and d.inhalt ->> 'datum' >= ab_tb;
    erg := erg || jsonb_build_object('tagebuch', reihe);

    select coalesce(jsonb_agg(jsonb_build_object('datum', d.inhalt ->> 'datum', 'name', d.inhalt ->> 'name',
             'details', d.inhalt ->> 'details', 'kcal', d.inhalt -> 'kcal')), '[]')
      into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'sport' and not d.geloescht and d.inhalt ->> 'datum' >= ab_tb;
    erg := erg || jsonb_build_object('sport', reihe);

    select d.inhalt -> 'ziel' into reihe
    from public.daten d
    where d.user_id = freund_id and d.art = 'einstellungen' and d.schluessel = '_' and not d.geloescht;
    erg := erg || jsonb_build_object('ziel', reihe);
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
grant execute on function public.freund_daten(uuid, int) to authenticated;
grant execute on function public.rezept_senden(uuid, text, text) to authenticated;
grant execute on function public.posteingang() to authenticated;
grant execute on function public.mitteilungen_gelesen(uuid[]) to authenticated;
grant execute on function public.ungelesen() to authenticated;
