-- Day 9: mock tests, tutor side.
-- Questions and answers are kept in separate tables on purpose. Nobody but the tutor can read
-- either yet. On day 10, a family will be able to read the QUESTIONS only once a timed sitting
-- has started, and the ANSWERS only after it has been handed in.
create type public.test_status as enum ('draft', 'ready');
create type public.question_kind as enum ('choice', 'short', 'written');

create table public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  instructions text check (instructions is null or length(instructions) <= 2000),
  minutes smallint not null default 30 check (minutes between 1 and 240),
  status public.test_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.test_questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.mock_tests (id) on delete cascade,
  position smallint not null check (position >= 1),
  kind public.question_kind not null,
  prompt text not null check (length(trim(prompt)) between 1 and 4000),
  options jsonb not null default '[]'::jsonb,
  marks smallint not null default 1 check (marks between 1 and 50)
);
create index test_questions_test_idx on public.test_questions (test_id, position);

create table public.test_answer_keys (
  question_id uuid primary key references public.test_questions (id) on delete cascade,
  correct_option smallint check (correct_option is null or correct_option >= 0),
  accepted text[] not null default '{}',
  mark_scheme text check (mark_scheme is null or length(mark_scheme) <= 4000)
);

create table public.test_assignments (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  test_id uuid not null references public.mock_tests (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  note text check (note is null or length(note) <= 500),
  available_on date not null default ((now() at time zone 'Europe/London')::date),
  due_on date,
  assigned_at timestamptz not null default now(),
  unique (test_id, student_id)
);
create index test_assignments_student_idx on public.test_assignments (student_id);

alter table public.mock_tests enable row level security;
alter table public.test_questions enable row level security;
alter table public.test_answer_keys enable row level security;
alter table public.test_assignments enable row level security;

create policy "tutor or own family reads test assignments" on public.test_assignments
  for select to authenticated
  using (
    (select private.is_tutor())
    or (student_id in (select private.my_student_ids()) and available_on <= (now() at time zone 'Europe/London')::date)
  );
create policy "tutor adds test assignments" on public.test_assignments
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates test assignments" on public.test_assignments
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes test assignments" on public.test_assignments
  for delete to authenticated using ((select private.is_tutor()));

-- A family can see that a test exists (title, instructions, time allowed) once it is given to
-- their child. Not the questions.
create policy "tutor or assigned family reads tests" on public.mock_tests
  for select to authenticated
  using (
    (select private.is_tutor())
    or (status = 'ready' and id in (select a.test_id from public.test_assignments a where a.student_id in (select private.my_student_ids())))
  );
create policy "tutor adds tests" on public.mock_tests
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates tests" on public.mock_tests
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes tests" on public.mock_tests
  for delete to authenticated using ((select private.is_tutor()));

create policy "tutor manages questions" on public.test_questions
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor manages answer keys" on public.test_answer_keys
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));

revoke all on public.mock_tests, public.test_questions, public.test_answer_keys, public.test_assignments from anon;
