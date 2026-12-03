-- Day 4: messages to chosen students, and lesson notices for parents.

-- A message the tutor writes once and sends to the students she chooses.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (length(trim(subject)) between 1 and 120),
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

-- Who each message went to. One row per student, so a family never sees the other recipients.
create table public.message_recipients (
  message_id uuid not null references public.messages (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  primary key (message_id, student_id)
);
create index message_recipients_student_idx on public.message_recipients (student_id);

-- Who has opened each message, and when.
create table public.message_reads (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.messages enable row level security;
alter table public.message_recipients enable row level security;
alter table public.message_reads enable row level security;

-- message_recipients: the tutor manages all; a family reads only the rows for its own current child.
create policy "tutor or own family reads recipients" on public.message_recipients
  for select to authenticated
  using ((select private.is_tutor()) or student_id in (select private.my_student_ids()));
create policy "tutor adds recipients" on public.message_recipients
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor deletes recipients" on public.message_recipients
  for delete to authenticated using ((select private.is_tutor()));

-- messages: the tutor manages all; a family reads only messages sent to its own current child.
create policy "tutor or recipient family reads messages" on public.messages
  for select to authenticated
  using (
    (select private.is_tutor())
    or id in (select r.message_id from public.message_recipients r where r.student_id in (select private.my_student_ids()))
  );
create policy "tutor adds messages" on public.messages
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor deletes messages" on public.messages
  for delete to authenticated using ((select private.is_tutor()));

-- message_reads: you record and see only your own; the tutor sees all. You can only mark a
-- message you are allowed to read (the messages rule above is applied to the lookup).
create policy "tutor or self reads opened records" on public.message_reads
  for select to authenticated
  using ((select private.is_tutor()) or user_id = (select auth.uid()));
create policy "mark own message as opened" on public.message_reads
  for insert to authenticated
  with check (user_id = (select auth.uid()) and message_id in (select m.id from public.messages m));

-- Lesson notices: one short note per parent about one lesson, with a record of whether it went.
create type public.notice_kind as enum ('reminder', 'confirm', 'cancelled');
create type public.notice_status as enum ('waiting', 'sent', 'failed');

create table public.lesson_notices (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete set null,
  student_id uuid not null references public.students (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notice_kind not null,
  lesson_day date not null,
  lesson_hour smallint not null,
  body text not null check (length(trim(body)) between 1 and 600),
  status public.notice_status not null default 'waiting',
  -- How it went out: by the text message service, the WhatsApp service, or sent by the tutor herself.
  sent_via text check (sent_via in ('text', 'whatsapp', 'by hand')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  -- Preparing notices twice never produces duplicates.
  unique (lesson_id, parent_id, kind)
);
create index lesson_notices_day_idx on public.lesson_notices (lesson_day);

-- The two ways a notice can be sent automatically. Both stay off until the sending service
-- is set up and the per-message cost is agreed. The tutor can see the switches, not change them.
create table public.notice_channels (
  channel text primary key check (channel in ('text', 'whatsapp')),
  enabled boolean not null default false
);
insert into public.notice_channels (channel) values ('text'), ('whatsapp');

alter table public.lesson_notices enable row level security;
alter table public.notice_channels enable row level security;

create policy "tutor reads notices" on public.lesson_notices
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor adds notices" on public.lesson_notices
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates notices" on public.lesson_notices
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes notices" on public.lesson_notices
  for delete to authenticated using ((select private.is_tutor()));
create policy "tutor reads notice channels" on public.notice_channels
  for select to authenticated using ((select private.is_tutor()));

revoke all on public.messages, public.message_recipients, public.message_reads, public.lesson_notices, public.notice_channels from anon;

-- Sample messages for the made-up families.
with m as (
  insert into public.messages (subject, body, created_at)
  values ('Christmas break', E'No lessons from Monday 21 December. Lessons start again in the first week of January.\n\nHave a lovely break.', '2026-12-01 18:30+00')
  returning id
)
insert into public.message_recipients (message_id, student_id)
select m.id, s.id from m, public.students s where s.status = 'current';

with m as (
  insert into public.messages (subject, body, created_at)
  values ('Bring your times tables sheet', 'Please bring the times tables sheet to the next lesson. We will use it for the first ten minutes.', '2026-12-02 17:05+00')
  returning id
)
insert into public.message_recipients (message_id, student_id)
select m.id, s.id from m, public.students s where s.full_name in ('Willow Birch', 'Ash Birch');

insert into public.message_reads (message_id, user_id, read_at)
select m.id, p.id, '2026-12-01 19:12+00' from public.messages m, public.profiles p
where m.subject = 'Christmas break' and p.full_name = 'Hazel Oakley';
