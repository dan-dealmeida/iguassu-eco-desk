-- ============================================================================
-- Iguassu Eco Hostel — Schema Supabase (PostgreSQL + Realtime + RLS)
-- ============================================================================
-- Execute este script completo no SQL Editor do seu projeto Supabase.
-- Ele é idempotente: pode ser executado novamente com segurança.
-- ============================================================================

-- 1. Tabela de Quartos (01–14, Casinha da Vovó 15–17 como unidade única, 18–27)
create table if not exists public.rooms (
  id smallint primary key check (id between 1 and 27),
  room_number text not null unique,
  group_name text null,
  sort_order smallint not null unique,
  is_active boolean not null default true
);

alter table public.rooms
  add column if not exists is_active boolean not null default true;

comment on table public.rooms is 'Cadastro fixo das 25 unidades ativas do Iguassu Eco Hostel (01–14, 15–17 Casinha da Vovó, 18–27).';

-- Pré-popula os quartos individuais (01–14, 18–27) e a Casinha da Vovó (id 15, "15–17") como unidade única
insert into public.rooms (id, room_number, group_name, sort_order, is_active)
select
  n::smallint as id,
  case
    when n = 15 then '15–17'
    else lpad(n::text, 2, '0')
  end as room_number,
  case
    when n = 15 then 'Casinha da Vovó'
    else null
  end as group_name,
  n::smallint as sort_order,
  n not in (16, 17) as is_active
from generate_series(1, 27) as n
on conflict (id) do update
set
  room_number = excluded.room_number,
  group_name  = excluded.group_name,
  sort_order  = excluded.sort_order,
  is_active   = excluded.is_active;

-- 2. Tabela de Status Diário dos Quartos
create table if not exists public.daily_status (
  id uuid primary key default gen_random_uuid(),
  room_id smallint not null references public.rooms(id) on delete cascade,
  status_date date not null,
  scenario text not null default 'vacant'
    check (scenario in ('stayover', 'checkout', 'turnover', 'checkin', 'vacant', 'blocked')),
  towels smallint not null default 0 check (towels >= 0 and towels <= 30),
  guests_count smallint not null default 0 check (guests_count >= 0 and guests_count <= 30),
  blocked_reason text not null default '',
  notes text not null default '',
  checkout_done boolean not null default false,
  checkin_done boolean not null default false,
  checkout_notes text not null default '',
  checkin_notes text not null default '',
  updated_at timestamptz not null default now(),
  constraint daily_status_room_date_unique unique (room_id, status_date)
);

-- Garante migração idempotente caso a tabela já exista sem os campos de checklist
alter table public.daily_status
  add column if not exists checkout_done boolean not null default false,
  add column if not exists checkin_done boolean not null default false,
  add column if not exists checkout_notes text not null default '',
  add column if not exists checkin_notes text not null default '';

comment on table public.daily_status is 'Status operacional diário de cada quarto para a recepção e planilha de limpeza.';

create index if not exists idx_daily_status_date_room
  on public.daily_status (status_date, room_id);

-- Trigger para manter updated_at sempre atualizado
create or replace function public.set_daily_status_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_daily_status_updated_at on public.daily_status;
create trigger trg_daily_status_updated_at
  before update on public.daily_status
  for each row
  execute function public.set_daily_status_updated_at();

-- 3. Ativar Supabase Realtime na tabela daily_status
alter table public.daily_status replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'daily_status'
  ) then
    alter publication supabase_realtime add table public.daily_status;
  end if;
end
$$;

-- 4. Permissões da Data API & Row Level Security (RLS)
-- Observação: O acesso ao painel é protegido pelo PIN compartilhado da recepção
-- (VITE_APP_PIN). As políticas abaixo permitem leitura dos quartos e leitura/escrita
-- do status diário pela chave pública do frontend da recepção.
grant usage on schema public to anon, authenticated;
grant select on table public.rooms to anon, authenticated;
grant select, insert, update, delete on table public.daily_status to anon, authenticated;

alter table public.rooms enable row level security;
alter table public.daily_status enable row level security;

drop policy if exists "rooms_select_all" on public.rooms;
create policy "rooms_select_all"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "daily_status_select_all" on public.daily_status;
create policy "daily_status_select_all"
  on public.daily_status
  for select
  to anon, authenticated
  using (true);

