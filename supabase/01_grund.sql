-- Familjeappen – steg 1: familjemedlemmar, roller och färger
-- Kör hela filen i Supabase: SQL Editor > New query > klistra in > Run.

create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  birth_year  int,
  color       text not null,
  is_admin    boolean not null default false,
  email       text unique,
  user_id     uuid unique references auth.users(id) on delete set null,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- Färg för gemensamma saker (kalender m.m.)
create table if not exists public.settings (
  key   text primary key,
  value text not null
);

insert into public.settings (key, value) values ('shared_color', '#64748b')
on conflict (key) do nothing;

insert into public.members (name, birth_year, color, is_admin, sort_order) values
  ('Joacim',    null, '#2563eb', true,  1),
  ('Madeleine', null, '#db2777', true,  2),
  ('Robin',     2005, '#16a34a', false, 3),
  ('Tim',       2008, '#ea580c', false, 4),
  ('Eddie',     2011, '#9333ea', false, 5),
  ('Tilde',     2015, '#e11d48', false, 6),
  ('Vincent',   2019, '#0891b2', false, 7)
on conflict (name) do nothing;

-- Hjälpfunktioner
create or replace function public.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.members where user_id = auth.uid()), false)
$$;

-- När ett konto skapas kopplas det till rätt familjemedlem via e-post
create or replace function public.link_member_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.members set user_id = new.id
  where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.link_member_on_signup();

-- Behörigheter: alla inloggade ser familjen, bara admins ändrar
alter table public.members  enable row level security;
alter table public.settings enable row level security;

drop policy if exists "members_read"   on public.members;
drop policy if exists "members_admin"  on public.members;
drop policy if exists "settings_read"  on public.settings;
drop policy if exists "settings_admin" on public.settings;

create policy "members_read"  on public.members for select to authenticated using (true);
create policy "members_admin" on public.members for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "settings_read"  on public.settings for select to authenticated using (true);
create policy "settings_admin" on public.settings for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- Behörigheter: tabellåtkomst för inloggade (RLS-reglerna ovan styr vilka rader)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- ===== ENGÅNGSSTEG: koppla din e-post som första administratör =====
-- Byt ut adresserna nedan mot era riktiga innan du kör filen.
update public.members set email = 'joacim@example.com'    where name = 'Joacim'    and email is null;
update public.members set email = 'madeleine@example.com' where name = 'Madeleine' and email is null;
-- Om kontot redan finns i Authentication kopplas det direkt:
update public.members m set user_id = u.id
from auth.users u
where lower(u.email) = lower(m.email) and m.user_id is null;
