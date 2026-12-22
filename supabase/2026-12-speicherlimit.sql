-- Nodoka: Speicherplatz pro Konto begrenzen
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken,
-- NACH schema.sql und freunde.sql. Darf mehrfach laufen (zählt dann neu).
--
-- Warum: Der Gratis-Tarif hat 500 MB für alle zusammen. Ohne Grenze könnte ein
-- einzelnes Konto den Platz mit einem Skript füllen, und für alle ginge nichts mehr.
--
-- Grenze: 25 MB pro Konto. Ein Tagebuch-Eintrag braucht etwa 0,5 KB, 15 Einträge am
-- Tag also rund 3 MB im Jahr. Die Grenze gilt für alles zusammen (Tagebuch,
-- Lebensmittel, Rezepte, Favoriten, Sport …) und auch für künftige Datenarten.
--
-- Bestehendes wird nie gelöscht. Ist das Konto voll, gehen Löschen, Verkleinern und
-- kleine Änderungen weiter (dafür sind 10 % Reserve da), nur Neues wird abgelehnt.
--
-- Einem Konto mehr Platz geben (hier 100 MB):
--   update public.speicher set grenze = 100000000
--   where user_id = (select id from auth.users where email = 'ADRESSE');

begin;

create table if not exists public.speicher (
  user_id uuid   primary key references auth.users (id) on delete cascade,
  bytes   bigint not null default 0,
  -- eigene Grenze in Bytes; null = Standard aus speicher_standard()
  grenze  bigint check (grenze >= 0)
);
alter table public.speicher enable row level security; -- keine Regel: nur über die Funktionen
revoke all on public.speicher from anon, authenticated;

create or replace function public.speicher_standard()
returns bigint
language sql
immutable
set search_path = ''
as $$
  select 25000000::bigint;
$$;

-- Platz einer Zeile. Bewusst aus dem Text gerechnet und nicht mit pg_column_size:
-- das liefert für dieselbe Zeile je nach Kompression verschiedene Werte.
-- 150 = Verwaltung und Index je Zeile, damit auch leere Zeilen zählen.
create or replace function public.daten_groesse(art text, schluessel text, inhalt jsonb)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select 150 + octet_length(art) + 2 * octet_length(schluessel) + coalesce(octet_length(inhalt::text), 0)::bigint;
$$;

