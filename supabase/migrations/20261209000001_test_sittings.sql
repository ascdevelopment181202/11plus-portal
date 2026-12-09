-- Day 10: sitting a mock test (paper first, on screen when the tutor allows it), handing in, marking and results.
alter table public.mock_tests add column allow_on_screen boolean not null default false;

create type public.sitting_mode as enum ('paper', 'screen');

create table public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.test_assignments (id) on delete cascade,
  test_id uuid not null references public.mock_tests (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  mode public.sitting_mode not null default 'paper',
  minutes smallint not null check (minutes between 1 and 240),
  started_at timestamptz not null default now(),
  started_by uuid default auth.uid() references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  marked_at timestamptz,
  score smallint,
  out_of smallint,
  feedback text check (feedback is null or length(feedback) <= 2000)
);
create index test_attempts_student_idx on public.test_attempts (student_id);
create index test_attempts_test_idx on public.test_attempts (test_id);

create table public.test_responses (
  attempt_id uuid not null references public.test_attempts (id) on delete cascade,
  question_id uuid not null references public.test_questions (id) on delete cascade,
  answer text check (answer is null or length(answer) <= 4000),
  choice smallint check (choice is null or choice between 0 and 5),
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create table public.test_marks (
  attempt_id uuid not null references public.test_attempts (id) on delete cascade,
  question_id uuid not null references public.test_questions (id) on delete cascade,
  awarded smallint not null check (awarded between 0 and 50),
  auto boolean not null default false,
  comment text check (comment is null or length(comment) <= 1000),
  primary key (attempt_id, question_id)
);

create table public.test_uploads (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.test_attempts (id) on delete cascade,
  file_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index test_uploads_attempt_idx on public.test_uploads (attempt_id);

alter table public.test_attempts enable row level security;
alter table public.test_responses enable row level security;
alter table public.test_marks enable row level security;
alter table public.test_uploads enable row level security;

create policy "tutor or own family reads attempts" on public.test_attempts
  for select to authenticated
  using ((select private.is_tutor()) or student_id in (select private.my_student_ids()));
create policy "family starts a test given to its child" on public.test_attempts
  for insert to authenticated
  with check (
    student_id in (select private.my_student_ids())
    and submitted_at is null and marked_at is null and score is null and out_of is null and feedback is null
    and exists (
      select 1 from public.test_assignments a
      join public.mock_tests t on t.id = a.test_id
      where a.id = assignment_id and a.student_id = test_attempts.student_id and a.test_id = test_attempts.test_id
        and t.status = 'ready' and t.minutes = test_attempts.minutes
        and (test_attempts.mode = 'paper' or t.allow_on_screen)
    )
  );
create policy "tutor updates attempts" on public.test_attempts
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes attempts" on public.test_attempts
  for delete to authenticated using ((select private.is_tutor()));

create policy "family reads questions once a sitting has started" on public.test_questions
  for select to authenticated
  using (test_id in (select at.test_id from public.test_attempts at where at.student_id in (select private.my_student_ids())));

create policy "family reads answers once the result is released" on public.test_answer_keys
  for select to authenticated
  using (
    question_id in (
      select q.id from public.test_questions q
      join public.test_attempts at on at.test_id = q.test_id
      where at.marked_at is not null and at.student_id in (select private.my_student_ids())
    )
  );

create policy "tutor or own family reads responses" on public.test_responses
  for select to authenticated
  using ((select private.is_tutor()) or attempt_id in (select at.id from public.test_attempts at where at.student_id in (select private.my_student_ids())));
create policy "family answers during an on-screen sitting" on public.test_responses
  for insert to authenticated
  with check (
    attempt_id in (
      select at.id from public.test_attempts at
      where at.student_id in (select private.my_student_ids()) and at.mode = 'screen' and at.submitted_at is null
        and now() <= at.started_at + make_interval(mins => at.minutes) + interval '60 seconds'
    )
    and question_id in (select q.id from public.test_questions q join public.test_attempts at on at.test_id = q.test_id where at.id = attempt_id)
  );
create policy "family changes answers during an on-screen sitting" on public.test_responses
  for update to authenticated
  using (
    attempt_id in (
      select at.id from public.test_attempts at
      where at.student_id in (select private.my_student_ids()) and at.mode = 'screen' and at.submitted_at is null
        and now() <= at.started_at + make_interval(mins => at.minutes) + interval '60 seconds'
    )
  )
  with check (
    attempt_id in (
      select at.id from public.test_attempts at
      where at.student_id in (select private.my_student_ids()) and at.mode = 'screen' and at.submitted_at is null
        and now() <= at.started_at + make_interval(mins => at.minutes) + interval '60 seconds'
    )
  );

create policy "tutor manages marks" on public.test_marks
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "family reads marks once the result is released" on public.test_marks
  for select to authenticated
  using (attempt_id in (select at.id from public.test_attempts at where at.marked_at is not null and at.student_id in (select private.my_student_ids())));

create policy "tutor or own family reads uploads" on public.test_uploads
  for select to authenticated
  using ((select private.is_tutor()) or attempt_id in (select at.id from public.test_attempts at where at.student_id in (select private.my_student_ids())));
create policy "family adds photos before handing in" on public.test_uploads
  for insert to authenticated
  with check (attempt_id in (select at.id from public.test_attempts at where at.student_id in (select private.my_student_ids()) and at.submitted_at is null));
create policy "family removes photos before handing in" on public.test_uploads
  for delete to authenticated
  using (attempt_id in (select at.id from public.test_attempts at where at.student_id in (select private.my_student_ids()) and at.submitted_at is null));
create policy "tutor removes uploads" on public.test_uploads
  for delete to authenticated using ((select private.is_tutor()));

revoke all on public.test_attempts, public.test_responses, public.test_marks, public.test_uploads from anon;

create or replace function public.hand_in_test(p_attempt uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts%rowtype;
begin
  select * into v_attempt from public.test_attempts where id = p_attempt;
  if not found or v_attempt.student_id not in (select private.my_student_ids()) then
    raise exception 'not allowed';
  end if;
  if v_attempt.submitted_at is not null then
    return;
  end if;
  if v_attempt.mode = 'paper' and not exists (select 1 from public.test_uploads u where u.attempt_id = p_attempt) then
    raise exception 'no photos';
  end if;
  update public.test_attempts set submitted_at = now() where id = p_attempt;
  if v_attempt.mode = 'screen' then
    insert into public.test_marks (attempt_id, question_id, awarded, auto)
    select p_attempt, q.id,
      case
        when q.kind = 'choice' and r.choice is not null and r.choice = k.correct_option then q.marks
        when q.kind = 'short' and r.answer is not null
          and lower(regexp_replace(btrim(r.answer), '\s+', ' ', 'g')) in (select lower(regexp_replace(btrim(a), '\s+', ' ', 'g')) from unnest(k.accepted) as a) then q.marks
        else 0
      end,
      true
    from public.test_questions q
    left join public.test_answer_keys k on k.question_id = q.id
    left join public.test_responses r on r.question_id = q.id and r.attempt_id = p_attempt
    where q.test_id = v_attempt.test_id and q.kind in ('choice', 'short')
    on conflict (attempt_id, question_id) do nothing;
  end if;
end;
$$;
revoke all on function public.hand_in_test(uuid) from public, anon;
grant execute on function public.hand_in_test(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('test-uploads', 'test-uploads', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']);

create policy "tutor reads answer sheet photos" on storage.objects
  for select to authenticated using (bucket_id = 'test-uploads' and (select private.is_tutor()));
create policy "tutor deletes answer sheet photos" on storage.objects
  for delete to authenticated using (bucket_id = 'test-uploads' and (select private.is_tutor()));
create policy "family reads own answer sheet photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'test-uploads'
    and (storage.foldername(name))[2] in (select at.id::text from public.test_attempts at where at.student_id in (select private.my_student_ids()))
  );
create policy "family adds answer sheet photos before handing in" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'test-uploads'
    and (storage.foldername(name))[1] = 'attempts'
    and (storage.foldername(name))[2] in (select at.id::text from public.test_attempts at where at.student_id in (select private.my_student_ids()) and at.submitted_at is null)
  );
create policy "family removes answer sheet photos before handing in" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'test-uploads'
    and (storage.foldername(name))[2] in (select at.id::text from public.test_attempts at where at.student_id in (select private.my_student_ids()) and at.submitted_at is null)
  );
