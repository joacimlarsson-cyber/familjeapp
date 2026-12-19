-- Familjeappen – steg 4: chatt, skulder, planerade arbeten och notiser
-- Kör efter 03_mat_inkop.sql. Går att köra flera gånger.

------------------------------------------------------------
-- CHATT
------------------------------------------------------------

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.members(id) on delete cascade,
  body        text,
  image_path  text,         -- sökväg i lagringen "chat"
  created_at  timestamptz not null default now(),
  check (coalesce(body, '') <> '' or image_path is not null)
);

create index if not exists chat_messages_created_idx on public.chat_messages (created_at desc);

-- När var och en senast läste chatten (för olästa-märket)
create table if not exists public.chat_reads (
  member_id     uuid primary key references public.members(id) on delete cascade,
  last_read_at  timestamptz not null default now()
);

alter table public.chat_messages enable row level security;
alter table public.chat_reads    enable row level security;

drop policy if exists "read"   on public.chat_messages;
drop policy if exists "write"  on public.chat_messages;
drop policy if exists "remove" on public.chat_messages;
drop policy if exists "own"    on public.chat_reads;

create policy "read"   on public.chat_messages for select to authenticated using (public.current_member_id() is not null);
create policy "write"  on public.chat_messages for insert to authenticated with check (author_id = public.current_member_id());
create policy "remove" on public.chat_messages for delete to authenticated using (author_id = public.current_member_id() or public.is_admin());
create policy "own"    on public.chat_reads    for all    to authenticated
  using (member_id = public.current_member_id()) with check (member_id = public.current_member_id());

-- Nya meddelanden skickas direkt till alla öppna appar
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- Bilder: privat lagring som bara familjen kommer åt
insert into storage.buckets (id, name, public) values ('chat', 'chat', false)
on conflict (id) do nothing;

drop policy if exists "chat_read"   on storage.objects;
drop policy if exists "chat_upload" on storage.objects;
drop policy if exists "chat_delete" on storage.objects;
create policy "chat_read"   on storage.objects for select to authenticated
  using (bucket_id = 'chat' and public.current_member_id() is not null);
create policy "chat_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and public.current_member_id() is not null);
create policy "chat_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and (owner_id = auth.uid()::text or public.is_admin()));

------------------------------------------------------------
-- SKULDER
------------------------------------------------------------
-- Varje rad betyder: payer gav pengar till/för receiver, så receiver är skyldig payer.
-- kind = 'expense' (lagt ut för någon) eller 'payment' (betalat tillbaka).

create table if not exists public.money_transactions (
  id           uuid primary key default gen_random_uuid(),
  payer_id     uuid not null references public.members(id) on delete cascade,
  receiver_id  uuid not null references public.members(id) on delete cascade,
  amount       numeric(10, 2) not null check (amount > 0),
  kind         text not null check (kind in ('expense', 'payment')),
  description  text,
  happened_on  date not null default current_date,
  created_by   uuid references public.members(id) on delete set null,
  created_at   timestamptz not null default now(),
  check (payer_id <> receiver_id)
);

alter table public.money_transactions enable row level security;

drop policy if exists "read"   on public.money_transactions;
drop policy if exists "write"  on public.money_transactions;
drop policy if exists "remove" on public.money_transactions;

create policy "read"   on public.money_transactions for select to authenticated using (public.current_member_id() is not null);
-- Man får bara registrera saker man själv är inblandad i (admins får allt)
create policy "write"  on public.money_transactions for insert to authenticated
  with check (created_by = public.current_member_id()
    and (public.current_member_id() in (payer_id, receiver_id) or public.is_admin()));
create policy "remove" on public.money_transactions for delete to authenticated
  using (created_by = public.current_member_id() or public.is_admin());

------------------------------------------------------------
-- PLANERADE ARBETEN
------------------------------------------------------------

create table if not exists public.projects (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  description     text,
  place           text,
  status          text not null default 'planned' check (status in ('idea', 'planned', 'ongoing', 'done')),
  planned_start   date,
  planned_end     date,
  responsible_id  uuid references public.members(id) on delete set null,
  estimated_cost  numeric(10, 2),
  event_id        uuid references public.events(id) on delete set null,
  created_by      uuid references public.members(id) on delete set null,
  created_at      timestamptz not null default now()
);

create table if not exists public.project_tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  title       text not null,
  done        boolean not null default false,
  sort_order  int not null default 0
);

alter table public.projects      enable row level security;
alter table public.project_tasks enable row level security;

drop policy if exists "all" on public.projects;
drop policy if exists "all" on public.project_tasks;
create policy "all" on public.projects      for all to authenticated
  using (public.current_member_id() is not null) with check (public.current_member_id() is not null);
create policy "all" on public.project_tasks for all to authenticated
  using (public.current_member_id() is not null) with check (public.current_member_id() is not null);

------------------------------------------------------------
-- NOTISER (web push)
------------------------------------------------------------

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.members(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
drop policy if exists "own" on public.push_subscriptions;
create policy "own" on public.push_subscriptions for all to authenticated
  using (member_id = public.current_member_id()) with check (member_id = public.current_member_id());

-- Behörigheter: tabellåtkomst för inloggade (RLS-reglerna ovan styr vilka rader)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
