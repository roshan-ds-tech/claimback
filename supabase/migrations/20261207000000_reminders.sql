-- Escalation reminders: remember when we last emailed a family that the insurer's reply is overdue.
alter table public.complaints add column if not exists reminded_at timestamptz;
create index if not exists complaints_remind_idx on public.complaints (level, status, created_at) where reminded_at is null;
