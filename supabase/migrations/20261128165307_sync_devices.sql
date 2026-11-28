-- Mac folder sync: devices are paired via a short code confirmed in the browser (device flow).
-- Only SHA-256 hashes of secrets are stored. Pairings are reachable only through server routes
-- (service role); devices can be listed and revoked by their owner.

create table public.sync_devices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null default 'Mac',
  token_hash text not null unique check (char_length(token_hash) = 64),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);
create index on public.sync_devices (user_id);

alter table public.sync_devices enable row level security;
create policy "users see own devices, admins see org devices" on public.sync_devices
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_role(org_id, array['owner', 'admin']::public.member_role[]));
create policy "users revoke own devices" on public.sync_devices
  for update to authenticated
  using (user_id = (select auth.uid()) or private.has_role(org_id, array['owner', 'admin']::public.member_role[]))
  with check (user_id = (select auth.uid()) or private.has_role(org_id, array['owner', 'admin']::public.member_role[]));

create table public.sync_pairings (
  id uuid primary key default gen_random_uuid(),
  user_code text not null unique,
  poll_secret_hash text not null check (char_length(poll_secret_hash) = 64),
  device_name text not null default 'Mac',
  status text not null default 'pending' check (status in ('pending', 'approved', 'consumed', 'expired')),
  org_id uuid references public.organizations on delete cascade,
  user_id uuid references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now()
);
-- RLS on, no policies, no grants: only the service role (server routes) touches pairings.
alter table public.sync_pairings enable row level security;
revoke all on public.sync_pairings from anon, authenticated;

grant select, update on public.sync_devices to authenticated;
revoke insert, delete on public.sync_devices from authenticated;
