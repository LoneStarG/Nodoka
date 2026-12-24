-- Test von „Problem/Idee melden“ (2026-12-meldungen.sql) mit einem leeren lokalen PostgreSQL:
--   createdb kcal_test
--   psql -d kcal_test -f supabase/tests/supabase_nachbau.sql -f supabase/schema.sql -f supabase/2026-12-gesundheit.sql -f supabase/2026-12-vorschlaege.sql
--   psql -d kcal_test -At -f supabase/tests/meldungen_test.sql
-- Bricht beim ersten Fehler ab; am Ende steht "TEST OK".
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\ir ../2026-12-meldungen.sql
\ir ../2026-12-meldungen.sql

create function pg_temp.pruefe(was text, ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FEHLGESCHLAGEN: %', was; end if; end $$;
create function pg_temp.fehler(sqltext text) returns text language plpgsql as $$
begin execute sqltext; return 'KEIN FEHLER'; exception when others then return sqlerrm; end $$;
create function pg_temp.ich(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
insert into public.verwalter values (:'B');

set role authenticated;
select pg_temp.ich('');
select pg_temp.pruefe('ohne Konto', pg_temp.fehler($$select public.problem_melden('fehler', 'x')$$) like '%nicht angemeldet%');

-- A ist normaler Nutzer: schicken ja, lesen nein
select pg_temp.ich(:'A');
select public.problem_melden('fehler', E'  Der Knopf\ngeht nicht \n', 'iPhone');
select public.problem_melden(art => 'hinweis', nachricht => 'Idee', geraet => null);
select pg_temp.pruefe('leer', pg_temp.fehler($$select public.problem_melden('fehler', E' \n ')$$) like '%worum es geht%');
select pg_temp.pruefe('falsche Art', pg_temp.fehler($$select public.problem_melden('quatsch', 'x')$$) like '%check constraint%');
select pg_temp.pruefe('zu lang', pg_temp.fehler($$select public.problem_melden('fehler', repeat('x', 2001))$$) like '%check constraint%');
select pg_temp.pruefe('A: keine Anzahl', public.meldungen_anzahl() is null);
select pg_temp.pruefe('A: ' || q, pg_temp.fehler(q) ~ 'permission denied|Nur für die Verwaltung') from unnest(array[
  'select * from public.meldungen', 'select public.meldungen_liste()', 'select public.meldungen_liste(true)',
  'select public.meldung_erledigen(gen_random_uuid())', 'delete from public.meldungen', 'update public.meldungen set erledigt = true',
  $$insert into public.meldungen (art, nachricht, erstellt_von) values ('fehler', 'x', '00000000-0000-0000-0000-00000000000b')$$]) q;

-- B verwaltet
select pg_temp.ich(:'B');
select pg_temp.pruefe('B: 2 offen', public.meldungen_anzahl() = 2);
create temp table l as select x from jsonb_array_elements(public.meldungen_liste()) x;
select pg_temp.pruefe('Liste ohne Herkunft', (select count(*) from l) = 2 and not exists (select 1 from l where x ? 'erstellt_von'));
select pg_temp.pruefe('Text gekürzt', exists (select 1 from l where x ->> 'nachricht' = E'Der Knopf\ngeht nicht' and x ->> 'geraet' = 'iPhone'));
select public.meldung_erledigen((x ->> 'id')::uuid) from l where x ->> 'nachricht' = 'Idee';
select pg_temp.pruefe('1 offen, 1 erledigt', public.meldungen_anzahl() = 1 and jsonb_array_length(public.meldungen_liste(true)) = 1);
select public.meldung_erledigen((x ->> 'id')::uuid, false) from l where x ->> 'nachricht' = 'Idee';
select pg_temp.pruefe('wieder offen', public.meldungen_anzahl() = 2);

-- Grenze pro Tag
select pg_temp.ich(:'A');
select public.problem_melden('hinweis', 'Nr. ' || n) from generate_series(3, 20) n;
select pg_temp.pruefe('Tagesgrenze', pg_temp.fehler($$select public.problem_melden('fehler', 'x')$$) like '%sehr viele%');
select pg_temp.ich(:'B');
select public.problem_melden('fehler', 'B darf noch');

reset role;
delete from auth.users where id = :'A';
select pg_temp.pruefe('Konto weg, Meldungen weg', (select count(*) from public.meldungen) = 1);
select pg_temp.pruefe('anon hat nichts', not has_table_privilege('anon', 'public.meldungen', 'select')
  and not has_function_privilege('anon', 'public.problem_melden(text, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.meldungen_liste(boolean)', 'execute'));
select 'TEST OK';
