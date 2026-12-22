-- Test der Zugriffsregeln aus freunde.sql mit drei Test-Konten A, B, C.
-- Lokal (nicht in Supabase!) mit einem leeren PostgreSQL ausführen:
--   createdb kcal_test
--   psql -d kcal_test -f supabase/tests/supabase_nachbau.sql -f supabase/schema.sql -f supabase/freunde.sql
--   psql -d kcal_test -At -f supabase/tests/freunde_test.sql
-- Jede Zeile zeigt Prüfung | Ergebnis. Erwartet: Fremdzugriffe enden mit
-- "permission denied" oder "Ihr seid nicht (mehr) befreundet.", Zähler mit 0.
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
-- Testdaten: B hat Tagebuch und Gewicht
insert into public.daten (user_id, art, schluessel, inhalt, geaendert) values
 (:'B','gewichte', to_char(current_date-20,'YYYY-MM-DD'), '82.4', 1),
 (:'B','gewichte', to_char(current_date-1,'YYYY-MM-DD'), '80.1', 1),
 (:'B','gewichte', to_char(current_date-400,'YYYY-MM-DD'), '90', 1),
 (:'B','eintraege','e1', jsonb_build_object('id','e1','datum',to_char(current_date,'YYYY-MM-DD'),'mahlzeit','frueh','name','Müsli','menge','60 g','kcal',230), 1),
 (:'B','eintraege','e2', jsonb_build_object('id','e2','datum',to_char(current_date-60,'YYYY-MM-DD'),'mahlzeit','frueh','name','Alt','menge','1','kcal',1), 1),
 (:'B','einstellungen','_', '{"ziel":1800}', 1),
 (:'B','lebensmittel','l1', '{"id":"l1","name":"Geheim"}', 1);

set role authenticated;
create temp table erg(n text, ok boolean);
-- Hilfsfunktion zum Erwarten eines Fehlers
create function pg_temp.fehler(sqltext text) returns text language plpgsql as $$
begin execute sqltext; return 'KEIN FEHLER'; exception when others then return sqlerrm; end $$;

-- als niemand: nichts erlaubt
select set_config('request.jwt.claim.sub', '', false);
select 'anon-profil', pg_temp.fehler('select public.mein_profil()');

