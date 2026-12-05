-- Day 6: repeated assignments. Every repeat is created up front as its own row with the date
-- it becomes available, so nothing has to run on a timer. A family sees a row only from that date.
alter table public.assignments
  add column available_on date not null default ((now() at time zone 'Europe/London')::date),
  add column occurrence smallint not null default 1 check (occurrence >= 1),
  add column occurrences smallint not null default 1 check (occurrences between 1 and 60),
  add column repeat_days smallint check (repeat_days is null or repeat_days between 1 and 28),
  add constraint assignments_occurrence_in_range check (occurrence <= occurrences);
update public.assignments set available_on = (assigned_at at time zone 'Europe/London')::date;
create index assignments_available_idx on public.assignments (available_on);

-- Families: only their own current child's work, and only once its date has arrived.
-- The library item and stored file rules look through this rule, so they follow it too.
alter policy "tutor or own family reads assignments" on public.assignments
  using (
    (select private.is_tutor())
    or (student_id in (select private.my_student_ids()) and available_on <= (now() at time zone 'Europe/London')::date)
  );
