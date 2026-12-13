-- Removes everything tests/speed-seed.sql made. Lessons, work and message links go with the students.
update public.invoices set status = 'draft' where number like 'LOAD-%';
delete from public.students where full_name like 'Loadtest %';
delete from public.messages where subject like 'Loadtest message %';
