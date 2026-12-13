-- Day 13: data protection. How long ex-students' records are kept, and a log of every time
-- a family's records were exported or deleted (so there is an answer if anyone ever asks).

create table public.portal_settings (
  id boolean primary key default true check (id),
  -- After this many months the portal reminds the tutor to delete an ex-student's records.
  -- Nothing is ever deleted automatically: she decides, family by family.
  keep_leavers_months smallint not null default 12 check (keep_leavers_months between 1 and 84),
  updated_at timestamptz not null default now()
);
insert into public.portal_settings (id) values (true);

create type public.data_action as enum ('export', 'delete');

-- The detail never names a deleted child: a deletion is recorded as a date and a count only.
create table public.data_actions (
  id uuid primary key default gen_random_uuid(),
  action public.data_action not null,
  detail text not null check (length(detail) between 1 and 300),
  created_at timestamptz not null default now()
);

alter table public.portal_settings enable row level security;
alter table public.data_actions enable row level security;

create policy "tutor reads portal settings" on public.portal_settings
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor changes portal settings" on public.portal_settings
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));

-- The log can be added to and read, never changed or removed.
create policy "tutor reads the data log" on public.data_actions
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor adds to the data log" on public.data_actions
  for insert to authenticated with check ((select private.is_tutor()));

revoke all on public.portal_settings, public.data_actions from anon;
