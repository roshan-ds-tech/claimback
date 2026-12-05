-- Real-user monitoring: Core Web Vitals and browser errors, reported by visitors' browsers.
-- No personal data: no user id, no query strings, messages are masked and truncated. Kept 30 days.
create table if not exists public.telemetry (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('vital', 'error')),
  name text not null,
  value double precision,
  rating text check (rating in ('good', 'needs-improvement', 'poor')),
  page text not null,
  message text,
  device text check (device in ('mobile', 'desktop')),
  created_at timestamptz not null default now()
);
create index if not exists telemetry_kind_time_idx on public.telemetry (kind, created_at desc);
alter table public.telemetry enable row level security;
-- No policies: only the server (service role) reads or writes.
