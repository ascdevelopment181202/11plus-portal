-- Speed check data: 50 made-up students with a year of lessons, work, messages and invoices.
-- Run this in the Supabase SQL editor on a TEST copy, run `node tests/speed.mjs`, then run
-- tests/speed-clean.sql. Every row it makes is named "Loadtest", so it is easy to find and remove.
insert into public.students (full_name, year_group)
select 'Loadtest ' || lpad(n::text, 2, '0'), case when n % 2 = 0 then 'Year 4' else 'Year 5' end
from generate_series(1, 50) n;

-- One lesson a week for a year for each student, each in their own weekly slot.
insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, (array[9,10,11,12,14,15,16,17,18,19,20])[1 + ((s.n - 1) / 7) % 11], 'confirmed'
from (select id, row_number() over (order by full_name) as n from public.students where full_name like 'Loadtest %') s,
     generate_series('2026-01-05'::date + ((s.n - 1) % 7)::int, '2027-01-31'::date, '7 days') d
on conflict (day, start_hour) do nothing;

-- Two worksheets a week for a year for each student: about 5,000 rows.
insert into public.assignments (batch_id, item_id, student_id, available_on, assigned_at, note)
select md5('loadtest' || w::text || i.rn::text)::uuid, i.id, s.id, w::date, w, 'Loadtest'
from public.students s,
     generate_series('2026-01-05'::timestamptz, '2026-12-07'::timestamptz, '7 days') w,
     (select id, row_number() over (order by title) rn from public.library_items where kind = 'document' order by title limit 2) i
where s.full_name like 'Loadtest %';

-- Two messages a week to everyone for a year: 100 messages, 5,000 recipients.
with made as (
  insert into public.messages (subject, body, created_at)
  select 'Loadtest message ' || n, 'A message for the speed check.', '2026-01-05'::timestamptz + (n * interval '3.5 days')
  from generate_series(1, 100) n
  returning id
)
insert into public.message_recipients (message_id, student_id)
select made.id, s.id from made, public.students s where s.full_name like 'Loadtest %';

-- An invoice a month for a year for each student: 600 invoices, 2,400 lines.
with made as (
  insert into public.invoices (student_id, month, number, status, sent_at, bill_to_name)
  select s.id, m::date, 'LOAD-' || to_char(m, 'YYMM') || '-' || right(s.full_name, 2), 'sent', m, 'Parents of ' || s.full_name
  from public.students s, generate_series('2026-01-01'::date, '2026-12-01'::date, '1 month') m
  where s.full_name like 'Loadtest %'
  returning id, month
)
insert into public.invoice_lines (invoice_id, lesson_day, description, unit_pence)
select made.id, made.month + (k * 7), '11 Plus ' || to_char(made.month + (k * 7), 'DD/MM/YYYY'), 3500
from made, generate_series(0, 3) k;
