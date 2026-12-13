-- Day 12: invoices are for the parents. A child who signs in with their own username can see
-- their lessons and work, but not the invoices (which carry the tutor's bank details).

-- The children of the signed-in parent. Ex-students are excluded, as everywhere else.
create function private.my_children_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select sp.student_id
  from public.student_parents sp
  join public.students s on s.id = sp.student_id
  where sp.parent_id = (select auth.uid()) and s.status = 'current';
$$;
revoke all on function private.my_children_ids() from public, anon;
grant execute on function private.my_children_ids() to authenticated;

alter policy "tutor or own family reads invoices" on public.invoices
  using ((select private.is_tutor()) or (status <> 'draft' and student_id in (select private.my_children_ids())));

alter policy "tutor or own family reads invoice lines" on public.invoice_lines
  using (
    (select private.is_tutor())
    or invoice_id in (select i.id from public.invoices i where i.status <> 'draft' and i.student_id in (select private.my_children_ids()))
  );
