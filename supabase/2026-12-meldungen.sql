-- Nodoka: „Problem/Idee melden“ – Fehler und Hinweise aus der App
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken,
-- NACH 2026-12-vorschlaege.sql (dort steht die Tabelle "verwalter").
-- Darf mehrfach laufen.
--
-- Lesen kann die Meldungen nur, wer Verwalter ist. Die Liste zeigt nicht, von wem
-- sie stammen. Wird ein Konto gelöscht, verschwinden auch seine Meldungen.

create table if not exists public.meldungen (
  id           uuid        primary key default gen_random_uuid(),
  art          text        not null check (art in ('fehler', 'hinweis')),
  nachricht    text        not null check (char_length(nachricht) between 1 and 2000),
  -- App-Stand, Gerät und Browser; steht im Formular sichtbar dabei
  geraet       text        check (char_length(geraet) <= 200),
  erledigt     boolean     not null default false,
  erstellt_von uuid        not null references auth.users (id) on delete cascade,
  erstellt     timestamptz not null default now()
);
create index if not exists meldungen_person on public.meldungen (erstellt_von, erstellt);

-- Kein direkter Zugriff; alles läuft über die Funktionen unten
alter table public.meldungen enable row level security;
revoke all on public.meldungen from anon, authenticated;

-- Meldung abschicken. Grenze: 20 in 24 Stunden und 200 insgesamt pro Person.
create or replace function public.problem_melden(art text, nachricht text, geraet text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  inhalt text := btrim(coalesce(problem_melden.nachricht, ''), E' \t\r\n');
begin
  if ich is null then
    raise exception 'nicht angemeldet';
  end if;
  if inhalt = '' then
    raise exception 'Bitte schreib kurz, worum es geht.';
  end if;
  -- gleichzeitige Aufrufe derselben Person nacheinander, sonst greift die Grenze nicht
  perform pg_advisory_xact_lock(hashtextextended('meldungen:' || ich::text, 0));
  if (select count(*) from public.meldungen m where m.erstellt_von = ich and m.erstellt > now() - interval '24 hours') >= 20
     or (select count(*) from public.meldungen m where m.erstellt_von = ich) >= 200 then
    raise exception 'Du hast schon sehr viele Meldungen geschickt. Bitte versuch es später noch einmal.';
  end if;
  insert into public.meldungen (art, nachricht, geraet, erstellt_von)
  values (problem_melden.art, inhalt, left(problem_melden.geraet, 200), ich);
end;
$$;

-- Anzahl offener Meldungen; null = kein Verwalter
create or replace function public.meldungen_anzahl()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.ist_verwalter()
    then (select count(*)::integer from public.meldungen where not erledigt) end;
$$;

-- Neueste zuerst, höchstens 200; bewusst ohne Angabe, von wem sie stammen
create or replace function public.meldungen_liste(erledigte boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ist_verwalter() then
    raise exception 'Nur für die Verwaltung.';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.erstellt desc)
    from (
      select m.id, m.art, m.nachricht, m.geraet, m.erstellt
      from public.meldungen m
      where m.erledigt = meldungen_liste.erledigte
      order by m.erstellt desc
      limit 200
    ) x), '[]'::jsonb);
end;
$$;

-- Abhaken oder (fertig = false) wieder öffnen
create or replace function public.meldung_erledigen(meldung uuid, fertig boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.ist_verwalter() then
    raise exception 'Nur für die Verwaltung.';
  end if;
  update public.meldungen set erledigt = fertig where id = meldung;
end;
$$;

revoke all on function public.problem_melden(text, text, text) from public, anon;
revoke all on function public.meldungen_anzahl() from public, anon;
revoke all on function public.meldungen_liste(boolean) from public, anon;
revoke all on function public.meldung_erledigen(uuid, boolean) from public, anon;
grant execute on function public.problem_melden(text, text, text) to authenticated;
grant execute on function public.meldungen_anzahl() to authenticated;
grant execute on function public.meldungen_liste(boolean) to authenticated;
grant execute on function public.meldung_erledigen(uuid, boolean) to authenticated;
