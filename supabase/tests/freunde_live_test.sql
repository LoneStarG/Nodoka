-- Prüft die Zugriffsregeln aus freunde.sql direkt im Supabase-Projekt.
-- Im SQL Editor einfügen und "Run" drücken, NACHDEM freunde.sql gelaufen ist.
--
-- Legt drei Test-Konten an, spielt alles durch und macht am Ende ALLES
-- rückgängig (der Block endet absichtlich mit einer Fehlermeldung, dadurch
-- bleibt nichts in der Datenbank). Das Ergebnis steht in der Fehlermeldung:
--   "TEST OK: 50 von 50 Prüfungen bestanden"  → alles gut
--   "TEST FEHLER: …"                            → Liste der fehlgeschlagenen Prüfungen
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  ok int := 0;
  fehl text[] := '{}';
  n int;
  j jsonb;
  t text;
  x text;

begin
  insert into auth.users (id, email, aud, role) values
    (a, 'test-a-' || a || '@example.invalid', 'authenticated', 'authenticated'),
    (b, 'test-b-' || b || '@example.invalid', 'authenticated', 'authenticated'),
    (c, 'test-c-' || c || '@example.invalid', 'authenticated', 'authenticated');
  insert into public.daten (user_id, art, schluessel, inhalt, geaendert) values
    (b, 'gewichte', to_char(current_date - 10, 'YYYY-MM-DD'), '82.4', 1),
    (b, 'gewichte', to_char(current_date - 1, 'YYYY-MM-DD'), '80.1', 1),
    (b, 'eintraege', 'test1', jsonb_build_object('id', 'test1', 'datum', to_char(current_date, 'YYYY-MM-DD'), 'name', 'Müsli', 'menge', '60 g',
      'mahlzeit', 'm1', 'kcal', 230, 'e', 8, 'f', 4, 'kh', 40), 1),
    (b, 'schritte', to_char(current_date, 'YYYY-MM-DD'), '8123', 1),
    (b, 'mahlzeiten', 'm1', '{"id":"m1","name":"Vor dem Training","pos":1.5,"weg":"2026-12-01"}', 1),
    (b, 'mahlzeiten', 'm2', '{"id":"m2","name":"Geheime Mahlzeit","pos":2.5}', 1),
    (b, 'sport', 's1', jsonb_build_object('id', 's1', 'datum', to_char(current_date, 'YYYY-MM-DD'), 'name', 'Laufen',
      'details', '6 km in 35 min', 'minuten', 35, 'km', 6, 'kcal', 400, 'kg', 80.1), 1),
    (b, 'einstellungen', '_', '{"ziel":1800,"profil":{"geschlecht":"w","geburtsjahr":1990,"groesse":170,"gewicht":80.1,"plan":-500,"zielgewicht":70}}', 1),
    (b, 'zielAbschnitte', '1970-01-01', '{"id":"1970-01-01","ab":"1970-01-01","ziel":1500,"plan":-900}', 1),
    (b, 'zielAbschnitte', to_char(current_date - 100, 'YYYY-MM-DD'), '{"ziel":1600,"plan":-700}', 1),
    (b, 'zielAbschnitte', to_char(current_date - 5, 'YYYY-MM-DD'), '{"ziel":1800,"plan":-500}', 1),
    (b, 'zielAbschnitte', to_char(current_date + 20, 'YYYY-MM-DD'), '{"ziel":2345,"plan":0}', 1),
    (b, 'lebensmittel', 'l1', '{"id":"l1","name":"Privates Produkt","quelle":"eigen"}', 1),
    (b, 'lebensmittel', 'r1', '{"id":"r1","name":"Chili","quelle":"rezept","einheiten":[{"name":"Portion","gramm":300}],"rezept":{"portionen":2,"zutaten":[{"name":"Bohnen","gramm":600,"kcal100":90,"lmId":"privat-1"}]}}', 1),
    (b, 'gruppen', 'g1', '{"id":"g1","name":"Mein Frühstück","teile":[{"name":"Brot","kcal":100,"menge":"1","lmId":"privat-1"},{"name":"Apfel","kcal":50,"menge":"1","lmId":"bls:F110100"}]}', 1),
    (b, 'sportFavoriten', 'f1', '{"id":"f1","name":"Abendrunde","art":"laufen","minuten":30,"kg":80.1,"genutzt":3,"zuletzt":1}', 1);

  execute 'set local role authenticated';

  -- A, B, C wählen Namen
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.benutzername_setzen('test_a_' || substr(a::text, 1, 6));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.benutzername_setzen('test_b_' || substr(b::text, 1, 6));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.benutzername_setzen('test_c_' || substr(c::text, 1, 6));

  -- C sieht nur das eigene Profil
  select count(*) into n from public.profile;
  if n = 1 then ok := ok + 1; else fehl := fehl || ('C sieht ' || n || ' Profile'); end if;

  -- direkte Schreibzugriffe sind verboten
  begin insert into public.freundschaften (a, b, von, status) values (least(b, c), greatest(b, c), c, 'freunde');
    fehl := fehl || 'C konnte Freundschaft direkt anlegen'::text;
  exception when insufficient_privilege then ok := ok + 1; end;
  begin insert into public.freigaben (besitzer, freund, arten) values (b, c, array['gewicht']);
    fehl := fehl || 'C konnte Freigabe direkt anlegen'::text;
  exception when insufficient_privilege then ok := ok + 1; end;
  begin insert into public.mitteilungen (an, art) values (b, 'rezept');
    fehl := fehl || 'C konnte Mitteilung direkt anlegen'::text;
  exception when insufficient_privilege then ok := ok + 1; end;
  begin update public.profile set benutzername = 'gekapert';
    fehl := fehl || 'C konnte Profil direkt ändern'::text;
  exception when insufficient_privilege then ok := ok + 1; end;

  -- A fragt B an, B nimmt an
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  t := public.freund_anfragen('test_b_' || substr(b::text, 1, 6));
  if t = 'angefragt' then ok := ok + 1; else fehl := fehl || ('Anfrage: ' || t); end if;
  begin perform public.freund_daten(b); fehl := fehl || 'A sah Daten von B vor der Freundschaft'::text;
  exception when others then ok := ok + 1; end;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  if public.ungelesen() = 1 then ok := ok + 1; else fehl := fehl || 'B hat keinen Zähler für die Anfrage'::text; end if;
  perform public.freund_annehmen(a);
  ok := ok + 1;

  -- befreundet, aber nichts freigegeben
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  j := public.freund_daten(b);
  if j = '{}'::jsonb then ok := ok + 1; else fehl := fehl || ('A sah ohne Freigabe: ' || j::text); end if;
  select count(*) into n from public.daten where user_id = b;
  if n = 0 then ok := ok + 1; else fehl := fehl || 'A liest daten von B direkt'::text; end if;

  -- B gibt nur den Verlauf frei: nur Veränderung, kein Gewicht, kein Tagebuch
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.freigabe_setzen(a, false, true, false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  j := public.freund_daten(b);
  if j ? 'verlauf' and not j ? 'gewicht' and not j ? 'tagebuch' and (j -> 'verlauf' -> 0 ->> 1)::real = 0 then ok := ok + 1;
  else fehl := fehl || ('Nur-Verlauf falsch: ' || j::text); end if;

  -- alles frei
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.freigabe_setzen(a, true, true, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  j := public.freund_daten(b);
  if j -> 'gewicht' ->> 'kg' = '80.1' and jsonb_array_length(j -> 'tagebuch') = 1 then ok := ok + 1;
  else fehl := fehl || ('Voll-Freigabe falsch: ' || j::text); end if;

  -- alte App-Version: „Tagebuch“ bringt den Sport mit, sonst nichts Neues
  if j ? 'sport' and j ->> 'ziel' = '1800' and not j ?| array['koerper', 'ziele', 'kalorien', 'wochendepot', 'naehrwerte', 'rezepte', 'favoriten', 'schritte', 'gesundheit']
     and not (j #> '{tagebuch,0}') ? 'e' then ok := ok + 1;
  else fehl := fehl || ('Alte Schalter geben Neues frei: ' || coalesce(j::text, 'null')); end if;
  -- Tagesziel je Zeitabschnitt: ab Beginn des Zeitraums, nichts Geplantes, kein Tempo
  if jsonb_array_length(j -> 'ziel_verlauf') = 2 and j #>> '{ziel_verlauf,0,1}' = '1600' and j #>> '{ziel_verlauf,1,1}' = '1800'
     and j::text not like '%2345%' and j::text not like '%700%' then ok := ok + 1;
  else fehl := fehl || ('Ziel je Zeitabschnitt falsch: ' || coalesce(j::text, 'null')); end if;
  if jsonb_array_length(j -> 'mahlzeiten') = 1 and j #>> '{mahlzeiten,0,name}' = 'Vor dem Training' then ok := ok + 1;
  else fehl := fehl || ('Mahlzeiten-Namen falsch: ' || coalesce(j::text, 'null')); end if;

  -- jeder Schalter einzeln: genau der eigene Teil wird sichtbar, kein anderer
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.freigaben_schalten(a, array['gewicht', 'verlauf', 'tagebuch', 'sport'], false);
  foreach x in array array['gewicht', 'verlauf', 'koerper', 'ziele', 'kalorien', 'wochendepot', 'naehrwerte', 'tagebuch', 'rezepte', 'favoriten', 'sport', 'schritte', 'gesundheit'] loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
    perform public.freigaben_schalten(a, array[x], true);
    if x = 'gesundheit' then perform public.bericht_setzen('{"werte":[{"id":"FE"}]}'); end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
    j := public.freund_daten(b);
    if j ? x and (select count(*) from jsonb_object_keys(j) k where k <> x
         and not (k = 'verlauf_relativ' and x = 'verlauf')
         and not (k in ('ziel', 'ziel_verlauf') and x in ('ziele', 'kalorien', 'tagebuch'))
         and not (k = 'mahlzeiten' and x = 'tagebuch')
         and not (k = 'sport_favoriten' and x = 'favoriten')) = 0
       and j::text not like '%80.1%' = (x <> 'gewicht') and j::text not like '%privat-1%' and j::text not like '%Privates%'
       and jsonb_typeof(j -> x) <> 'null' then ok := ok + 1;
    else fehl := fehl || ('Schalter ' || x || ' falsch: ' || j::text); end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
    perform public.freigaben_schalten(a, array[x], false);
  end loop;

  -- Auswertung: nur solange sie jemand sehen darf, und nie direkt lesbar
  perform public.bericht_setzen('{"werte":[]}');
  perform public.freigaben_schalten(a, array['gesundheit'], true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  j := public.freund_daten(b);
  if j = '{"gesundheit": null}'::jsonb then ok := ok + 1;
  else fehl := fehl || ('Auswertung blieb liegen: ' || coalesce(j::text, 'null')); end if;
  begin select count(*) into n from public.berichte; fehl := fehl || 'Tabelle berichte ist direkt lesbar'::text;
  exception when insufficient_privilege then ok := ok + 1; end;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  begin perform public.freigaben_schalten(a, array['quatsch'], true); fehl := fehl || 'Unbekannte Freigabe ging durch'::text;
  exception when others then ok := ok + 1; end;

  -- ältere App-Version ändert nur ihre eigenen Schalter
  perform public.freigaben_schalten(a, array['tagebuch', 'rezepte', 'gesundheit'], true);
  perform public.freigabe_setzen(a, true, false, true);
  select ich_teile into j from public.freunde_liste();
  if (j ->> 'gewicht')::boolean and (j ->> 'tagebuch')::boolean and (j ->> 'rezepte')::boolean and not (j ->> 'sport')::boolean then ok := ok + 1;
  else fehl := fehl || ('Alte App ändert fremde Schalter: ' || coalesce(j::text, 'null')); end if;
  perform public.freigabe_setzen(a, false, false, false);
  select ich_teile into j from public.freunde_liste();
  if not (j ->> 'tagebuch')::boolean and (j ->> 'rezepte')::boolean then ok := ok + 1;
  else fehl := fehl || ('Alte App schaltet falsch aus: ' || coalesce(j::text, 'null')); end if;

  -- C (kein Freund) sieht nichts
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin perform public.freund_daten(b); fehl := fehl || 'C sah Daten von B'::text;
  exception when others then ok := ok + 1; end;
  begin perform public.freigabe_setzen(b, true, true, true); fehl := fehl || 'C konnte Freigabe für B setzen'::text;
  exception when others then ok := ok + 1; end;
  begin perform public.freigaben_schalten(b, array['gewicht'], true); fehl := fehl || 'C konnte Schalter für B setzen'::text;
  exception when others then ok := ok + 1; end;
  begin perform public.rezept_senden(b, 'X', 'zABCDEF'); fehl := fehl || 'C konnte B ein Rezept schicken'::text;
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.freigaben;
  if n = 0 then ok := ok + 1; else fehl := fehl || 'C sieht fremde Freigaben'::text; end if;
  select count(*) into n from public.freundschaften;
  if n = 0 then ok := ok + 1; else fehl := fehl || 'C sieht fremde Freundschaften'::text; end if;
  select count(*) into n from public.mitteilungen;
  if n = 0 then ok := ok + 1; else fehl := fehl || 'C sieht fremde Mitteilungen'::text; end if;
  select count(*) into n from public.posteingang();
  if n = 0 then ok := ok + 1; else fehl := fehl || 'C sieht fremden Posteingang'::text; end if;
  delete from public.mitteilungen;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.mitteilungen;
  if n > 0 then ok := ok + 1; else fehl := fehl || 'C konnte Mitteilungen von B löschen'::text; end if;

  -- Rezept A → B
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.rezept_senden(b, 'Chili', 'zABCDEF');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.posteingang() p where p.art = 'rezept' and p.inhalt ->> 'code' = 'zABCDEF';
  if n = 1 then ok := ok + 1; else fehl := fehl || 'Rezept kam nicht an'::text; end if;
  perform public.mitteilungen_gelesen(null);
  if public.ungelesen() = 0 then ok := ok + 1; else fehl := fehl || 'Gelesen-Markieren geht nicht'::text; end if;

  -- Widerruf wirkt sofort
  perform public.freigaben_schalten(a, array['rezepte', 'gesundheit'], false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  if public.freund_daten(b) = '{}'::jsonb then ok := ok + 1; else fehl := fehl || 'Widerruf wirkt nicht'::text; end if;

  -- Entfernen beendet alles
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.freigabe_setzen(a, true, true, true);
  perform public.freund_entfernen(a);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  begin perform public.freund_daten(b); fehl := fehl || 'A sah Daten nach dem Entfernen'::text;
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.freigaben;
  if n = 0 then ok := ok + 1; else fehl := fehl || 'Freigaben blieben nach dem Entfernen'::text; end if;

  -- ohne Anmeldung geht nichts
  perform set_config('request.jwt.claims', '', true);
  begin perform public.mein_profil(); fehl := fehl || 'Ohne Anmeldung ging mein_profil'::text;
  exception when others then ok := ok + 1; end;

  execute 'reset role';
  if not has_function_privilege('anon', 'public.freund_daten(uuid, int)', 'execute')
     and not has_table_privilege('anon', 'public.profile', 'select')
     and not has_function_privilege('authenticated', 'public.sind_freunde(uuid, uuid)', 'execute') then ok := ok + 1;
  else fehl := fehl || 'Rechte für anon/interne Funktionen zu weit'::text; end if;

  if cardinality(fehl) = 0 then
    raise exception 'TEST OK: % von % Prüfungen bestanden (alles wurde wieder entfernt)', ok, ok;
  else
    raise exception 'TEST FEHLER (% ok): %', ok, array_to_string(fehl, ' | ');
  end if;
end;
$test$;
