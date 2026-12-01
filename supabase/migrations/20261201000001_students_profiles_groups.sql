-- Day 2: fuller student and parent records, groups, and a record of when a student left.

-- Contact details for a login. Email is the sign-in address (never used for notifications);
-- phone is the mobile number used for text or WhatsApp notices.
alter table public.profiles
  add column email text,
  add column phone text;

update public.profiles p set email = u.email
from auth.users u where u.id = p.id;

-- When a student stopped. Set together with status = 'left'.
alter table public.students
  add column left_at timestamptz,
  add column notes text;

update public.students set left_at = now() where status = 'left';

-- Groups let the tutor send work or messages to several students at once.
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.student_groups (
  student_id uuid not null references public.students (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  primary key (student_id, group_id)
);
create index student_groups_group_id_idx on public.student_groups (group_id);

alter table public.groups enable row level security;
alter table public.student_groups enable row level security;

-- Groups are the tutor's own organising tool. Families never see them.
create policy "tutor reads groups" on public.groups
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor adds groups" on public.groups
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates groups" on public.groups
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes groups" on public.groups
  for delete to authenticated using ((select private.is_tutor()));

create policy "tutor reads group members" on public.student_groups
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor adds group members" on public.student_groups
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor removes group members" on public.student_groups
  for delete to authenticated using ((select private.is_tutor()));

revoke all on public.groups, public.student_groups from anon;

-- Sample data for testing: two groups and mobile numbers on the made-up parents.
-- (Numbers are from the range Ofcom reserves for drama, so they can never reach a real phone.)
insert into public.groups (name) values ('English'), ('Maths');
insert into public.student_groups (student_id, group_id)
select s.id, g.id from public.students s
join public.groups g on g.name = case s.year_group when 'Year 4' then 'English' else 'Maths' end
where s.status = 'current';

update public.profiles set phone = '+44 7700 900101' where full_name = 'Hazel Oakley';
update public.profiles set phone = '+44 7700 900102' where full_name = 'Jasper Birch';
update public.profiles set phone = '+44 7700 900103' where full_name = 'Clementine Maple';
