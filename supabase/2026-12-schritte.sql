-- Nodoka: Schritte vom Handy empfangen (iPhone-Kurzbefehl oder Android-App „HC Webhook“)
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken,
-- NACH schema.sql und freunde.sql. Darf mehrfach laufen.
--
-- Eine Web-App darf Apple Health und Health Connect nicht lesen. Deshalb schickt das
-- Handy die Schritte selbst hierher, ohne Anmeldung, aber mit einem geheimen Code, den
-- die App je Konto erzeugt. Mit dem Code kann man nur Schritte der letzten Tage
-- eintragen und nichts lesen. Ein neuer Code macht den alten ungültig.
--
-- Gespeichert wird in der Tabelle daten (art 'schritte', ein Datensatz je Tag, wie beim
-- Gewicht). Der normale Abgleich bringt die Werte in die App.

create table if not exists public.schritte_verbindungen (
  user_id  uuid        primary key references auth.users (id) on delete cascade,
  code     text        not null unique,
  erstellt timestamptz not null default now(),
  -- letzte Übertragung und was dabei herauskam (die App zeigt beides an)
  zuletzt  timestamptz,
  meldung  text,
  ok       boolean
);
alter table public.schritte_verbindungen enable row level security; -- keine Regel: nur über die Funktionen
revoke all on public.schritte_verbindungen from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (nicht von außen aufrufbar)
-- ---------------------------------------------------------------------------

-- Datum aus dem Text des Handys. Kurzbefehle schreibt je nach Einstellung
-- „2026-12-24T00:00:00+01:00“, „24.12.2026, 00:00“ oder „24. Dez. 2026 um 00:00“.
create or replace function public.schritte_datum(t text)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  m text[];
  monat int;
begin
  if t ~ '^\s*\d{4}-\d{2}-\d{2}T[\d:.]+Z' then
    return (trim(t)::timestamptz at time zone 'Europe/Berlin')::date;
  end if;
  m := regexp_match(t, '(\d{4})-(\d{2})-(\d{2})');
  if m is not null then
    return make_date(m[1]::int, m[2]::int, m[3]::int);
  end if;
  m := regexp_match(t, '(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}|\d{2})');
  if m is not null then
    return make_date(case when length(m[3]) = 2 then 2000 else 0 end + m[3]::int, m[2]::int, m[1]::int);
  end if;
  m := regexp_match(t, '(\d{1,2})\.?\s+([[:alpha:]]{3})[[:alpha:]]*\.?,?\s+(\d{4})');
  if m is null then
    -- englisch: „Dec 24, 2026“
    m := regexp_match(t, '([[:alpha:]]{3})[[:alpha:]]*\.?\s+(\d{1,2}),?\s+(\d{4})');
    m := array[m[2], m[1], m[3]];
  end if;
  monat := case lower(m[2])
    when 'jan' then 1 when 'feb' then 2 when 'mär' then 3 when 'mrz' then 3 when 'mar' then 3 when 'apr' then 4
    when 'mai' then 5 when 'may' then 5 when 'jun' then 6 when 'jul' then 7 when 'aug' then 8 when 'sep' then 9
    when 'okt' then 10 when 'oct' then 10 when 'nov' then 11 when 'dez' then 12 when 'dec' then 12 end;
  return make_date(m[3]::int, monat, m[1]::int); -- null, wenn nichts erkannt wurde
exception when others then
  return null; -- z. B. 31.02.
end;
$$;

