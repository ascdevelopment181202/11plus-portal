-- Day 11: handing worksheets back and getting them marked. Paper first, like the mock tests:
-- the child does the worksheet by hand and the family uploads a photo of it. Typing the answers
-- in the portal is an extra the tutor can allow for a particular piece of work.
-- (Applied to the database on 10 Dec 2026.)

-- Whether the tutor wants this piece of work handed back, and whether typing is allowed too.
alter table public.assignments
  add column hand_in boolean not null default false,
  add column allow_typed boolean not null default false,
  add constraint assignments_typed_needs_hand_in check (hand_in or not allow_typed);

-- The family's side of one piece of work: what they have added so far, and when it was handed in.
create table public.work_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.assignments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  typed_answer text check (typed_answer is null or length(typed_answer) <= 8000),
  started_at timestamptz not null default now(),
  started_by uuid default auth.uid() references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  submitted_by uuid references public.profiles (id) on delete set null
);
create index work_submissions_student_idx on public.work_submissions (student_id);
create index work_submissions_waiting_idx on public.work_submissions (submitted_at) where submitted_at is not null;

-- Photos of the finished work. The files are in private storage.
create table public.work_uploads (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.work_submissions (id) on delete cascade,
  file_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index work_uploads_submission_idx on public.work_uploads (submission_id);

-- The tutor's side: an optional mark, written feedback, and the moment it was returned.
-- Kept in its own table so a family is shown nothing at all until it is returned.
create table public.work_feedback (
  submission_id uuid primary key references public.work_submissions (id) on delete cascade,
  score smallint check (score is null or score >= 0),
  out_of smallint check (out_of is null or out_of between 1 and 1000),
  comment text check (comment is null or length(comment) <= 4000),
  returned_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint work_feedback_score_with_total check ((score is null) = (out_of is null)),
  constraint work_feedback_score_in_range check (score is null or score <= out_of)
);

alter table public.work_submissions enable row level security;
alter table public.work_uploads enable row level security;
alter table public.work_feedback enable row level security;

create policy "tutor or own family reads submissions" on public.work_submissions
  for select to authenticated
  using ((select private.is_tutor()) or student_id in (select private.my_student_ids()));

-- A family can begin only for a worksheet the tutor asked to have back, given to its own
-- child, whose date has arrived.
create policy "family begins handing in work given to its child" on public.work_submissions
  for insert to authenticated
  with check (
    student_id in (select private.my_student_ids())
    and submitted_at is null and submitted_by is null and typed_answer is null
    and exists (
      select 1 from public.assignments a
      join public.library_items i on i.id = a.item_id
      where a.id = assignment_id and a.student_id = work_submissions.student_id
        and a.hand_in and i.kind = 'document'
        and a.available_on <= (now() at time zone 'Europe/London')::date
    )
  );

-- The only thing a family can change is the typed answer, only where typing is allowed, and
-- only before handing in. Handing in itself goes through hand_in_work() below.
create policy "family types answers before handing in" on public.work_submissions
  for update to authenticated
  using (
    student_id in (select private.my_student_ids()) and submitted_at is null
    and exists (select 1 from public.assignments a where a.id = assignment_id and a.allow_typed)
  )
  with check (
    student_id in (select private.my_student_ids()) and submitted_at is null
    and exists (select 1 from public.assignments a where a.id = assignment_id and a.allow_typed)
  );
revoke update on public.work_submissions from authenticated;
grant update (typed_answer) on public.work_submissions to authenticated;

create policy "tutor or own family reads work photos" on public.work_uploads
  for select to authenticated
  using ((select private.is_tutor()) or submission_id in (select s.id from public.work_submissions s where s.student_id in (select private.my_student_ids())));
create policy "family adds work photos before handing in" on public.work_uploads
  for insert to authenticated
  with check (submission_id in (select s.id from public.work_submissions s where s.student_id in (select private.my_student_ids()) and s.submitted_at is null));
create policy "family removes work photos before handing in" on public.work_uploads
  for delete to authenticated
  using (submission_id in (select s.id from public.work_submissions s where s.student_id in (select private.my_student_ids()) and s.submitted_at is null));
create policy "tutor removes work photos" on public.work_uploads
  for delete to authenticated using ((select private.is_tutor()));

create policy "tutor manages feedback" on public.work_feedback
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "family reads feedback once it is returned" on public.work_feedback
  for select to authenticated
  using (
    returned_at is not null
    and submission_id in (select s.id from public.work_submissions s where s.student_id in (select private.my_student_ids()))
  );

revoke all on public.work_submissions, public.work_uploads, public.work_feedback from anon;

-- Hands a piece of work in. There must be something to hand in: a photo, or typed answers.
create or replace function public.hand_in_work(p_submission uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission public.work_submissions%rowtype;
begin
  select * into v_submission from public.work_submissions where id = p_submission;
  if not found or v_submission.student_id not in (select private.my_student_ids()) then
    raise exception 'not allowed';
  end if;
  if v_submission.submitted_at is not null then
    return;
  end if;
  if not exists (select 1 from public.work_uploads u where u.submission_id = p_submission)
     and coalesce(btrim(v_submission.typed_answer), '') = '' then
    raise exception 'nothing to hand in';
  end if;
  update public.work_submissions set submitted_at = now(), submitted_by = auth.uid() where id = p_submission;
end;
$$;
revoke all on function public.hand_in_work(uuid) from public, anon;
grant execute on function public.hand_in_work(uuid) to authenticated;

-- The tutor asks for a piece of work to be done again: her feedback is removed and the family
-- can add to it and hand it in once more. Their photos and typed answers are kept.
create or replace function public.reopen_work(p_submission uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_tutor()) then
    raise exception 'not allowed';
  end if;
  delete from public.work_feedback where submission_id = p_submission;
  update public.work_submissions set submitted_at = null, submitted_by = null where id = p_submission;
end;
$$;
revoke all on function public.reopen_work(uuid) from public, anon;
grant execute on function public.reopen_work(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('work-uploads', 'work-uploads', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']);

-- Files are stored as work/<submission id>/<random name>, so the folder says whose they are.
create policy "tutor reads work photos" on storage.objects
  for select to authenticated using (bucket_id = 'work-uploads' and (select private.is_tutor()));
create policy "tutor deletes work photos" on storage.objects
  for delete to authenticated using (bucket_id = 'work-uploads' and (select private.is_tutor()));
create policy "family reads own work photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'work-uploads'
    and (storage.foldername(name))[2] in (select s.id::text from public.work_submissions s where s.student_id in (select private.my_student_ids()))
  );
create policy "family adds work photos before handing in" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'work-uploads'
    and (storage.foldername(name))[1] = 'work'
    and (storage.foldername(name))[2] in (select s.id::text from public.work_submissions s where s.student_id in (select private.my_student_ids()) and s.submitted_at is null)
  );
create policy "family removes work photos before handing in" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'work-uploads'
    and (storage.foldername(name))[2] in (select s.id::text from public.work_submissions s where s.student_id in (select private.my_student_ids()) and s.submitted_at is null)
  );