-- Zähler anpassen und prüfen. Wirft Fehler NK001, wenn das Konto voll ist.
create or replace function public.speicher_buchen(wer uuid, plus bigint, neues boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.speicher;
begin
  if plus = 0 then
    return;
  elsif plus < 0 then
    update public.speicher set bytes = greatest(bytes + plus, 0) where user_id = wer;
    return;
  end if;
  insert into public.speicher as x (user_id, bytes) values (wer, plus)
  on conflict (user_id) do update set bytes = x.bytes + excluded.bytes
  returning * into s;
  if s.bytes > coalesce(s.grenze, public.speicher_standard()) * (case when neues then 1.0 else 1.1 end) then
    raise exception 'Dein Speicherplatz im Konto ist voll. Neue Einträge bleiben vorerst nur auf diesem Gerät.'
      using errcode = 'NK001';
  end if;
end;
$$;

create or replace function public.daten_speicher_neu()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select user_id, sum(public.daten_groesse(art, schluessel, inhalt))::bigint as plus, bool_or(not geloescht) as neues
    from neu group by user_id
  loop
    perform public.speicher_buchen(r.user_id, r.plus, r.neues);
  end loop;
  return null;
end;
$$;

create or replace function public.daten_speicher_geaendert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select user_id, sum(g)::bigint as plus from (
      select user_id, public.daten_groesse(art, schluessel, inhalt) as g from neu
      union all
      select user_id, -public.daten_groesse(art, schluessel, inhalt) from alt
    ) x group by user_id
  loop
    perform public.speicher_buchen(r.user_id, r.plus, false);
  end loop;
  return null;
end;
$$;

create or replace function public.daten_speicher_weg()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select user_id, sum(public.daten_groesse(art, schluessel, inhalt))::bigint as minus from alt group by user_id
  loop
    perform public.speicher_buchen(r.user_id, -r.minus, false);
  end loop;
  return null;
end;
$$;

drop trigger if exists speicher_neu on public.daten;
create trigger speicher_neu after insert on public.daten
  referencing new table as neu for each statement execute function public.daten_speicher_neu();
drop trigger if exists speicher_geaendert on public.daten;
create trigger speicher_geaendert after update on public.daten
  referencing old table as alt new table as neu for each statement execute function public.daten_speicher_geaendert();
drop trigger if exists speicher_weg on public.daten;
create trigger speicher_weg after delete on public.daten
  referencing old table as alt for each statement execute function public.daten_speicher_weg();

-- Vorhandene Daten zählen (die Trigger oben sperren die Tabelle bis zum commit)
insert into public.speicher (user_id, bytes)
select user_id, sum(public.daten_groesse(art, schluessel, inhalt)) from public.daten group by user_id
on conflict (user_id) do update set bytes = excluded.bytes;

-- ---------------------------------------------------------------------------
-- Hochladen, ohne dass ein voller Speicher den Abgleich blockiert: Was passt, wird
-- gespeichert. Zurück kommt eine Liste der abgelehnten Datensätze:
--   [{ "art": …, "schluessel": …, "grund": "voll" | "gross" }]
-- daten_hochladen() bleibt für ältere App-Versionen, die bekommen einen Fehler.
-- ---------------------------------------------------------------------------
create or replace function public.daten_hochladen_teilweise(zeilen jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  z jsonb;
  raus jsonb := '[]';
begin
  begin
    perform public.daten_hochladen(zeilen);
    return raus;
  exception when sqlstate 'NK001' or check_violation then
    null; -- unten einzeln
  end;
  -- Erst Löschungen (schaffen Platz), dann Änderungen, dann Neues
  for z in
    select e.x
    from jsonb_array_elements(zeilen) with ordinality as e(x, nr)
    left join public.daten d
      on d.user_id = auth.uid() and d.art = e.x ->> 'art' and d.schluessel = e.x ->> 'schluessel'
    order by coalesce((e.x ->> 'geloescht')::boolean, false) desc, d.user_id is null, e.nr
  loop
    begin
      perform public.daten_hochladen(jsonb_build_array(z));
    exception
      when sqlstate 'NK001' then
        raus := raus || jsonb_build_object('art', z -> 'art', 'schluessel', z -> 'schluessel', 'grund', 'voll');
      when check_violation then
        raus := raus || jsonb_build_object('art', z -> 'art', 'schluessel', z -> 'schluessel', 'grund', 'gross');
    end;
  end loop;
  return raus;
end;
$$;

-- ---------------------------------------------------------------------------
-- Mitteilungen: Ein Rezept darf 60 KB groß sein, 100 am Tag. Ohne Gesamtgrenze
-- wären das 6 MB am Tag. Deshalb höchstens 10 MB, die von einer Person bei anderen
-- liegen, und 25 MB in einem Posteingang. Löscht jemand Mitteilungen, ist wieder Platz.
-- ---------------------------------------------------------------------------
create or replace function public.mitteilungen_begrenzen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.art <> 'rezept' then
    -- Kurze Hinweise nie ablehnen, sonst ginge z. B. Annehmen nicht mehr.
    -- Es bleiben die neuesten 20 je Absender und Art.
    delete from public.mitteilungen where id in (
      select m.id from public.mitteilungen m
      where m.an = new.an and m.von = new.von and m.art = new.art
      order by m.erstellt desc, m.id offset 19);
    return new;
  end if;
  -- gleichzeitige Aufrufe nacheinander prüfen (feste Reihenfolge gegen Verklemmen)
  perform pg_advisory_xact_lock(hashtextextended(least(new.an, new.von)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(new.an, new.von)::text, 0));
  if (select coalesce(sum(150 + pg_column_size(m.inhalt)), 0) from public.mitteilungen m where m.von = new.von)
     + pg_column_size(new.inhalt) > 10000000 then
    raise exception 'Du hast schon sehr viele Rezepte verschickt. Sobald deine Freunde ein paar davon aus ihren Mitteilungen löschen, geht es weiter.';
  end if;
  if (select coalesce(sum(150 + pg_column_size(m.inhalt)), 0) from public.mitteilungen m where m.an = new.an)
     + pg_column_size(new.inhalt) > 25000000 then
    raise exception 'Der Posteingang ist gerade voll. Sobald dort ein paar Mitteilungen gelöscht sind, kommt dein Rezept an.';
  end if;
  return new;
end;
$$;

drop trigger if exists mitteilungen_begrenzen on public.mitteilungen;
create trigger mitteilungen_begrenzen before insert on public.mitteilungen
  for each row execute function public.mitteilungen_begrenzen();

-- ---------------------------------------------------------------------------
-- Rechte
-- ---------------------------------------------------------------------------
revoke all on function public.speicher_standard() from public, anon, authenticated;
revoke all on function public.daten_groesse(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.speicher_buchen(uuid, bigint, boolean) from public, anon, authenticated;
revoke all on function public.daten_speicher_neu() from public, anon, authenticated;
revoke all on function public.daten_speicher_geaendert() from public, anon, authenticated;
revoke all on function public.daten_speicher_weg() from public, anon, authenticated;
revoke all on function public.mitteilungen_begrenzen() from public, anon, authenticated;
revoke all on function public.daten_hochladen_teilweise(jsonb) from public, anon;
grant execute on function public.daten_hochladen_teilweise(jsonb) to authenticated;

commit;