-- Zahl aus dem Text des Handys: „8123“, „8.123“, „8123,4“, „8.123 Schritte“
create or replace function public.schritte_zahl(t text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  z text := substring(replace(replace(t, chr(160), ''), chr(8239), '') from '\d[\d.,]*');
begin
  if z ~ '^\d{1,3}([.,]\d{3})+$' then
    return regexp_replace(z, '[.,]', '', 'g')::numeric;
  end if;
  return replace(z, ',', '.')::numeric;
exception when others then
  return null;
end;
$$;

-- Tageswerte { "JJJJ-MM-TT": Schritte } speichern. Gibt die Anzahl der Tage zurück.
create or replace function public.schritte_speichern(wer uuid, tage jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  heute date := (now() at time zone 'Europe/Berlin')::date;
  jetzt bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  n int;
begin
  -- Nur die letzten Tage, damit ein verlorener Code nicht alles überschreiben kann.
  -- Einen Tag Spielraum nach vorn für andere Zeitzonen.
  select count(*) into n from jsonb_each_text(tage) t
  where t.key::date between heute - 10 and heute + 1 and t.value::numeric between 0 and 200000;

  insert into public.daten as d (user_id, art, schluessel, inhalt, geaendert, geloescht, aktualisiert)
  select wer, 'schritte', t.key, to_jsonb(round(t.value::numeric)), jetzt, false, clock_timestamp()
  from jsonb_each_text(tage) t
  where t.key::date between heute - 10 and heute + 1 and t.value::numeric between 0 and 200000
  on conflict (user_id, art, schluessel) do update
    set inhalt = excluded.inhalt,
        geaendert = greatest(excluded.geaendert, d.geaendert + 1),
        geloescht = false,
        aktualisiert = clock_timestamp()
    where d.geloescht or d.inhalt is distinct from excluded.inhalt;
  return n;
end;
$$;

-- Speichern, Ergebnis für die Anzeige in der App merken und als Text zurückgeben
create or replace function public.schritte_abschliessen(wer uuid, tage jsonb, fehler text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := 0;
  m text := fehler;
begin
  if m is null then
    begin
      n := public.schritte_speichern(wer, tage);
      if n = 0 then
        m := 'Es kamen keine Schritte aus den letzten Tagen an.';
      end if;
    exception when sqlstate 'NK001' then
      m := 'Dein Speicherplatz im Konto ist voll.';
    end;
  end if;
  update public.schritte_verbindungen
  set zuletzt = now(), ok = m is null,
      meldung = coalesce(m, case when n = 1 then '1 Tag übertragen' else n || ' Tage übertragen' end)
  where user_id = wer
  returning meldung into m;
  return m;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aufrufe vom Handy (ohne Anmeldung, nur mit Code)
-- ---------------------------------------------------------------------------

-- iPhone-Kurzbefehl. schritte und tage haben je Tag eine Zeile (Aktion „Health-Messungen
-- suchen“, gruppiert nach Tag). Ohne tage ist schritte die Zahl von heute.
create or replace function public.schritte_melden(code text, schritte text, tage text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  wer uuid;
  werte text[];
  daten text[];
  summen jsonb;
begin
  select v.user_id into wer from public.schritte_verbindungen v where v.code = lower(trim(schritte_melden.code));
  if wer is null then
    raise exception 'Der Code stimmt nicht. Den aktuellen findest du in Nodoka unter Konto → Schritte vom Handy.';
  end if;
  if length(schritte) > 60000 or length(tage) > 60000 then
    return public.schritte_abschliessen(wer, null, 'Es kamen zu viele Werte an. Bitte im Kurzbefehl nach Tag gruppieren.');
  end if;
  werte := array(select x from regexp_split_to_table(coalesce(schritte, ''), '\n') with ordinality r(x, nr) where x ~ '\S' order by nr);
  daten := array(select x from regexp_split_to_table(coalesce(tage, ''), '\n') with ordinality r(x, nr) where x ~ '\S' order by nr);

  if cardinality(werte) = 0 then
    return public.schritte_abschliessen(wer, null, 'Es kamen keine Schritte an. Darf Kurzbefehle deine Schritte in Health lesen?');
  end if;
  if cardinality(daten) = 0 and cardinality(werte) = 1 then
    daten := array[to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM-DD')];
  end if;
  if cardinality(daten) <> cardinality(werte) then
    return public.schritte_abschliessen(wer, null, 'Die Anzahl der Tage und der Schritte passt nicht zusammen.');
  end if;
  if exists (select 1 from unnest(daten) x where public.schritte_datum(x) is null) then
    return public.schritte_abschliessen(wer, null, 'Das Datum wurde nicht erkannt: ' || left(daten[1], 40));
  end if;
  if exists (select 1 from unnest(werte) x where public.schritte_zahl(x) is null) then
    return public.schritte_abschliessen(wer, null, 'Die Schrittzahl wurde nicht erkannt: ' || left(werte[1], 40));
  end if;

  -- „in den letzten 3 Tagen“ beginnt mitten am Tag: Der älteste Tag ist unvollständig und zählt nicht
  select jsonb_object_agg(t.tag, t.summe) into summen
  from (
    select public.schritte_datum(d) as tag, sum(public.schritte_zahl(w)) as summe,
           min(public.schritte_datum(d)) over () as erster, count(*) over () as anzahl
    from unnest(daten, werte) as z(d, w)
    group by public.schritte_datum(d)
  ) t
  where t.anzahl = 1 or t.tag > t.erster;
  return public.schritte_abschliessen(wer, summen, null);
end;
$$;

-- Android-App „HC Webhook“ (https://github.com/mcnaveen/health-connect-webhook).
-- Sie schickt ihr eigenes JSON-Format; der Code steht im Header x-nodoka-code.
-- Der namenlose Parameter ist nötig, damit Supabase den ganzen Inhalt übergibt.
create or replace function public.schritte_health_connect(jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  wer uuid;
  summen jsonb;
  n int;
  doppelt boolean;
begin
  select v.user_id into wer from public.schritte_verbindungen v
  where v.code = lower(trim(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-nodoka-code'));
  if wer is null then
    raise exception 'Der Code im Header x-nodoka-code fehlt oder stimmt nicht. Den aktuellen findest du in Nodoka unter Konto → Schritte vom Handy.';
  end if;
  if jsonb_typeof($1 -> 'steps') is distinct from 'array' then
    -- Testnachricht oder seit der letzten Übertragung keine neuen Schritte
    return 'Verbindung klappt, es waren keine Schritte dabei.';
  end if;

  -- Tagessummen beginnen um Mitternacht. Der älteste Tag im Zeitfenster der App beginnt
  -- später, ist also unvollständig und zählt nicht.
  select jsonb_object_agg(t.tag, t.schritte), count(*), count(*) <> count(distinct t.tag)
    into summen, n, doppelt
  from (
    select case when s ->> 'start_time' like '%Z'
                then (s ->> 'start_time')::timestamptz at time zone 'Europe/Berlin'
                else left(s ->> 'start_time', 19)::timestamp end as beginn,
           public.json_zahl(s -> 'count') as schritte,
           public.schritte_datum(s ->> 'start_time') as tag
    from jsonb_array_elements($1 -> 'steps') s
  ) t
  where t.beginn::time = '00:00' and t.schritte is not null;
  if n = 0 and jsonb_array_length($1 -> 'steps') = 1 then
    return 'Nur ein unvollständiger Tag dabei, nichts gespeichert.';
  end if;
  if n = 0 or doppelt then
    return public.schritte_abschliessen(wer, null, 'Bitte in HC Webhook bei Schritte die Auflösung „Täglich“ einstellen.');
  end if;
  return public.schritte_abschliessen(wer, summen, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- Aufrufe aus der App (angemeldet, nur das eigene Konto)
-- ---------------------------------------------------------------------------

-- Eigene Verbindung oder null
create or replace function public.schritte_verbindung()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('code', v.code, 'zuletzt', v.zuletzt, 'meldung', v.meldung, 'ok', v.ok)
  from public.schritte_verbindungen v where v.user_id = auth.uid();
$$;

-- Verbindung anlegen oder den Code erneuern (der alte gilt dann nicht mehr)
create or replace function public.schritte_verbinden()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'nicht angemeldet';
  end if;
  insert into public.schritte_verbindungen (user_id, code) values (auth.uid(), replace(gen_random_uuid()::text, '-', ''))
  on conflict (user_id) do update
    set code = excluded.code, erstellt = now(), zuletzt = null, meldung = null, ok = null;
  return public.schritte_verbindung();
end;
$$;

create or replace function public.schritte_trennen()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.schritte_verbindungen where user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Rechte
-- ---------------------------------------------------------------------------
revoke all on function public.schritte_datum(text) from public, anon, authenticated;
revoke all on function public.schritte_zahl(text) from public, anon, authenticated;
revoke all on function public.schritte_speichern(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.schritte_abschliessen(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.schritte_verbindung() from public, anon;
revoke all on function public.schritte_verbinden() from public, anon;
revoke all on function public.schritte_trennen() from public, anon;
grant execute on function public.schritte_verbindung() to authenticated;
grant execute on function public.schritte_verbinden() to authenticated;
grant execute on function public.schritte_trennen() to authenticated;
-- Das Handy meldet sich nicht an, der Code ist der Schutz
grant execute on function public.schritte_melden(text, text, text) to anon, authenticated;
grant execute on function public.schritte_health_connect(jsonb) to anon, authenticated;
