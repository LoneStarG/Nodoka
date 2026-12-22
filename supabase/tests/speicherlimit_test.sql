-- Test des Speicherlimits (2026-12-speicherlimit.sql) mit einem leeren lokalen PostgreSQL:
--   createdb kcal_test
--   psql -d kcal_test -f supabase/tests/supabase_nachbau.sql -f supabase/schema.sql -f supabase/freunde.sql
--   psql -d kcal_test -At -f supabase/tests/speicherlimit_test.sql
-- Spielt das Limit selbst ein. Bricht beim ersten Fehler ab; am Ende steht "TEST OK".
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'

create function pg_temp.pruefe(was text, ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FEHLGESCHLAGEN: %', was; end if; end $$;
create function pg_temp.fehler(sqltext text) returns text language plpgsql as $$
begin execute sqltext; return 'KEIN FEHLER'; exception when others then return sqlerrm; end $$;
create function pg_temp.ich(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function pg_temp.zeile(art text, s text, zeichen int, weg boolean default false, wann bigint default 1) returns jsonb language sql as $$
  select jsonb_build_object('art', art, 'schluessel', s, 'geaendert', wann, 'geloescht', weg,
                            'inhalt', jsonb_build_object('id', s, 'x', repeat('a', zeichen))) $$;

-- Altbestand vor dem Limit
insert into public.daten (user_id, art, schluessel, inhalt, geaendert) values (:'A', 'eintraege', 'alt', '{"id":"alt"}', 1);
\ir ../2026-12-speicherlimit.sql
\ir ../2026-12-speicherlimit.sql

-- Zähler und Wirklichkeit müssen immer gleich sein
create function pg_temp.zaehler_stimmt() returns boolean language sql security definer as $$
  select not exists (
    select 1 from public.speicher s
    full join (select user_id, sum(public.daten_groesse(art, schluessel, inhalt)) as b from public.daten group by 1) d using (user_id)
    where coalesce(s.bytes, 0) <> coalesce(d.b, 0)) $$;
select pg_temp.pruefe('Altbestand gezählt', pg_temp.zaehler_stimmt() and (select bytes > 0 from public.speicher where user_id = :'A'));
select pg_temp.pruefe('Standard 25 MB', public.speicher_standard() = 25000000);
update public.speicher set grenze = 10000 where user_id = :'A'; -- klein, damit der Test kurz bleibt

set role authenticated;
select pg_temp.ich(:'A');
select pg_temp.pruefe('kein direkter Zugriff', pg_temp.fehler(q) like '%permission denied%') from unnest(array[
  'select * from public.speicher', 'update public.speicher set grenze = 999999999', 'delete from public.speicher',
  $$select public.speicher_buchen(auth.uid(), -5000, false)$$]) q;

select pg_temp.pruefe('passt', public.daten_hochladen_teilweise(jsonb_build_array(
  pg_temp.zeile('lebensmittel', 'l1', 4000), pg_temp.zeile('lebensmittel', 'l2', 4000))) = '[]');
select pg_temp.pruefe('Zähler nach Anlegen', pg_temp.zaehler_stimmt());

-- voll: Neues abgelehnt, auch direkt an der App vorbei und mit der alten Funktion
select pg_temp.pruefe('voll', public.daten_hochladen_teilweise(jsonb_build_array(pg_temp.zeile('lebensmittel', 'l3', 3000)))
  = '[{"art":"lebensmittel","schluessel":"l3","grund":"voll"}]');
select pg_temp.pruefe('alte Funktion', pg_temp.fehler($$select public.daten_hochladen(jsonb_build_array(pg_temp.zeile('sport', 's', 3000)))$$) like '%Speicherplatz%voll%');
select pg_temp.pruefe('direkt', pg_temp.fehler($$insert into public.daten (art, schluessel, inhalt, geaendert) values ('x', 'y', to_jsonb(repeat('a', 3000)), 1)$$) like '%voll%');
select pg_temp.pruefe('direkt ändern', pg_temp.fehler($$update public.daten set inhalt = to_jsonb(repeat('a', 9000)) where schluessel = 'l1'$$) like '%voll%');
select pg_temp.pruefe('Zähler nach Ablehnung', pg_temp.zaehler_stimmt());
select pg_temp.pruefe('Bestand unverändert', (select count(*) from public.daten where not geloescht) = 3);

-- voll, aber kleine Änderung, Kleines und Löschen gehen in einem Paket durch; Löschen zuerst
select pg_temp.pruefe('gemischt', public.daten_hochladen_teilweise(jsonb_build_array(
    pg_temp.zeile('lebensmittel', 'gross1', 6000), pg_temp.zeile('lebensmittel', 'l2', 4100, false, 2),
    pg_temp.zeile('lebensmittel', 'l4', 3000), pg_temp.zeile('lebensmittel', 'l1', 0, true, 2)))
  = '[{"art":"lebensmittel","schluessel":"gross1","grund":"voll"}]');
select pg_temp.pruefe('gemischt gespeichert', (select array_agg(schluessel order by schluessel) from public.daten where not geloescht) = array['alt', 'l2', 'l4']);
select pg_temp.pruefe('Zähler nach gemischt', pg_temp.zaehler_stimmt());

-- ein einzelner riesiger Datensatz blockiert den Rest nicht
select pg_temp.pruefe('zu gross', public.daten_hochladen_teilweise(jsonb_build_array(
    pg_temp.zeile('lebensmittel', 'riesig', 250000), pg_temp.zeile('gewichte', 'g', 5)))
  = '[{"art":"lebensmittel","schluessel":"riesig","grund":"gross"}]');
-- ältere Stände überschreiben weiter nichts, und das ist kein Fehler
select pg_temp.pruefe('älter', public.daten_hochladen_teilweise(jsonb_build_array(pg_temp.zeile('lebensmittel', 'l2', 1, false, 1))) = '[]');
select pg_temp.pruefe('älter ignoriert', (select length(inhalt ->> 'x') from public.daten where schluessel = 'l2') = 4100);

-- A voll stört B nicht
select pg_temp.ich(:'B');
select pg_temp.pruefe('B frei', public.daten_hochladen_teilweise(jsonb_build_array(pg_temp.zeile('lebensmittel', 'l1', 50000))) = '[]');
delete from public.daten where schluessel = 'l1';
select pg_temp.pruefe('Zähler nach delete', pg_temp.zaehler_stimmt());

-- Mitteilungen
reset role;
insert into public.freundschaften (a, b, von, status) values (:'A', :'B', :'A', 'freunde');
insert into public.mitteilungen (an, von, art, erstellt) select :'B', :'A', 'angenommen', now() - n * interval '1 hour' from generate_series(1, 50) n;
select pg_temp.pruefe('höchstens 20 Hinweise', (select count(*) from public.mitteilungen where art = 'angenommen') = 20);
-- viele große Rezepte (zurückdatiert, damit nicht die Tagesgrenze greift)
do $$
declare code text := (select string_agg(md5(random()::text), '') from generate_series(1, 1800));
begin
  for i in 1..165 loop
    insert into public.mitteilungen (an, von, art, inhalt, erstellt)
    values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'rezept', jsonb_build_object('code', code), now() - interval '2 days');
  end loop;
end $$;
set role authenticated;
select pg_temp.ich(:'A');
select public.rezept_senden(:'B', 'Suppe', 'zabcdef');
do $$ begin
  for i in 1..99 loop
    perform public.rezept_senden('00000000-0000-0000-0000-00000000000b', 'Groß', 'z' || (select string_agg(md5(random()::text), '') from generate_series(1, 1800)));
  end loop;
  raise exception 'KEINE GRENZE';
exception when others then
  if sqlerrm not like 'Du hast schon sehr viele Rezepte%' then raise; end if;
end $$;
reset role;
select pg_temp.pruefe('Hinweise gehen trotzdem', pg_temp.fehler(format($$insert into public.mitteilungen (an, von, art) values (%L, %L, 'freigabe')$$, :'B', :'A')) = 'KEIN FEHLER');

-- Konto löschen räumt den Zähler mit weg
set role authenticated;
select pg_temp.ich(:'A');
select public.konto_loeschen();
reset role;
select pg_temp.pruefe('Konto weg', not exists (select 1 from public.speicher where user_id = :'A') and not exists (select 1 from public.daten where user_id = :'A'));
select 'TEST OK';