-- A
select set_config('request.jwt.claim.sub', :'A', false);
select 'A profil', public.mein_profil();
select 'A anfragen ohne name', pg_temp.fehler($$select public.freund_anfragen('bea')$$);
select 'A name', public.benutzername_setzen('  Anna_1 ');
select 'A name falsch', pg_temp.fehler($$select public.benutzername_setzen('a b')$$);
select 'A direkt insert profil', pg_temp.fehler($$insert into public.profile(user_id, benutzername) values ('00000000-0000-0000-0000-00000000000b','fake')$$);
select 'A direkt update', pg_temp.fehler($$update public.profile set benutzername='x12' $$);
select 'A direkt insert freundschaft', pg_temp.fehler($$insert into public.freundschaften(a,b,von,status) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a','freunde')$$);
select 'A direkt insert freigabe', pg_temp.fehler($$insert into public.freigaben(besitzer,freund,arten) values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a',array['gewicht'])$$);
select 'A direkt insert mitteilung', pg_temp.fehler($$insert into public.mitteilungen(an,art) values ('00000000-0000-0000-0000-00000000000b','rezept')$$);
select 'A interne fn', pg_temp.fehler($$select public.sind_freunde('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')$$);

-- B und C legen Profile an
select set_config('request.jwt.claim.sub', :'B', false);
select 'B name zu lang/Emoji/Leerzeichen/nur Zeichen', pg_temp.fehler(format('select public.benutzername_setzen(%L)', x)) from unnest(array['123456789012345678901', 'Bea😀', 'Be a', '...', 'Веа']) x;
select 'B name mit Sonderzeichen', public.benutzername_setzen('Bärbel-Ö!#1');
select 'B name', public.benutzername_setzen('Bea');
select 'B name doppelt', pg_temp.fehler($$select public.benutzername_setzen('ANNA_1')$$);
select set_config('request.jwt.claim.sub', :'C', false);
select 'C name', public.benutzername_setzen('carl');
select 'C sieht profile', count(*) from public.profile;

-- A fragt B per Name an
select set_config('request.jwt.claim.sub', :'A', false);
select 'A->B', public.freund_anfragen('@Bea');
select 'A->B nochmal', public.freund_anfragen('bea');
select 'A->sich', pg_temp.fehler($$select public.freund_anfragen('anna_1')$$);
select 'A->unbekannt', pg_temp.fehler($$select public.freund_anfragen('niemand')$$);
select 'A teilweise', pg_temp.fehler($$select public.freund_anfragen('be')$$);
select 'A liste', * from public.freunde_liste();
select 'A daten B vor Freundschaft', pg_temp.fehler($$select public.freund_daten('00000000-0000-0000-0000-00000000000b')$$);
select 'A rezept vor Freundschaft', pg_temp.fehler($$select public.rezept_senden('00000000-0000-0000-0000-00000000000b','x','zabcdef')$$);
select 'A nimmt eigene an', pg_temp.fehler($$select public.freund_annehmen('00000000-0000-0000-0000-00000000000b')$$);

-- B sieht Anfrage, nimmt an
select set_config('request.jwt.claim.sub', :'B', false);
select 'B ungelesen', public.ungelesen();
select 'B post', von_name, art, gelesen from public.posteingang();
select 'B liste', benutzername, status from public.freunde_liste();
select 'B annehmen', public.freund_annehmen(:'A');
select 'B ungelesen nach annehmen', public.ungelesen();

-- A: Freund, aber noch keine Freigabe
select set_config('request.jwt.claim.sub', :'A', false);
select 'A post', von_name, art from public.posteingang();
select 'A daten B ohne Freigabe', public.freund_daten(:'B');
select 'A sieht daten von B direkt', count(*) from public.daten;
select 'A setzt Freigabe für B (eigene Daten)', public.freigabe_setzen(:'B', true, false, false);
select 'A sieht Freigaben', count(*) from public.freigaben;

-- B gibt nur Verlauf frei (relativ)
select set_config('request.jwt.claim.sub', :'B', false);
select 'B Freigabe verlauf', public.freigabe_setzen(:'A', false, true, false);
select set_config('request.jwt.claim.sub', :'A', false);
select 'A sieht B relativ', public.freund_daten(:'B', 90);
select set_config('request.jwt.claim.sub', :'B', false);
select 'B Freigabe alles', public.freigabe_setzen(:'A', true, true, true);
select set_config('request.jwt.claim.sub', :'A', false);
select 'A sieht B alles', public.freund_daten(:'B', 30);
select 'A post freigabe', art, inhalt from public.posteingang() where art='freigabe';
-- C ist nicht befreundet
select set_config('request.jwt.claim.sub', :'C', false);
select 'C daten B', pg_temp.fehler($$select public.freund_daten('00000000-0000-0000-0000-00000000000b')$$);
select 'C freigabe für B', pg_temp.fehler($$select public.freigabe_setzen('00000000-0000-0000-0000-00000000000b', true,true,true)$$);
select 'C liest freigaben/freundschaften/mitteilungen', (select count(*) from public.freigaben), (select count(*) from public.freundschaften), (select count(*) from public.mitteilungen);
select 'C post', count(*) from public.posteingang();
select 'C entfernt A-B', public.freund_entfernen(:'A');
-- B widerruft
select set_config('request.jwt.claim.sub', :'B', false);
select 'B widerruft', public.freigabe_setzen(:'A', false, false, false);
select set_config('request.jwt.claim.sub', :'A', false);
select 'A nach Widerruf', public.freund_daten(:'B');
-- Rezept
select 'A rezept', public.rezept_senden(:'B', 'Chili', 'zAbC_-123');
select 'A rezept kaputt', pg_temp.fehler($$select public.rezept_senden('00000000-0000-0000-0000-00000000000b','Chili','<script>')$$);
select set_config('request.jwt.claim.sub', :'B', false);
select 'B post rezept', von_name, art, inhalt from public.posteingang() where art='rezept';
select 'B gelesen', public.mitteilungen_gelesen(null);
select 'B ungelesen danach', public.ungelesen();
with x as (delete from public.mitteilungen where art='rezept' returning 1) select 'B löscht', count(*) from x;
reset role; select 'A-Mitteilungen noch da', count(*) from public.mitteilungen where an='00000000-0000-0000-0000-00000000000a'; set role authenticated;
-- B entfernt A: Freigaben weg
select 'B Freigabe wieder an', public.freigabe_setzen(:'A', true, true, true);
select 'B entfernt', public.freund_entfernen(:'A');
select set_config('request.jwt.claim.sub', :'A', false);
select 'A nach Entfernen', pg_temp.fehler($$select public.freund_daten('00000000-0000-0000-0000-00000000000b')$$), (select count(*) from public.freigaben), (select count(*) from public.freunde_liste());
-- gegenseitige Anfrage -> automatisch Freunde; Code-Suche
select 'A code von C?', pg_temp.fehler($$select public.freund_anfragen('XXXX-XXXX')$$);
reset role;
select freundescode as ccode from public.profile where benutzername='carl' \gset
set role authenticated;
select set_config('request.jwt.claim.sub', :'C', false);
select 'C->A', public.freund_anfragen('anna_1');
select set_config('request.jwt.claim.sub', :'B', false);
select 'B->C per Code', public.freund_anfragen(lower(substr(:'ccode',1,4)||'-'||substr(:'ccode',5)));
select set_config('request.jwt.claim.sub', :'A', false);
select 'A->C per Name = freunde', public.freund_anfragen('carl');
select 'A liste', benutzername, status from public.freunde_liste();
reset role;
-- Kontolöschung räumt auf
delete from auth.users where id = :'C';
select 'nach Löschung C', (select count(*) from public.profile), (select count(*) from public.freundschaften), (select count(*) from public.mitteilungen where an = :'C' or von is null);
select 'anon rechte', has_function_privilege('anon','public.freund_daten(uuid,int)','execute'), has_table_privilege('anon','public.profile','select'), has_function_privilege('authenticated','public.neuer_freundescode()','execute');
