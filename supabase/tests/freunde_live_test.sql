-- Prüft die Zugriffsregeln aus freunde.sql direkt im Supabase-Projekt.
-- Im SQL Editor einfügen und "Run" drücken, NACHDEM freunde.sql gelaufen ist.
--
-- Legt drei Test-Konten an, spielt alles durch und macht am Ende ALLES
-- rückgängig (der Block endet absichtlich mit einer Fehlermeldung, dadurch
-- bleibt nichts in der Datenbank). Das Ergebnis steht in der Fehlermeldung:
--   "TEST OK: 28 von 28 Prüfungen bestanden"  → alles gut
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

begin
  insert into auth.users (id, email, aud, role) values
    (a, 'test-a-' || a || '@example.invalid', 'authenticated', 'authenticated'),
    (b, 'test-b-' || b || '@example.invalid', 'authenticated', 'authenticated'),
    (c, 'test-c-' || c || '@example.invalid', 'authenticated', 'authenticated');
  insert into public.daten (user_id, art, schluessel, inhalt, geaendert) values
    (b, 'gewichte', to_char(current_date - 10, 'YYYY-MM-DD'), '82.4', 1),
    (b, 'gewichte', to_char(current_date - 1, 'YYYY-MM-DD'), '80.1', 1),
    (b, 'eintraege', 'test1', jsonb_build_object('id', 'test1', 'datum', to_char(current_date, 'YYYY-MM-DD'), 'name', 'Müsli', 'kcal', 230), 1);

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
  begin insert into public.freigaben (besitzer, freund, gewicht) values (b, c, true);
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

  -- C (kein Freund) sieht nichts
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin perform public.freund_daten(b); fehl := fehl || 'C sah Daten von B'::text;
  exception when others then ok := ok + 1; end;
  begin perform public.freigabe_setzen(b, true, true, true); fehl := fehl || 'C konnte Freigabe für B setzen'::text;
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
  perform public.freigabe_setzen(a, false, false, false);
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
