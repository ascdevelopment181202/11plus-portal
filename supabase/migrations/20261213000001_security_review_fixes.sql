-- Day 13: fixes from the security review. (Applied to the database on 13 Dec 2026.)

-- A repeat that has not arrived yet must be invisible in every way. These three rules used to
-- look only at "is it given to my child", not "has its date arrived", so they now say so
-- themselves instead of relying on the assignments rule.
alter policy "tutor or assigned family reads items" on public.library_items
  using (
    (select private.is_tutor())
    or id in (
      select a.item_id from public.assignments a
      where a.student_id in (select private.my_student_ids())
        and a.available_on <= (now() at time zone 'Europe/London')::date
    )
  );

alter policy "family reads assigned library files" on storage.objects
  using (
    bucket_id = 'library'
    and exists (
      select 1 from public.library_items i
      join public.assignments a on a.item_id = i.id
      where i.file_path = objects.name
        and a.student_id in (select private.my_student_ids())
        and a.available_on <= (now() at time zone 'Europe/London')::date
    )
  );

alter policy "family reads assigned video files" on storage.objects
  using (
    bucket_id = 'videos'
    and exists (
      select 1 from public.library_items i
      join public.assignments a on a.item_id = i.id
      where i.kind = 'video'
        and i.file_path = objects.name
        and a.student_id in (select private.my_student_ids())
        and a.available_on <= (now() at time zone 'Europe/London')::date
    )
  );

-- Indexes on the columns that link tables together, so removing a person or a question stays quick.
create index if not exists assignment_opens_user_idx on public.assignment_opens (user_id);
create index if not exists lesson_notices_parent_idx on public.lesson_notices (parent_id);
create index if not exists lesson_notices_student_idx on public.lesson_notices (student_id);
create index if not exists message_reads_user_idx on public.message_reads (user_id);
create index if not exists test_attempts_started_by_idx on public.test_attempts (started_by);
create index if not exists test_marks_question_idx on public.test_marks (question_id);
create index if not exists test_responses_question_idx on public.test_responses (question_id);
create index if not exists test_uploads_uploaded_by_idx on public.test_uploads (uploaded_by);
create index if not exists work_submissions_started_by_idx on public.work_submissions (started_by);
create index if not exists work_submissions_submitted_by_idx on public.work_submissions (submitted_by);
create index if not exists work_uploads_uploaded_by_idx on public.work_uploads (uploaded_by);
