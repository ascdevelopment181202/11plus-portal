-- Day 13, from the security review. A family can read its own child's sitting (to know it is
-- handed in or marked). The tutor's overall comment used to be saved on that same row while
-- she was still marking, so a family could in principle have read it before she released the
-- result. A comment that is not released yet now lives here, where only the tutor can read it,
-- and is copied onto the sitting at the moment of release.
create table public.test_comment_drafts (
  attempt_id uuid primary key references public.test_attempts (id) on delete cascade,
  comment text not null check (length(comment) between 1 and 2000),
  updated_at timestamptz not null default now()
);
alter table public.test_comment_drafts enable row level security;
create policy "tutor manages comment drafts" on public.test_comment_drafts
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
revoke all on public.test_comment_drafts from anon;

insert into public.test_comment_drafts (attempt_id, comment)
select id, feedback from public.test_attempts where marked_at is null and feedback is not null and length(btrim(feedback)) > 0;
update public.test_attempts set feedback = null where marked_at is null and feedback is not null;

-- The database itself now refuses a comment on a sitting whose result is not released.
alter table public.test_attempts add constraint test_attempts_comment_only_when_released check (feedback is null or marked_at is not null);
