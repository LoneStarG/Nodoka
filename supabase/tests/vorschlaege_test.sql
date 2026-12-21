-- Test der Vorschläge (2026-12-vorschlaege.sql) mit einem leeren lokalen PostgreSQL:
--   createdb kcal_test
--   psql -d kcal_test -f supabase/tests/supabase_nachbau.sql -f supabase/schema.sql -f supabase/2026-12-gesundheit.sql
--   psql -d kcal_test -At -f supabase/tests/vorschlaege_test.sql
-- Spielt die Umstellung selbst ein (alte Produkte → Vorschläge). Bricht beim ersten Fehler ab;
-- am Ende steht "TEST OK".
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'

-- Altbestand: zwei ungeprüfte Produkte
insert into public.produkte (barcode, name, kcal100, lokale_id, erstellt_von) values
  ('4000000000001', 'Alt mit Code', 100, 'alt1', :'A'), (null, 'Alt ohne Code', 50, null, null);
\ir ../2026-12-vorschlaege.sql
\ir ../2026-12-vorschlaege.sql

create function pg_temp.pruefe(was text, ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FEHLGESCHLAGEN: %', was; end if; end $$;
create function pg_temp.fehler(sqltext text) returns text language plpgsql as $$
begin execute sqltext; return 'KEIN FEHLER'; exception when others then return sqlerrm; end $$;
create function pg_temp.ich(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;

select pg_temp.pruefe('Altbestand umgezogen', (select count(*) from public.vorschlaege where status = 'offen') = 2
  and (select count(*) from public.produkte) = 0);
insert into public.verwalter values (:'B');

set role authenticated;
select pg_temp.ich('');
select pg_temp.pruefe('ohne Konto', pg_temp.fehler($$select public.produkt_teilen('{"name":"x","kcal100":1,"lokale_id":"x"}')$$) like '%nicht angemeldet%');

-- A ist normaler Nutzer
select pg_temp.ich(:'A');
select public.produkt_teilen('{"barcode":"4000000000002","name":"Riegel","kcal100":400.5,"e100":10.1,"einheiten":[],"mikro":{"MG":50},"lokale_id":"l1"}');
select public.produkt_teilen('{"barcode":null,"name":"Omas Kuchen","kcal100":300,"einheiten":[],"lokale_id":"l2"}');
select pg_temp.pruefe('A: nichts sofort sichtbar', (select count(*) from public.produkte) = 0);
select pg_temp.pruefe('A: keine Anzahl', public.vorschlaege_anzahl() is null);
select pg_temp.pruefe('A: ' || q, pg_temp.fehler(q) ~ 'permission denied|Nur für die Verwaltung') from unnest(array[
  'select * from public.vorschlaege', 'select * from public.verwalter', 'select public.vorschlaege_liste()',
  $$insert into public.verwalter values ('00000000-0000-0000-0000-00000000000a')$$,
  $$insert into public.produkte (name, kcal100) values ('x', 1)$$, 'delete from public.produkte', 'update public.produkte set kcal100 = 1',
  $$select public.vorschlag_ablehnen(gen_random_uuid())$$, $$select public.vorschlag_uebernehmen(gen_random_uuid(), now(), '{}')$$]) q;

-- B prüft
select pg_temp.ich(:'B');
select pg_temp.pruefe('B: 4 offen', public.vorschlaege_anzahl() = 4);
create temp table l as select x from jsonb_array_elements(public.vorschlaege_liste()) x;
select pg_temp.pruefe('Liste ohne Herkunft', not exists (select 1 from l where x ? 'erstellt_von' or x ? 'lokale_id'));
select pg_temp.pruefe('veralteter Stand', pg_temp.fehler(format('select public.vorschlag_uebernehmen(%L, now(), %L)', x ->> 'id', x)) like '%geändert%') from l where x ->> 'name' = 'Riegel';
select public.vorschlag_uebernehmen((x ->> 'id')::uuid, (x ->> 'geaendert')::timestamptz, x || '{"name":"Müsliriegel"}') from l where x ->> 'name' = 'Riegel';
select public.vorschlag_uebernehmen((x ->> 'id')::uuid, (x ->> 'geaendert')::timestamptz, x) from l where x ->> 'name' = 'Alt ohne Code';
select public.vorschlag_ablehnen((x ->> 'id')::uuid) from l where x ->> 'name' = 'Omas Kuchen';
select pg_temp.pruefe('doppelt übernehmen', pg_temp.fehler(format('select public.vorschlag_uebernehmen(%L, %L, %L)', x ->> 'id', x ->> 'geaendert', x)) like '%schon erledigt%') from l where x ->> 'name' = 'Riegel';
select pg_temp.pruefe('B: 1 offen', public.vorschlaege_anzahl() = 1);

-- A sieht das Geprüfte, unverändertes Speichern öffnet nichts neu
select pg_temp.ich(:'A');
select pg_temp.pruefe('korrigiert sichtbar', exists (select 1 from public.produkte where name = 'Müsliriegel' and kcal100 = 400.5 and mikro = '{"MG":50}'));
select public.produkt_teilen('{"barcode":null,"name":"Omas Kuchen","kcal100":300,"einheiten":[],"lokale_id":"l2"}');
select public.produkt_teilen('{"barcode":"4000000000002","name":"Müsliriegel","kcal100":400.5,"e100":10.1,"basis":"g","einheiten":[],"lokale_id":"neu"}');
select pg_temp.ich(:'B');
select pg_temp.pruefe('immer noch 1 offen', public.vorschlaege_anzahl() = 1);
-- Änderung danach ist ein neuer Vorschlag, das Geprüfte bleibt solange stehen
select pg_temp.ich(:'A');
select public.produkt_teilen('{"barcode":"4000000000002","name":"Riegel","kcal100":4,"einheiten":[],"lokale_id":"l1"}');
select pg_temp.pruefe('Geprüftes bleibt', (select kcal100 from public.produkte where barcode = '4000000000002') = 400.5);
select pg_temp.ich(:'B');
select pg_temp.pruefe('Vergleich dabei', exists (select 1 from jsonb_array_elements(public.vorschlaege_liste()) x where x -> 'vorhanden' ->> 'name' = 'Müsliriegel'));
select public.vorschlag_uebernehmen((x ->> 'id')::uuid, (x ->> 'geaendert')::timestamptz, x) from jsonb_array_elements(public.vorschlaege_liste()) x where x ->> 'name' = 'Riegel';
select pg_temp.pruefe('ersetzt', (select kcal100 from public.produkte where barcode = '4000000000002') = 4);

reset role;
delete from auth.users where id = :'A';
select pg_temp.pruefe('Vorschläge bleiben ohne Person', (select count(*) from public.vorschlaege where erstellt_von is null) = 4);
select pg_temp.pruefe('anon hat nichts', not has_function_privilege('anon', 'public.vorschlaege_liste()', 'execute') and not has_table_privilege('anon', 'public.vorschlaege', 'select')
  and not has_function_privilege('authenticated', 'public.ist_verwalter()', 'execute'));
select 'TEST OK';
