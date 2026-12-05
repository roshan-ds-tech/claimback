-- ClaimBack production hardening. Run after 20261205000000_claimback.sql.

-- ---------- per-action rate limits (analyze / letter / create) ----------
alter table public.rate_limits add column if not exists bucket text not null default 'analyze';
alter table public.rate_limits drop constraint if exists rate_limits_pkey;
alter table public.rate_limits add primary key (owner, bucket, window_start);

create or replace function public.bump_rate_limit_bucket(p_owner uuid, p_bucket text, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
declare w timestamptz := date_trunc('hour', now()); n int;
begin
  insert into public.rate_limits (owner, bucket, window_start, count) values (p_owner, p_bucket, w, 1)
  on conflict (owner, bucket, window_start) do update set count = public.rate_limits.count + 1
  returning count into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_limit;
end $$;
revoke all on function public.bump_rate_limit_bucket(uuid, text, int) from public, anon, authenticated;

-- keep the original signature working (analyze bucket)
create or replace function public.bump_rate_limit(p_owner uuid, p_limit int default 10)
returns boolean language sql security definer set search_path = public as $$
  select public.bump_rate_limit_bucket(p_owner, 'analyze', p_limit)
$$;
revoke all on function public.bump_rate_limit(uuid, int) from public, anon, authenticated;

-- ---------- analysis bookkeeping ----------
alter table public.cases add column if not exists analysis_started_at timestamptz;
alter table public.cases add column if not exists analysis_ms int;
alter table public.cases add column if not exists engine_version text;

-- Atomically claim a case for analysis: only one run at a time, only from 'new' or 'error'.
create or replace function public.claim_case_for_analysis(p_case uuid, p_owner uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update public.cases
     set status = 'reading', error = null, analysis_started_at = now()
   where id = p_case and owner = p_owner and not is_sample
     and (status in ('new', 'error')
          or (status in ('reading', 'checking', 'writing') and analysis_started_at < now() - interval '5 minutes'))
  returning true into ok;
  return coalesce(ok, false);
end $$;
revoke all on function public.claim_case_for_analysis(uuid, uuid) from public, anon, authenticated;

create index if not exists cases_status_idx on public.cases (status, updated_at) where not is_sample;
create index if not exists cases_sample_idx on public.cases (slug) where is_sample;
