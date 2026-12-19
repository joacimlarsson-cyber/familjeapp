-- Familjeappen – steg 2: städschema och kalender
-- Kör efter 01_grund.sql. Går att köra flera gånger.

------------------------------------------------------------
-- STÄDNING
------------------------------------------------------------

-- Städlag: varje person är ett lag, utom Tilde och Vincent som delar
create table if not exists public.cleaning_units (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  member_ids  uuid[] not null,
  sort_order  int not null default 0
);

insert into public.cleaning_units (name, member_ids, sort_order)
select x.name, array(select id from public.members where name = any(x.names) order by sort_order), x.ord
from (values
  ('Joacim',           array['Joacim'],           1),
  ('Madeleine',        array['Madeleine'],        2),
  ('Robin',            array['Robin'],            3),
  ('Tim',              array['Tim'],              4),
  ('Eddie',            array['Eddie'],            5),
  ('Tilde & Vincent',  array['Tilde','Vincent'],  6)
) as x(name, names, ord)
on conflict (name) do nothing;

-- Lördagens områden (roterar varje vecka)
create table if not exists public.cleaning_areas (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  sort_order  int not null default 0
);

insert into public.cleaning_areas (name, sort_order) values
  ('Vindsvåningen', 1),
  ('Översta våningen', 2),
  ('Vardagsrum och kök', 3),
  ('Källaren', 4),
  ('Toaletterna', 5),
  ('Plocka i ordning grejer överallt', 6)
on conflict (name) do nothing;

-- Uppgifter för den som har städdag en vardag (admins kan ändra i appen)
create table if not exists public.cleaning_day_tasks (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  sort_order  int not null default 0
);

insert into public.cleaning_day_tasks (name, sort_order) values
  ('Plocka undan i kök och vardagsrum', 1),
  ('Töm och fyll diskmaskinen', 2),
  ('Torka av bänkar och matbord', 3),
  ('Ta ut sopor och återvinning vid behov', 4)
on conflict (name) do nothing;

-- Avbockningar. kind = 'day' (ref_id = uppgift) eller 'saturday' (ref_id = område)
create table if not exists public.cleaning_checks (
  id          uuid primary key default gen_random_uuid(),
  week_start  date not null,
  kind        text not null check (kind in ('day', 'saturday')),
  ref_id      uuid not null,
  unit_id     uuid not null references public.cleaning_units(id) on delete cascade,
  done_by     uuid not null references public.members(id) on delete cascade,
  done_at     timestamptz not null default now(),
  unique (week_start, kind, ref_id, unit_id)
);

-- Rotationen räknas från denna måndag
insert into public.settings (key, value) values
  ('cleaning_rotation_start', '2026-12-21'),
  ('cleaning_days', '1,2,3,4,5,0')        -- mån–fre + sön (0 = söndag)
on conflict (key) do nothing;

create or replace function public.in_unit(unit uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cleaning_units
    where id = unit and public.current_member_id() = any(member_ids)
  )
$$;

alter table public.cleaning_units     enable row level security;
alter table public.cleaning_areas     enable row level security;
alter table public.cleaning_day_tasks enable row level security;
alter table public.cleaning_checks    enable row level security;

drop policy if exists "read"   on public.cleaning_units;
drop policy if exists "admin"  on public.cleaning_units;
drop policy if exists "read"   on public.cleaning_areas;
drop policy if exists "admin"  on public.cleaning_areas;
drop policy if exists "read"   on public.cleaning_day_tasks;
drop policy if exists "admin"  on public.cleaning_day_tasks;
drop policy if exists "read"   on public.cleaning_checks;
drop policy if exists "check"  on public.cleaning_checks;
drop policy if exists "uncheck" on public.cleaning_checks;

create policy "read"  on public.cleaning_units     for select to authenticated using (true);
create policy "admin" on public.cleaning_units     for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "read"  on public.cleaning_areas     for select to authenticated using (true);
create policy "admin" on public.cleaning_areas     for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "read"  on public.cleaning_day_tasks for select to authenticated using (true);
create policy "admin" on public.cleaning_day_tasks for all    to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read"  on public.cleaning_checks for select to authenticated using (true);
-- Man bockar av för sitt eget lag (admins får bocka för alla)
create policy "check" on public.cleaning_checks for insert to authenticated
  with check (done_by = public.current_member_id() and (public.in_unit(unit_id) or public.is_admin()));
create policy "uncheck" on public.cleaning_checks for delete to authenticated
  using (public.in_unit(unit_id) or public.is_admin());

------------------------------------------------------------
-- KALENDER
------------------------------------------------------------

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  all_day     boolean not null default false,
  member_id   uuid references public.members(id) on delete set null, -- null = gemensam
  rrule       text,            -- t.ex. 'FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270601T000000Z'
  exdates     date[] not null default '{}',  -- inställda tillfällen i en serie
  location    text,
  notes       text,
  source_uid  text unique,     -- från importerad .ics, för att undvika dubbletter
  created_by  uuid references public.members(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (ends_at >= starts_at)
);

create index if not exists events_starts_idx on public.events (starts_at);

-- Hemlig nyckel för Outlook-prenumerationen
insert into public.settings (key, value)
values ('calendar_token', replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

alter table public.events enable row level security;

drop policy if exists "read"   on public.events;
drop policy if exists "create" on public.events;
drop policy if exists "change" on public.events;
drop policy if exists "remove" on public.events;

create policy "read"   on public.events for select to authenticated using (true);
create policy "create" on public.events for insert to authenticated
  with check (created_by = public.current_member_id());
-- Ändra/ta bort: den som skapade, den det gäller, eller admin
create policy "change" on public.events for update to authenticated
  using (created_by = public.current_member_id() or member_id = public.current_member_id() or member_id is null or public.is_admin());
create policy "remove" on public.events for delete to authenticated
  using (created_by = public.current_member_id() or member_id = public.current_member_id() or public.is_admin());

-- Behörigheter: tabellåtkomst för inloggade (RLS-reglerna ovan styr vilka rader)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
