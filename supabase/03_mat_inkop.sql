-- Familjeappen – steg 3: matansvar och inköpslistor
-- Kör efter 02_stadning_kalender.sql. Går att köra flera gånger.

------------------------------------------------------------
-- MATANSVAR
------------------------------------------------------------

-- Vem lagar mat vilken veckodag som standard (0 = söndag … 6 = lördag)
create table if not exists public.meal_defaults (
  weekday    int primary key check (weekday between 0 and 6),
  member_id  uuid references public.members(id) on delete set null
);

insert into public.meal_defaults (weekday) select g from generate_series(0, 6) g
on conflict (weekday) do nothing;

-- Ett specifikt datum: vem lagar och vad blir det
create table if not exists public.meals (
  date        date primary key,
  cook_id     uuid references public.members(id) on delete set null,
  dish        text,
  notes       text,
  updated_by  uuid references public.members(id) on delete set null,
  updated_at  timestamptz not null default now()
);

------------------------------------------------------------
-- INKÖPSLISTOR
------------------------------------------------------------

create table if not exists public.shopping_lists (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  responsible_id  uuid references public.members(id) on delete set null,
  due_date        date,
  done            boolean not null default false,
  copied_from     uuid references public.shopping_lists(id) on delete set null,
  created_by      uuid references public.members(id) on delete set null,
  created_at      timestamptz not null default now()
);

create table if not exists public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  list_id     uuid not null references public.shopping_lists(id) on delete cascade,
  name        text not null,
  quantity    text,
  checked     boolean not null default false,
  checked_by  uuid references public.members(id) on delete set null,
  checked_at  timestamptz,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists shopping_items_list_idx on public.shopping_items (list_id);

-- Kopiera en gammal lista: samma varor, inget avbockat
create or replace function public.copy_shopping_list(source uuid, new_name text, responsible uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  new_id uuid;
begin
  insert into public.shopping_lists (name, responsible_id, copied_from, created_by)
  values (new_name, responsible, source, public.current_member_id())
  returning id into new_id;

  insert into public.shopping_items (list_id, name, quantity, sort_order)
  select new_id, name, quantity, sort_order
  from public.shopping_items where list_id = source
  order by sort_order, created_at;

  return new_id;
end $$;

------------------------------------------------------------
-- BEHÖRIGHETER
------------------------------------------------------------

alter table public.meal_defaults  enable row level security;
alter table public.meals          enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;

drop policy if exists "read"   on public.meal_defaults;
drop policy if exists "admin"  on public.meal_defaults;
drop policy if exists "all"    on public.meals;
drop policy if exists "read"   on public.shopping_lists;
drop policy if exists "create" on public.shopping_lists;
drop policy if exists "change" on public.shopping_lists;
drop policy if exists "remove" on public.shopping_lists;
drop policy if exists "all"    on public.shopping_items;

create policy "read"  on public.meal_defaults for select to authenticated using (true);
create policy "admin" on public.meal_defaults for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- Alla i familjen får fylla i matsedeln och byta med varandra
create policy "all" on public.meals for all to authenticated
  using (public.current_member_id() is not null) with check (public.current_member_id() is not null);

create policy "read"   on public.shopping_lists for select to authenticated using (true);
create policy "create" on public.shopping_lists for insert to authenticated
  with check (created_by = public.current_member_id());
create policy "change" on public.shopping_lists for update to authenticated
  using (public.current_member_id() is not null);
create policy "remove" on public.shopping_lists for delete to authenticated
  using (created_by = public.current_member_id() or responsible_id = public.current_member_id() or public.is_admin());

-- Alla får lägga till och bocka av varor
create policy "all" on public.shopping_items for all to authenticated
  using (public.current_member_id() is not null) with check (public.current_member_id() is not null);

-- Behörigheter: tabellåtkomst för inloggade (RLS-reglerna ovan styr vilka rader)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.copy_shopping_list(uuid, text, uuid) to authenticated;
