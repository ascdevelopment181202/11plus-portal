-- Day 12: monthly invoices made from the schedule.

-- The tutor's own business details, printed on every invoice. One row only. She types these
-- in on the Settings screen; nothing real is ever written in the code or in this file.
create table public.business_details (
  id boolean primary key default true check (id),
  business_name text not null default '' check (length(business_name) <= 120),
  address text not null default '' check (length(address) <= 400),
  account_name text not null default '' check (length(account_name) <= 120),
  sort_code text not null default '' check (length(sort_code) <= 12),
  account_number text not null default '' check (length(account_number) <= 12),
  payment_note text not null default '' check (length(payment_note) <= 300),
  updated_at timestamptz not null default now()
);

-- The price of one lesson, as a list of "price, from date". A lesson is charged at the price in
-- force on its own date, so a rise applies from its start date and older invoices never change.
create table public.lesson_prices (
  id uuid primary key default gen_random_uuid(),
  from_day date not null unique,
  price_pence integer not null check (price_pence between 0 and 100000),
  created_at timestamptz not null default now()
);

-- An optional price for one student, used instead of the list above when set.
alter table public.students add column price_pence integer check (price_pence is null or price_pence between 0 and 100000);

-- draft = being prepared, only the tutor sees it. sent = the family can see it. paid = settled.
create type public.invoice_status as enum ('draft', 'sent', 'paid');

-- One invoice per student per month. The "bill to" and business details are copied onto the
-- invoice so that an invoice already sent never changes when Settings or a profile changes.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  number text not null unique check (length(trim(number)) between 1 and 30),
  issued_on date not null default ((now() at time zone 'Europe/London')::date),
  status public.invoice_status not null default 'draft',
  sent_at timestamptz,
  paid_at timestamptz,
  bill_to_name text not null default '',
  bill_to_year text not null default '',
  bill_to_email text not null default '',
  business_name text not null default '',
  business_address text not null default '',
  account_name text not null default '',
  sort_code text not null default '',
  account_number text not null default '',
  payment_note text not null default '',
  created_at timestamptz not null default now(),
  unique (student_id, month)
);
create index invoices_month_idx on public.invoices (month);

-- One line per lesson, plus any lines the tutor adds by hand. Amounts are whole pence.
create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  -- Set for a line that came from the schedule, so the invoice can be brought up to date.
  lesson_day date,
  description text not null check (length(trim(description)) between 1 and 120),
  quantity smallint not null default 1 check (quantity between 1 and 99),
  unit_pence integer not null check (unit_pence between -100000 and 100000),
  position smallint not null default 0,
  created_at timestamptz not null default now()
);
create index invoice_lines_invoice_idx on public.invoice_lines (invoice_id);

alter table public.business_details enable row level security;
alter table public.lesson_prices enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;

-- Business details and prices are the tutor's alone. Families see them only as printed on
-- an invoice that has been sent to them.
create policy "tutor manages business details" on public.business_details
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor manages lesson prices" on public.lesson_prices
  for all to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));

-- Invoices: the tutor manages all. A family reads only its own child's, and never a draft.
create policy "tutor or own family reads invoices" on public.invoices
  for select to authenticated
  using ((select private.is_tutor()) or (status <> 'draft' and student_id in (select private.my_student_ids())));
create policy "tutor adds invoices" on public.invoices
  for insert to authenticated with check ((select private.is_tutor()));
create policy "tutor updates invoices" on public.invoices
  for update to authenticated using ((select private.is_tutor())) with check ((select private.is_tutor()));
create policy "tutor deletes invoices" on public.invoices
  for delete to authenticated using ((select private.is_tutor()));

create policy "tutor or own family reads invoice lines" on public.invoice_lines
  for select to authenticated
  using (
    (select private.is_tutor())
    or invoice_id in (select i.id from public.invoices i where i.status <> 'draft' and i.student_id in (select private.my_student_ids()))
  );
-- Lines can be changed only while the invoice is a draft. Once it is sent, it is fixed until
-- the tutor deliberately reopens it.
create policy "tutor adds lines to a draft" on public.invoice_lines
  for insert to authenticated
  with check ((select private.is_tutor()) and invoice_id in (select i.id from public.invoices i where i.status = 'draft'));
create policy "tutor changes lines on a draft" on public.invoice_lines
  for update to authenticated
  using ((select private.is_tutor()) and invoice_id in (select i.id from public.invoices i where i.status = 'draft'))
  with check ((select private.is_tutor()) and invoice_id in (select i.id from public.invoices i where i.status = 'draft'));
create policy "tutor removes lines from a draft" on public.invoice_lines
  for delete to authenticated
  using ((select private.is_tutor()) and invoice_id in (select i.id from public.invoices i where i.status = 'draft'));

revoke all on public.business_details, public.lesson_prices, public.invoices, public.invoice_lines from anon;

-- The price she confirmed on 30 Nov: 35 pounds a lesson, the same for every student.
insert into public.lesson_prices (from_day, price_pence) values ('2026-01-01', 3500);

-- Sample details and lessons for the made-up families, so the screens have something to show.
-- Everything here is obviously invented and is replaced in Settings before go-live.
insert into public.business_details (business_name, address, account_name, sort_code, account_number, payment_note)
values ('Sample Tuition', E'1 Sample Street\nSampletown\nAB1 2CD', 'Sample Tuition', '00-00-00', '00000000', 'Please pay by bank transfer within 7 days.');

insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 17, 'confirmed'::public.lesson_status
from public.students s, generate_series('2027-01-04'::date, '2027-01-25'::date, '7 days') d
where s.full_name = 'Rowan Oakley'
on conflict (day, start_hour) do nothing;

insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 16,
  case when d::date = '2027-01-26' then 'unconfirmed' else 'confirmed' end::public.lesson_status
from public.students s, generate_series('2027-01-05'::date, '2027-01-26'::date, '7 days') d
where s.full_name = 'Willow Birch'
on conflict (day, start_hour) do nothing;

insert into public.lessons (student_id, day, start_hour, status)
select s.id, d::date, 10,
  case when d::date = '2027-01-30' then 'cancelled' else 'confirmed' end::public.lesson_status
from public.students s, generate_series('2027-01-09'::date, '2027-01-30'::date, '7 days') d
where s.full_name = 'Ash Birch'
on conflict (day, start_hour) do nothing;
