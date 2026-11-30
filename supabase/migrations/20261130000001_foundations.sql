-- Day 1 foundations: roles, people, and the base security rules.
-- Every table has row-level security. The tutor sees everything; a family sees only its own child.

create schema if not exists private;

create type public.app_role as enum ('tutor', 'parent', 'student');
create type public.student_status as enum ('current', 'left');

-- One row per login (tutor, parent or student), linked to Supabase Auth.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  full_name text not null check (length(trim(full_name)) > 0),
  created_at timestamptz not null default now()
);

-- One row per child taught. status = 'left' marks an ex-student and removes family access.
create table public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) > 0),
  year_group text,
  status public.student_status not null default 'current',
  user_id uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Which parents belong to which child.
create table public.student_parents (
  student_id uuid not null references public.students (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  primary key (student_id, parent_id)
);
create index student_parents_parent_id_idx on public.student_parents (parent_id);

-- Helper functions used by the security rules. They live in a schema that is not exposed
-- through the API, and run with definer rights so the rules do not recurse.
create function private.is_tutor() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'tutor'
  );
$$;

-- The children the signed-in parent or student may see. Ex-students are excluded.
create function private.my_student_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select s.id from public.students s
  where s.user_id = (select auth.uid()) and s.status = 'current'
  union
  select sp.student_id
  from public.student_parents sp
  join public.students s on s.id = sp.student_id
  where sp.parent_id = (select auth.uid()) and s.status = 'current';
$$;

revoke all on function private.is_tutor() from public, anon;
revoke all on function private.my_student_ids() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_tutor() to authenticated;
grant execute on function private.my_student_ids() to authenticated;

alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.student_parents enable row level security;

-- profiles: you can read your own; the tutor can read and edit all. Nobody can change their own role.
create policy "read own profile or tutor reads all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_tutor()));
create policy "tutor updates profiles" on public.profiles
  for update to authenticated
  using ((select private.is_tutor())) with check ((select private.is_tutor()));

-- students: the tutor manages all; a family reads only its own current child.
create policy "tutor or own family reads students" on public.students
  for select to authenticated
  using ((select private.is_tutor()) or id in (select private.my_student_ids()));
create policy "tutor adds students" on public.students
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates students" on public.students
  for update to authenticated
  using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes students" on public.students
  for delete to authenticated using ((select private.is_tutor()));

-- student_parents: the tutor manages all; a parent reads only their own links.
create policy "tutor or own parent reads links" on public.student_parents
  for select to authenticated
  using ((select private.is_tutor()) or parent_id = (select auth.uid()));
create policy "tutor adds links" on public.student_parents
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor deletes links" on public.student_parents
  for delete to authenticated using ((select private.is_tutor()));

-- No access at all for visitors who are not signed in.
revoke all on public.profiles, public.students, public.student_parents from anon;
