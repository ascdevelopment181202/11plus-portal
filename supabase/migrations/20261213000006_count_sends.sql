-- Day 13, speed pass. The Assignments and Videos screens show how many times work has been given
-- out. Counting in the database is one quick request, instead of fetching every row to count them.
-- It runs as the person asking, so the usual rules apply: the tutor counts everything, a family
-- could only ever count its own.
create function public.count_sends(p_kind public.resource_kind) returns integer
language sql stable security invoker set search_path = ''
as $$
  select count(distinct a.batch_id)::integer
  from public.assignments a
  join public.library_items i on i.id = a.item_id
  where i.kind = p_kind;
$$;
revoke all on function public.count_sends(public.resource_kind) from public, anon;
grant execute on function public.count_sends(public.resource_kind) to authenticated;
