-- Day 5: the resource library (upload once) and assigning items to students.

create type public.resource_kind as enum ('document', 'video');

-- Folders the tutor makes to keep the library tidy, for example "Verbal reasoning".
create table public.library_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

-- One row per file in the library. The file itself is stored once, in private storage.
create table public.library_items (
  id uuid primary key default gen_random_uuid(),
  kind public.resource_kind not null default 'document',
  title text not null check (length(trim(title)) between 1 and 160),
  folder_id uuid references public.library_folders (id) on delete set null,
  topic text check (topic is null or length(topic) <= 80),
  year_group text check (year_group is null or length(year_group) <= 20),
  file_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);
create index library_items_folder_idx on public.library_items (folder_id);

-- An assignment is a link between one library item and one student. Nothing is copied.
-- Items sent together in one go share a batch, so the tutor sees them as one send.
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  item_id uuid not null references public.library_items (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  note text check (note is null or length(note) <= 500),
  due_on date,
  assigned_at timestamptz not null default now()
);
create index assignments_student_idx on public.assignments (student_id);
create index assignments_item_idx on public.assignments (item_id);
create index assignments_batch_idx on public.assignments (batch_id);

-- Who has opened each assignment, and when first.
create table public.assignment_opens (
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (assignment_id, user_id)
);

alter table public.library_folders enable row level security;
alter table public.library_items enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_opens enable row level security;

-- Folders: tutor only. Families never see how the library is organised.
create policy "tutor manages folders" on public.library_folders
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));

-- Assignments: the tutor manages all; a family reads only its own current child's.
create policy "tutor or own family reads assignments" on public.assignments
  for select to authenticated
  using ((select private.is_tutor()) or student_id in (select private.my_student_ids()));
create policy "tutor adds assignments" on public.assignments
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates assignments" on public.assignments
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes assignments" on public.assignments
  for delete to authenticated using ((select private.is_tutor()));

-- Library items: the tutor manages all; a family can read an item only while it is assigned
-- to its own current child. Everything else in the library is invisible to them.
create policy "tutor or assigned family reads items" on public.library_items
  for select to authenticated
  using (
    (select private.is_tutor())
    or id in (select a.item_id from public.assignments a where a.student_id in (select private.my_student_ids()))
  );
create policy "tutor adds items" on public.library_items
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates items" on public.library_items
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes items" on public.library_items
  for delete to authenticated using ((select private.is_tutor()));

-- Opened records: you record and see only your own; the tutor sees all.
create policy "tutor or self reads opens" on public.assignment_opens
  for select to authenticated
  using ((select private.is_tutor()) or user_id = (select auth.uid()));
create policy "mark own assignment as opened" on public.assignment_opens
  for insert to authenticated
  with check (user_id = (select auth.uid()) and assignment_id in (select a.id from public.assignments a));

revoke all on public.library_folders, public.library_items, public.assignments, public.assignment_opens from anon;

-- Private file storage for the library. Nothing in it has a public address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'library', 'library', false, 26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png', 'image/jpeg', 'text/plain'
  ]
);

-- Files: the tutor can do everything in the library bucket. A family can fetch a file only
-- while a library item pointing at it is assigned to its own current child.
create policy "tutor reads library files" on storage.objects
  for select to authenticated using (bucket_id = 'library' and (select private.is_tutor()));
create policy "tutor adds library files" on storage.objects
  for insert to authenticated with check (bucket_id = 'library' and (select private.is_tutor()));
create policy "tutor updates library files" on storage.objects
  for update to authenticated using (bucket_id = 'library' and (select private.is_tutor())) with check (bucket_id = 'library' and (select private.is_tutor()));
create policy "tutor deletes library files" on storage.objects
  for delete to authenticated using (bucket_id = 'library' and (select private.is_tutor()));
create policy "family reads assigned library files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'library'
    and exists (
      select 1 from public.library_items i
      join public.assignments a on a.item_id = i.id
      where i.file_path = storage.objects.name and a.student_id in (select private.my_student_ids())
    )
  );
