-- Track: cloud copy of every account, entry and budget.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- One table holds all three kinds of record. The app keeps its own copy in the
-- browser and sends or receives only what changed.
create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('account', 'tx', 'budget')),
  id         text        not null,
  data       jsonb,                                -- null once deleted
  deleted    boolean     not null default false,
  updated_at bigint      not null,                 -- when the device made the change (ms)
  synced_at  timestamptz not null default now(),   -- when the server received it; devices pull by this
  primary key (user_id, kind, id)
);

create index if not exists records_pull_idx on public.records (user_id, kind, synced_at);

-- Newest change wins: an older write arriving late is ignored instead of
-- overwriting a newer one. Every accepted write gets a fresh synced_at.
create or replace function public.records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Each signed-in person sees and changes only their own rows.
alter table public.records enable row level security;

drop policy if exists "read own records" on public.records;
create policy "read own records" on public.records
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "add own records" on public.records;
create policy "add own records" on public.records
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "change own records" on public.records;
create policy "change own records" on public.records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Deletions are sent as updates (deleted = true), so no one needs a delete permission.
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;
