-- Nachbau der Supabase-Umgebung (auth.uid(), Rollen) für lokale Tests. Nicht in Supabase ausführen!

do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant all on functions to anon, authenticated; alter default privileges in schema public grant all on sequences to anon, authenticated;
create schema auth; create schema extensions;
create table auth.users (id uuid primary key, email text, aud text, role text);
-- wie in Supabase
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
grant usage on schema auth, public, extensions to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a','a@example.org'),('00000000-0000-0000-0000-00000000000b','b@example.org'),('00000000-0000-0000-0000-00000000000c','c@example.org');
