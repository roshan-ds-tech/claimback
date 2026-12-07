-- A random one-time capability binds a device's anonymous cases to a verified email.
-- Authenticated clients cannot create/read/redeem these rows. Only the server can.
create table public.case_email_handoffs (
  owner uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  email text not null,
  expires_at timestamptz not null
);
alter table public.case_email_handoffs enable row level security;
revoke all on public.case_email_handoffs from public, anon, authenticated;
grant all on public.case_email_handoffs to service_role;

-- The definer needs auth.users to verify both ends. Execution is service-role-only.
create function public.claim_email_cases(p_token_hash text, p_user uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare h public.case_email_handoffs; n integer;
begin
  select * into h from public.case_email_handoffs where token_hash = p_token_hash for update;
  if not found or h.expires_at <= now() then return -1; end if;
  if not exists (select 1 from auth.users u where u.id = p_user
    and not u.is_anonymous and u.email_confirmed_at is not null
    and lower(u.email) = h.email) then return -1; end if;
  if h.owner <> p_user and not exists (select 1 from auth.users u where u.id = h.owner and u.is_anonymous)
    then return -1; end if;
  update public.cases set owner = p_user where owner = h.owner and not is_sample;
  get diagnostics n = row_count;
  delete from public.case_email_handoffs where owner = h.owner;
  return n;
end $$;
revoke all on function public.claim_email_cases(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_email_cases(text, uuid) to service_role;

-- Saved email accounts must not be removed by anonymous-case retention.
create function public.delete_expired_anonymous_cases(p_cutoff timestamptz)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.cases c where not c.is_sample and c.created_at < p_cutoff
    and exists (select 1 from auth.users u where u.id = c.owner and u.is_anonymous);
  get diagnostics n = row_count;
  delete from public.case_email_handoffs where expires_at < now();
  return n;
end $$;
revoke all on function public.delete_expired_anonymous_cases(timestamptz) from public, anon, authenticated;
grant execute on function public.delete_expired_anonymous_cases(timestamptz) to service_role;
