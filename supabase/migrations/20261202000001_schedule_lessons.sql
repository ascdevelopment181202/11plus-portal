-- Day 3: the schedule. One lesson is one student in one hour-long slot on one date.

-- confirmed    = going ahead
-- unconfirmed  = shown with a "?" until the family confirms
-- cancelled    = crossed out: not happening, and never charged
create type public.lesson_status as enum ('confirmed', 'unconfirmed', 'cancelled');

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  day date not null,
  -- The hour the lesson starts, on a 24-hour clock in UK time. 13:00 is the lunch break.
  start_hour smallint not null check (start_hour between 9 and 20 and start_hour <> 13),
  status public.lesson_status not null default 'confirmed',
  -- When a lesson is crossed out because the whole date was marked "not teaching", this
  -- remembers what it was before, so undoing the mark puts it back.
  restore_status public.lesson_status,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One student per slot, as on her spreadsheet.
  unique (day, start_hour)
);
create index lessons_student_day_idx on public.lessons (student_id, day);

-- Dates the tutor has marked as "not teaching".
create table public.not_teaching_days (
  day date primary key,
  created_at timestamptz not null default now()
);

alter table public.lessons enable row level security;
alter table public.not_teaching_days enable row level security;

-- Lessons: the tutor manages all; a family reads only its own current child's lessons.
create policy "tutor or own family reads lessons" on public.lessons
  for select to authenticated
  using ((select private.is_tutor()) or student_id in (select private.my_student_ids()));
create policy "tutor adds lessons" on public.lessons
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates lessons" on public.lessons
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes lessons" on public.lessons
  for delete to authenticated using ((select private.is_tutor()));

create policy "tutor reads not teaching days" on public.not_teaching_days
  for select to authenticated using ((select private.is_tutor()));
create policy "tutor adds not teaching days" on public.not_teaching_days
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor deletes not teaching days" on public.not_teaching_days
  for delete to authenticated using ((select private.is_tutor()));

revoke all on public.lessons, public.not_teaching_days from anon;

-- Sample lessons for the made-up families, December 2026, so the screens have something to show.
insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 17, 'confirmed'::public.lesson_status
from public.students s, generate_series('2026-12-07'::date, '2026-12-28'::date, '7 days') d
where s.full_name = 'Rowan Oakley';

insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 16,
  case when d::date = '2026-12-15' then 'unconfirmed' else 'confirmed' end::public.lesson_status
from public.students s, generate_series('2026-12-01'::date, '2026-12-29'::date, '7 days') d
where s.full_name = 'Willow Birch';

insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 10, 'confirmed'::public.lesson_status
from public.students s, generate_series('2026-12-05'::date, '2026-12-26'::date, '7 days') d
where s.full_name = 'Ash Birch';

-- The tutor is not teaching from 21 December: those dates are marked and their lessons crossed out.
insert into public.not_teaching_days (day)
select d::date from generate_series('2026-12-21'::date, '2026-12-31'::date, '1 day') d;
update public.lessons set restore_status = status, status = 'cancelled'
where day between '2026-12-21' and '2026-12-31';
