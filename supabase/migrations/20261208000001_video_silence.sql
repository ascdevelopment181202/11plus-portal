-- Day 8: silence at the end of a video. The point where the sound ends is measured in the browser
-- before upload and stored here. While trim_silence is on, the player stops there.
alter table public.library_items
  add column silence_from_seconds numeric(8,2) check (silence_from_seconds is null or silence_from_seconds > 0),
  add column trim_silence boolean not null default true;
