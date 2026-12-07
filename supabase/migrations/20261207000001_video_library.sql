-- Day 7: videos in the same library. A video is a library item of kind 'video'; giving it to
-- students uses the same assignments as worksheets. Video files live in their own private bucket.
alter table public.library_items add column duration_seconds integer check (duration_seconds is null or duration_seconds between 0 and 86400);

-- 50 MB per file is the ceiling of the current hosting plan, not a portal decision.
-- It goes away when a video host is chosen (see PLAN.md, "Video hosting").
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm']);

create policy "tutor reads video files" on storage.objects
  for select to authenticated using (bucket_id = 'videos' and (select private.is_tutor()));
create policy "tutor adds video files" on storage.objects
  for insert to authenticated with check (bucket_id = 'videos' and (select private.is_tutor()));
create policy "tutor updates video files" on storage.objects
  for update to authenticated using (bucket_id = 'videos' and (select private.is_tutor())) with check (bucket_id = 'videos' and (select private.is_tutor()));
create policy "tutor deletes video files" on storage.objects
  for delete to authenticated using (bucket_id = 'videos' and (select private.is_tutor()));
-- A family can play a video only while it is given to its own current child (and its date has arrived:
-- the assignments rule is applied to this lookup).
create policy "family reads assigned video files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'videos'
    and exists (
      select 1 from public.library_items i
      join public.assignments a on a.item_id = i.id
      where i.kind = 'video' and i.file_path = storage.objects.name and a.student_id in (select private.my_student_ids())
    )
  );
