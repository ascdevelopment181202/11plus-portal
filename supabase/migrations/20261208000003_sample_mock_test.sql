-- Sample tests for the made-up families: one finished test given to two students, and one draft.
with t as (
  insert into public.mock_tests (title, instructions, minutes, status, created_at, updated_at)
  values ('Maths mock test 1', E'Answer every question. You may use rough paper.\nNo calculators.', 30, 'ready', '2026-12-06 10:00+00', '2026-12-06 10:40+00')
  returning id
), q as (
  insert into public.test_questions (test_id, position, kind, prompt, options, marks)
  select t.id, v.position, v.kind::public.question_kind, v.prompt, v.options::jsonb, v.marks
  from t, (values
    (1, 'choice', 'What is 7 x 8?', '["54","56","58","64"]', 1),
    (2, 'choice', 'Which fraction is the largest?', '["1/2","3/8","5/8","3/4"]', 1),
    (3, 'short', 'Work out 3/4 of 36.', '[]', 2),
    (4, 'short', 'What is the next number in the sequence? 2, 5, 11, 23, ...', '[]', 2),
    (5, 'choice', 'A train leaves at 9:45am and the journey takes 1 hour 35 minutes. When does it arrive?', '["11:10am","11:15am","11:20am","11:25am"]', 2),
    (6, 'written', 'Sam says that 0.5 is smaller than 0.45 because 5 is smaller than 45. Explain why Sam is wrong.', '[]', 3)
  ) as v(position, kind, prompt, options, marks)
  returning id, position
)
insert into public.test_answer_keys (question_id, correct_option, accepted, mark_scheme)
select q.id, k.correct_option, k.accepted::text[], k.mark_scheme
from q join (values
  (1, 1, '{}', null),
  (2, 3, '{}', 'Change them all to eighths: 4/8, 3/8, 5/8, 6/8.'),
  (3, null, '{27}', '36 divided by 4 is 9. Three lots of 9 is 27.'),
  (4, null, '{47}', 'Double and add 1 each time.'),
  (5, 2, '{}', '9:45 plus 1 hour is 10:45. Then 35 minutes more is 11:20.'),
  (6, null, '{}', E'1 mark: 0.5 is the same as 0.50.\n1 mark: compares 50 hundredths with 45 hundredths.\n1 mark: states clearly that 0.5 is larger.')
) as k(position, correct_option, accepted, mark_scheme) on k.position = q.position;

insert into public.test_assignments (batch_id, test_id, student_id, note, available_on, due_on, assigned_at)
select gen_random_uuid(), t.id, s.id, 'Find a quiet place and have rough paper ready.', '2026-12-07', '2026-12-12', '2026-12-07 17:30+00'
from public.mock_tests t, public.students s
where t.title = 'Maths mock test 1' and s.full_name in ('Willow Birch', 'Ash Birch');

with t as (
  insert into public.mock_tests (title, minutes, status, created_at, updated_at)
  values ('Verbal reasoning practice', 20, 'draft', '2026-12-07 09:00+00', '2026-12-07 09:10+00')
  returning id
), q as (
  insert into public.test_questions (test_id, position, kind, prompt, options, marks)
  select t.id, 1, 'choice', 'Which word is closest in meaning to "brave"?', '["timid","bold","quiet","late"]'::jsonb, 1 from t
  returning id
)
insert into public.test_answer_keys (question_id, correct_option) select id, 1 from q;