drop policy if exists "daily_status_insert_all" on public.daily_status;
create policy "daily_status_insert_all"
  on public.daily_status
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "daily_status_update_all" on public.daily_status;
create policy "daily_status_update_all"
  on public.daily_status
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "daily_status_delete_all" on public.daily_status;
create policy "daily_status_delete_all"
  on public.daily_status
  for delete
  to anon, authenticated
  using (true);

-- 5. Tabela de Transfers (Solicitações WhatsApp & Calendário Confirmado)
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  transfer_date date not null,
  transfer_time text not null check (transfer_time ~ '^\d{2}:\d{2}$'),
  return_time text not null default '' check (return_time = '' or return_time ~ '^\d{2}:\d{2}$'),
  guest_name text not null check (char_length(trim(guest_name)) > 0),
  passengers smallint not null default 1 check (passengers between 1 and 60),
  origin text not null check (char_length(trim(origin)) > 0),
  stops text[] not null default '{}'::text[],
  destination text not null check (char_length(trim(destination)) > 0),
  price numeric(10, 2) not null default 0 check (price >= 0),
  flight_number text not null default '',
  sold_by text not null default '',
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transfers
  add column if not exists sold_by text not null default '',
  add column if not exists return_time text not null default ''
    check (return_time = '' or return_time ~ '^\d{2}:\d{2}$');

comment on table public.transfers is 'Agendamentos e solicitações de transfer de hóspedes do Iguassu Eco Hostel.';

create index if not exists idx_transfers_date_time
  on public.transfers (transfer_date, transfer_time);

create index if not exists idx_transfers_pending
  on public.transfers (transfer_date, transfer_time)
  where status = 'pending';

drop trigger if exists trg_transfers_updated_at on public.transfers;
create trigger trg_transfers_updated_at
  before update on public.transfers
  for each row
  execute function public.set_daily_status_updated_at();

alter table public.transfers replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transfers'
  ) then
    alter publication supabase_realtime add table public.transfers;
  end if;
end
$$;

grant select, insert, update, delete on table public.transfers to anon, authenticated;

alter table public.transfers enable row level security;

drop policy if exists "transfers_select_all" on public.transfers;
create policy "transfers_select_all"
  on public.transfers
  for select
  to anon, authenticated
  using (true);

drop policy if exists "transfers_insert_all" on public.transfers;
create policy "transfers_insert_all"
  on public.transfers
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "transfers_update_all" on public.transfers;
create policy "transfers_update_all"
  on public.transfers
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "transfers_delete_all" on public.transfers;
create policy "transfers_delete_all"
  on public.transfers
  for delete
  to anon, authenticated
  using (true);

-- 6. Tabela de Notas da Recepção (Notas Simples e Notas com Check)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  note_type text not null default 'simple' check (note_type in ('simple', 'checklist')),
  content text not null default '',
  items jsonb not null default '[]'::jsonb,
  color text not null default 'yellow' check (color in ('yellow', 'emerald', 'sky', 'rose', 'stone')),
  pinned boolean not null default false,
  created_by text not null default '',
  assigned_to text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes
  add column if not exists assigned_to text not null default '';

comment on table public.notes is 'Notas simples e notas com checklist da recepção do Iguassu Eco Hostel.';

create index if not exists idx_notes_pinned_updated
  on public.notes (pinned desc, updated_at desc);

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at
  before update on public.notes
  for each row
  execute function public.set_daily_status_updated_at();

alter table public.notes replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notes'
  ) then
    alter publication supabase_realtime add table public.notes;
  end if;
end
$$;

grant select, insert, update, delete on table public.notes to anon, authenticated;

alter table public.notes enable row level security;

drop policy if exists "notes_select_all" on public.notes;
create policy "notes_select_all"
  on public.notes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "notes_insert_all" on public.notes;
create policy "notes_insert_all"
  on public.notes
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "notes_update_all" on public.notes;
create policy "notes_update_all"
  on public.notes
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "notes_delete_all" on public.notes;
create policy "notes_delete_all"
  on public.notes
  for delete
  to anon, authenticated
  using (true);
