create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  normalized_phone text not null unique,
  interest_type text not null,
  visit_date date not null,
  visit_time text not null check (visit_time in ('10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00')),
  privacy_agreed boolean not null default false,
  source text not null default 'landing-page',
  status text not null default '접수',
  sms_status text not null default 'skipped' check (sms_status in ('pending', 'sent', 'failed', 'skipped')),
  sms_message_id text,
  sms_error text,
  sms_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.reservations enable row level security;

create index if not exists reservations_created_at_idx on public.reservations (created_at desc);
create index if not exists reservations_visit_date_idx on public.reservations (visit_date, visit_time);
