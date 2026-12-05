-- ClaimBack: hospital bills as a document kind, and complaints filed directly from the portal.

-- Quotes can now come from the hospital bill.
alter table public.findings drop constraint if exists findings_source_doc_check;
alter table public.findings add constraint findings_source_doc_check check (source_doc in ('letter', 'policy', 'discharge', 'bill'));

-- One row per complaint sent from ClaimBack (to the insurer, IRDAI or an Ombudsman office).
-- Holds what was sent and to whom, so the family has a record. Body is masked before saving.
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  level text not null check (level in ('company', 'bima_bharosa', 'ombudsman')),
  recipient text not null,
  office text,
  from_name text not null,
  reply_to text not null,
  subject text not null,
  body text not null,
  attachments jsonb not null default '[]'::jsonb,
  status text not null check (status in ('sent', 'demo', 'failed')),
  provider_id text,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists complaints_case_idx on public.complaints (case_id, created_at desc);
create index if not exists complaints_created_idx on public.complaints (created_at desc);

alter table public.complaints enable row level security;
drop policy if exists complaints_owner_read on public.complaints;
create policy complaints_owner_read on public.complaints for select
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner = auth.uid()));
-- Writes only through the server (service role), which checks ownership, limits and recipients.
