-- Kcal-Tracker: Erweiterung für den Gesundheits-Tab (Dezember 2026)
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" drücken.
-- Danach immer 2026-12-vorschlaege.sql ausführen: Die ersetzt produkt_teilen() von hier
-- durch die Fassung, bei der neue Produkte erst geprüft werden.
-- Darf mehrfach laufen. Die Spalte ist auch in schema.sql enthalten (für neue Projekte).
--
-- Neu: Spalte produkte.mikro mit Nährstoffen vom Etikett (pro 100 g/ml), z. B.
-- {"MG": 10.8, "CA": 34.8}. Wer ein Produkt anlegt, kann alles ändern; alle anderen
-- dürfen nur fehlende Nährstoffe ergänzen (vorhandene Werte bleiben stehen).

alter table public.produkte add column if not exists mikro jsonb
  check (mikro is null or (jsonb_typeof(mikro) = 'object' and pg_column_size(mikro) < 4000));

-- Nur bekannte Nährstoffe mit Zahlen zwischen 0 und 100000 übernehmen
create or replace function public.mikro_saeubern(j jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select nullif(coalesce(jsonb_object_agg(e.k, e.v), '{}'::jsonb), '{}'::jsonb)
  from jsonb_each(case when jsonb_typeof(j) = 'object' then j else '{}'::jsonb end) as e(k, v)
  where e.k = any (array['FIBT','NACL','FASAT','SUGAR','CA','MG','K','FE','ZN','ID','FOL','VITC','VITB12',
                         'VITAA','VITE','THIA','RIBF','NIAEQ','VITB6','ALA','EPADHA','VITD','VITK'])
    and jsonb_typeof(e.v) = 'number'
    and (e.v #>> '{}')::numeric between 0 and 100000;
$$;

revoke all on function public.mikro_saeubern(jsonb) from public, anon;
grant execute on function public.mikro_saeubern(jsonb) to authenticated;

create or replace function public.produkt_teilen(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  code text := nullif(regexp_replace(coalesce(p ->> 'barcode', ''), '\D', '', 'g'), '');
  m jsonb := public.mikro_saeubern(p -> 'mikro');
begin
  if ich is null then
    raise exception 'nicht angemeldet';
  end if;

  if code is not null then
    insert into public.produkte (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von)
    values (code, p ->> 'name', p ->> 'marke', coalesce(p ->> 'basis', 'g'), (p ->> 'kcal100')::real,
            (p ->> 'e100')::real, (p ->> 'f100')::real, (p ->> 'kh100')::real,
            coalesce(p -> 'einheiten', '[]'::jsonb), m, p ->> 'lokale_id', ich)
    on conflict (barcode) where barcode is not null do update
      set name = excluded.name, marke = excluded.marke, basis = excluded.basis,
          kcal100 = excluded.kcal100, e100 = excluded.e100, f100 = excluded.f100, kh100 = excluded.kh100,
          einheiten = excluded.einheiten,
          mikro = nullif(coalesce(public.produkte.mikro, '{}'::jsonb) || coalesce(excluded.mikro, '{}'::jsonb), '{}'::jsonb),
          geaendert = now()
      where public.produkte.erstellt_von = ich;
    -- Produkt von jemand anderem: nur fehlende Nährstoffe ergänzen
    if m is not null then
      update public.produkte
        set mikro = m || coalesce(mikro, '{}'::jsonb), geaendert = now()
        where barcode = code and erstellt_von is distinct from ich
          and not (coalesce(mikro, '{}'::jsonb) ?& array(select jsonb_object_keys(m)));
    end if;
  else
    insert into public.produkte (barcode, name, marke, basis, kcal100, e100, f100, kh100, einheiten, mikro, lokale_id, erstellt_von)
    values (null, p ->> 'name', p ->> 'marke', coalesce(p ->> 'basis', 'g'), (p ->> 'kcal100')::real,
            (p ->> 'e100')::real, (p ->> 'f100')::real, (p ->> 'kh100')::real,
            coalesce(p -> 'einheiten', '[]'::jsonb), m, p ->> 'lokale_id', ich)
    on conflict (erstellt_von, lokale_id) where barcode is null do update
      set name = excluded.name, marke = excluded.marke, basis = excluded.basis,
          kcal100 = excluded.kcal100, e100 = excluded.e100, f100 = excluded.f100, kh100 = excluded.kh100,
          einheiten = excluded.einheiten,
          mikro = nullif(coalesce(public.produkte.mikro, '{}'::jsonb) || coalesce(excluded.mikro, '{}'::jsonb), '{}'::jsonb),
          geaendert = now();
  end if;
end;
$$;

revoke all on function public.produkt_teilen(jsonb) from public, anon;
grant execute on function public.produkt_teilen(jsonb) to authenticated;
