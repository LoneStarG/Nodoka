-- Test der Schritte-Übertragung (2026-12-schritte.sql) mit einem leeren lokalen PostgreSQL:
--   createdb kcal_test
--   psql -d kcal_test -f supabase/tests/supabase_nachbau.sql -f supabase/schema.sql -f supabase/freunde.sql -f supabase/2026-12-speicherlimit.sql
--   psql -d kcal_test -At -f supabase/tests/schritte_test.sql
-- Spielt die Datei selbst ein. Bricht beim ersten Fehler ab; am Ende steht "TEST OK".
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set time zone 'UTC'; -- wie Supabase

\ir ../2026-12-schritte.sql
\ir ../2026-12-schritte.sql

create function pg_temp.pruefe(was text, ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FEHLGESCHLAGEN: %', was; end if; end $$;
create function pg_temp.fehler(sqltext text) returns text language plpgsql as $$
begin execute sqltext; return 'KEIN FEHLER'; exception when others then return sqlerrm; end $$;
create function pg_temp.ich(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
-- Tag vor n Tagen, deutsche Zeit
create function pg_temp.t(n int) returns date language sql as $$ select (now() at time zone 'Europe/Berlin')::date - n $$;
create function pg_temp.wert(u text, n int) returns text language sql security definer as $$
  select inhalt #>> '{}' from public.daten where user_id = u::uuid and art = 'schritte' and schluessel = pg_temp.t(n)::text and not geloescht $$;

-- Datum und Zahl in allen Schreibweisen
select pg_temp.pruefe('Datum ' || x, public.schritte_datum(x) = '2026-12-04') from unnest(array[
  '2026-12-04T00:00:00+01:00', '2026-12-03T23:00:00Z', '2026-12-04', '04.12.2026, 00:00', '4.12.26', '4. Dez. 2026 um 00:00',
  '4. Dezember 2026', 'Dec 4, 2026 at 12:00 AM', '4 Dec 2026']) x;
select pg_temp.pruefe('Datum März', public.schritte_datum('4. März 2026') = '2026-03-04' and public.schritte_datum('4. Mrz. 2026') = '2026-03-04');
select pg_temp.pruefe('kein Datum ' || x, public.schritte_datum(x) is null) from unnest(array['', 'gestern', '31.02.2026', '8123']) x;
select pg_temp.pruefe('Zahl ' || x, round(public.schritte_zahl(x)) = 8123) from unnest(array[
  '8123', '8.123', '8,123', '8123,4', '8123.4', '8.123 Schritte', '8123 count']) x;
select pg_temp.pruefe('Zahl klein', public.schritte_zahl('12') = 12 and public.schritte_zahl('keine') is null);

-- Verbindung anlegen
set role authenticated;
select pg_temp.ich(:'A');
select pg_temp.pruefe('anfangs keine', public.schritte_verbindung() is null);
select public.schritte_verbinden() ->> 'code' as alt \gset
select public.schritte_verbinden() ->> 'code' as code \gset
select pg_temp.pruefe('neuer Code', :'alt' <> :'code' and length(:'code') = 32);
select pg_temp.pruefe('Tabelle zu', pg_temp.fehler('select * from public.schritte_verbindungen') like '%permission denied%');
select pg_temp.ich(:'B');
select pg_temp.pruefe('B sieht nichts von A', public.schritte_verbindung() is null);
select pg_temp.ich('');
reset role;

-- Vom Handy, ohne Anmeldung
set role anon;
select pg_temp.pruefe('gesperrt für anon: ' || q, pg_temp.fehler(q) like '%permission denied%') from unnest(array[
  'select public.schritte_verbindung()', 'select public.schritte_verbinden()', 'select public.schritte_trennen()',
  'select * from public.schritte_verbindungen', 'select * from public.daten',
  $$select public.schritte_speichern('00000000-0000-0000-0000-00000000000a', '{}')$$,
  $$select public.schritte_abschliessen('00000000-0000-0000-0000-00000000000a', '{}', null)$$]) q;
select pg_temp.pruefe('falscher Code', pg_temp.fehler(format('select public.schritte_melden(%L, %L)', x, '5')) like 'Der Code stimmt nicht%')
from unnest(array[:'alt', '', 'x', null]) x;

-- vier Tage, der älteste ist unvollständig und fällt weg
select pg_temp.pruefe('drei Tage', public.schritte_melden(:'code', E'8.123\n5000\n12345\n77',
  pg_temp.t(0) || E'T00:00:00+01:00\n' || pg_temp.t(1) || E'T00:00:00+01:00\n' || pg_temp.t(2) || E'T00:00:00+01:00\n' || pg_temp.t(3) || 'T00:00:00+01:00')
  = '3 Tage übertragen');
select pg_temp.pruefe('Werte', pg_temp.wert(:'A', 0) = '8123' and pg_temp.wert(:'A', 1) = '5000' and pg_temp.wert(:'A', 2) = '12345' and pg_temp.wert(:'A', 3) is null);
select pg_temp.pruefe('nur heute, Code mit Leerzeichen', public.schritte_melden(' ' || upper(:'code') || ' ', '9000') = '1 Tag übertragen' and pg_temp.wert(:'A', 0) = '9000');
-- nicht gruppiert: einzelne Messungen eines Tages werden addiert
select pg_temp.pruefe('ungruppiert', public.schritte_melden(:'code', E'100\n200\n50', pg_temp.t(0) || E'\n' || pg_temp.t(0) || E'\n' || pg_temp.t(1)) = '1 Tag übertragen'
  and pg_temp.wert(:'A', 0) = '300' and pg_temp.wert(:'A', 1) = '5000');
select pg_temp.pruefe('leer', public.schritte_melden(:'code', '') like 'Es kamen keine Schritte an%');
select pg_temp.pruefe('Anzahl', public.schritte_melden(:'code', E'1\n2', '2026-12-04') like '%passt nicht%');
select pg_temp.pruefe('Datum unklar', public.schritte_melden(:'code', '1', 'neulich') like '%Datum%neulich');
select pg_temp.pruefe('Zahl unklar', public.schritte_melden(:'code', 'viele') like '%Schrittzahl%viele');
select pg_temp.pruefe('zu alt', public.schritte_melden(:'code', '1', '2020-01-01') like '%keine Schritte aus den letzten Tagen%');
select pg_temp.pruefe('unsinnig viel', public.schritte_melden(:'code', '999999') like '%keine Schritte aus den letzten Tagen%');
select pg_temp.pruefe('unverändert', pg_temp.wert(:'A', 0) = '300');

-- Android: Format von HC Webhook
select set_config('request.headers', '{"x-nodoka-code":"falsch"}', false);
select pg_temp.pruefe('Android falscher Code', pg_temp.fehler($$select public.schritte_health_connect('{}')$$) like 'Der Code im Header%');
select set_config('request.headers', '', false);
select pg_temp.pruefe('Android ohne Header', pg_temp.fehler($$select public.schritte_health_connect('{}')$$) like 'Der Code im Header%');
select set_config('request.headers', jsonb_build_object('x-nodoka-code', :'code')::text, false);
select pg_temp.pruefe('Android Test', public.schritte_health_connect('{"timestamp":"x"}') like 'Verbindung klappt%');
create function pg_temp.hc(variadic x text[]) returns jsonb language sql as $$
  select jsonb_build_object('steps', jsonb_agg(jsonb_build_object('count', split_part(a, '=', 2)::int, 'start_time', split_part(a, '=', 1)))) from unnest(x) a $$;
select pg_temp.pruefe('Android Tage', public.schritte_health_connect(pg_temp.hc(
  pg_temp.t(2) || 'T15:30:00+01:00=77', pg_temp.t(1) || 'T00:00:00+01:00=6000', pg_temp.t(0) || 'T00:00+01:00=400')) = '2 Tage übertragen');
select pg_temp.pruefe('Android Werte', pg_temp.wert(:'A', 0) = '400' and pg_temp.wert(:'A', 1) = '6000' and pg_temp.wert(:'A', 2) = '12345');
select pg_temp.pruefe('Android UTC', public.schritte_health_connect(pg_temp.hc(
  to_char(pg_temp.t(0)::timestamp at time zone 'Europe/Berlin' at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || '=450')) = '1 Tag übertragen' and pg_temp.wert(:'A', 0) = '450');
select pg_temp.pruefe('Android falsche Auflösung', public.schritte_health_connect(pg_temp.hc(
  pg_temp.t(0) || 'T10:00:00+01:00=5', pg_temp.t(0) || 'T10:15:00+01:00=6')) like '%Täglich%' and pg_temp.wert(:'A', 0) = '450');
reset role;

-- Abgleich mit der App: gelöschter Tag kommt wieder, Zeitstempel steigt immer
update public.daten set geloescht = true, inhalt = null, geaendert = 99999999999999 where user_id = :'A' and schluessel = pg_temp.t(0)::text;
set role anon;
select pg_temp.pruefe('nach Löschen', public.schritte_melden(:'code', '500') = '1 Tag übertragen' and pg_temp.wert(:'A', 0) = '500');
reset role;
select pg_temp.pruefe('Zeitstempel', (select geaendert = 100000000000000 from public.daten where user_id = :'A' and art = 'schritte' and schluessel = pg_temp.t(0)::text));
select pg_temp.pruefe('nur eigenes Konto', not exists (select 1 from public.daten where art = 'schritte' and user_id <> :'A'));

-- Speicher voll
update public.speicher set grenze = 0 where user_id = :'A';
set role anon;
select pg_temp.pruefe('voll', public.schritte_melden(:'code', '501', pg_temp.t(5)::text) = 'Dein Speicherplatz im Konto ist voll.');
reset role;
set role authenticated;
select pg_temp.ich(:'A');
select pg_temp.pruefe('Meldung für die App', public.schritte_verbindung() ->> 'meldung' like '%voll%' and not (public.schritte_verbindung() ->> 'ok')::boolean);
select public.schritte_trennen();
select pg_temp.pruefe('getrennt', public.schritte_verbindung() is null);
reset role;
set role anon;
select pg_temp.pruefe('Code nach Trennen ungültig', pg_temp.fehler(format('select public.schritte_melden(%L, %L)', :'code', '5')) like 'Der Code stimmt nicht%');
reset role;
select 'TEST OK';
