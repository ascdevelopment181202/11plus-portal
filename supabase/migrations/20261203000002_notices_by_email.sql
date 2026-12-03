-- 3 Dec: the client chose email for lesson notices (changing her 30 Nov answer).
-- Email becomes a sending route. Like the others it stays off until the sending service is set up.
alter table public.notice_channels drop constraint notice_channels_channel_check;
alter table public.notice_channels add constraint notice_channels_channel_check check (channel in ('email', 'text', 'whatsapp'));
insert into public.notice_channels (channel) values ('email');
alter table public.lesson_notices drop constraint lesson_notices_sent_via_check;
alter table public.lesson_notices add constraint lesson_notices_sent_via_check check (sent_via in ('email', 'text', 'whatsapp', 'by hand'));
