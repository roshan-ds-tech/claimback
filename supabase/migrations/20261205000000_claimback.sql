-- ClaimBack schema. Run once in the Supabase SQL editor, or with `supabase db push`.
create extension if not exists vector;

-- ---------- cases ----------
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  owner uuid references auth.users (id) on delete cascade,
  slug text unique,
  status text not null default 'new' check (status in ('new', 'reading', 'checking', 'writing', 'done', 'error')),
  language text not null default 'en' check (language in ('en', 'kn', 'hi')),
  insurer text,
  policy_number text,
  claim_number text,
  patient text,
  treatment text,
  claimed_amount bigint,
  approved_amount bigint,
  disputed_amount bigint,
  rejection_date date,
  grievance_email text,
  verdict text check (verdict in ('strong', 'worth', 'valid')),
  reason_type text,
  reason_confidence real,
  needs_check boolean not null default false,
  extracted jsonb,
  explanation jsonb,
  docs jsonb not null default '[]'::jsonb,
  files text[] not null default '{}',
  is_sample boolean not null default false,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sample_has_no_owner check (not is_sample or owner is null)
);
create index if not exists cases_owner_idx on public.cases (owner, created_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists cases_touch on public.cases;
create trigger cases_touch before update on public.cases for each row execute function public.touch_updated_at();

-- ---------- findings, letters, events ----------
create table if not exists public.findings (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  position int not null default 0,
  rule text not null,
  strength text not null check (strength in ('strong', 'check', 'valid')),
  key text not null,
  title text not null,
  explanation text not null,
  quote text,
  source_doc text check (source_doc in ('letter', 'policy', 'discharge')),
  page int,
  params jsonb
);
create index if not exists findings_case_idx on public.findings (case_id, position);

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  level text not null check (level in ('company', 'bima_bharosa', 'ombudsman')),
  language text not null check (language in ('en', 'kn', 'hi')),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists letters_case_idx on public.letters (case_id, created_at desc);

create table if not exists public.case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  type text not null check (type in ('sent_to_company', 'reply_received', 'sent_to_irdai', 'sent_to_ombudsman')),
  happened_on date not null,
  created_at timestamptz not null default now()
);
create index if not exists events_case_idx on public.case_events (case_id, happened_on);

-- ---------- our classifier and clause search (gte-small, 384 dims) ----------
create table if not exists public.reason_examples (
  id bigint generated always as identity primary key,
  reason_type text not null,
  text text not null unique,
  embedding vector(384) not null
);
create index if not exists reason_examples_hnsw on public.reason_examples using hnsw (embedding vector_cosine_ops);

create table if not exists public.policy_chunks (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.cases (id) on delete cascade,
  ref text,
  page int,
  text text not null,
  embedding vector(384) not null
);
create index if not exists policy_chunks_case_idx on public.policy_chunks (case_id);

create or replace function public.match_reasons(query vector(384), k int default 5)
returns table (reason_type text, text text, similarity float)
language sql stable set search_path = public, extensions as $$
  select r.reason_type, r.text, 1 - (r.embedding <=> query) as similarity
  from public.reason_examples r
  order by r.embedding <=> query
  limit k
$$;

create or replace function public.match_policy_chunks("case" uuid, query vector(384), k int default 3)
returns table (ref text, page int, text text, similarity float)
language sql stable set search_path = public, extensions as $$
  select p.ref, p.page, p.text, 1 - (p.embedding <=> query) as similarity
  from public.policy_chunks p
  where p.case_id = "case"
  order by p.embedding <=> query
  limit k
$$;

-- ---------- rate limit: 10 analyses per hour per user ----------
create table if not exists public.rate_limits (
  owner uuid not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (owner, window_start)
);

create or replace function public.bump_rate_limit(p_owner uuid, p_limit int default 10)
returns boolean language plpgsql security definer set search_path = public as $$
declare w timestamptz := date_trunc('hour', now()); n int;
begin
  insert into public.rate_limits (owner, window_start, count) values (p_owner, w, 1)
  on conflict (owner, window_start) do update set count = public.rate_limits.count + 1
  returning count into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_limit;
end $$;
revoke all on function public.bump_rate_limit(uuid, int) from public, anon, authenticated;

-- ---------- row-level security ----------
alter table public.cases enable row level security;
alter table public.findings enable row level security;
alter table public.letters enable row level security;
alter table public.case_events enable row level security;
alter table public.reason_examples enable row level security;
alter table public.policy_chunks enable row level security;
alter table public.rate_limits enable row level security;

drop policy if exists cases_read on public.cases;
create policy cases_read on public.cases for select using (is_sample or owner = auth.uid());
drop policy if exists cases_insert on public.cases;
create policy cases_insert on public.cases for insert to authenticated with check (owner = auth.uid() and not is_sample);
drop policy if exists cases_update on public.cases;
create policy cases_update on public.cases for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid() and not is_sample);
drop policy if exists cases_delete on public.cases;
create policy cases_delete on public.cases for delete to authenticated using (owner = auth.uid());

-- child tables follow their case
do $$
declare t text;
begin
  foreach t in array array['findings', 'letters', 'case_events'] loop
    execute format('drop policy if exists %1$s_read on public.%1$s', t);
    execute format('create policy %1$s_read on public.%1$s for select using (exists (select 1 from public.cases c where c.id = case_id and (c.is_sample or c.owner = auth.uid())))', t);
    execute format('drop policy if exists %1$s_write on public.%1$s', t);
    execute format('create policy %1$s_write on public.%1$s for all to authenticated using (exists (select 1 from public.cases c where c.id = case_id and c.owner = auth.uid())) with check (exists (select 1 from public.cases c where c.id = case_id and c.owner = auth.uid()))', t);
  end loop;
end $$;

drop policy if exists policy_chunks_owner on public.policy_chunks;
create policy policy_chunks_owner on public.policy_chunks for select to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and c.owner = auth.uid()));

-- reason_examples: read-only to everyone (writes only through the service role)
drop policy if exists reason_examples_read on public.reason_examples;
create policy reason_examples_read on public.reason_examples for select using (true);
-- rate_limits: no policies; only the service role and the security-definer function touch it.

-- ---------- storage: private bucket for uploads ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 20971520)
on conflict (id) do update set public = false;
-- No storage policies: the server creates signed upload URLs and reads with the service role.
