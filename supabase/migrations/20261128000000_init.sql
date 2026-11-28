-- Phase 0: core schema (organizations, memberships, clients, social accounts, posts) with RLS.

-- Enums
create type public.member_role as enum ('owner', 'admin', 'member', 'freelancer', 'client');
create type public.post_status as enum (
  'idea', 'in_progress', 'internal_review', 'client_review',
  'approved', 'scheduled', 'publishing', 'published', 'failed'
);
create type public.platform as enum ('instagram', 'facebook', 'tiktok', 'linkedin', 'youtube');

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Organizations & memberships
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null,
  status text not null default 'onboarding' check (status in ('onboarding', 'active', 'paused', 'churned')),
  monthly_retainer_cents integer check (monthly_retainer_cents >= 0),
  contract_start date,
  contract_end date,
  notice_period_days integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.member_role not null default 'member',
  client_id uuid references public.clients on delete cascade,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id),
  check ((role = 'client') = (client_id is not null))
);
create index on public.memberships (user_id);

-- Connected social accounts (token stored encrypted in Vault)
create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  platform public.platform not null,
  external_account_id text not null,
  display_name text,
  vault_secret_id uuid,
  token_expires_at timestamptz,
  status text not null default 'connected' check (status in ('connected', 'expiring', 'disconnected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, external_account_id)
);

-- Posts & targets (one post -> many platforms)
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  title text,
  caption text,
  status public.post_status not null default 'idea',
  scheduled_at timestamptz,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_targets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  social_account_id uuid not null references public.social_accounts on delete cascade,
  format text not null check (format in ('feed', 'carousel', 'reel', 'story', 'short', 'video')),
  caption_override text,
  status public.post_status not null default 'scheduled',
  attempts integer not null default 0,
  external_id text,  -- set = already published, never post again
  permalink text,
  last_error text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, social_account_id)
);

create trigger set_updated_at before update on public.organizations   for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.clients         for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.social_accounts for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.posts           for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.post_targets    for each row execute function public.set_updated_at();

create index on public.clients (org_id);
create index on public.posts (org_id, scheduled_at);
create index on public.post_targets (status);

-- RLS helpers (security definer avoids recursive policy checks on memberships)
create or replace function public.is_team_member(_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = _org and m.user_id = auth.uid()
      and m.role in ('owner', 'admin', 'member', 'freelancer')
  );
$$;

create or replace function public.has_role(_org uuid, _roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = _org and m.user_id = auth.uid() and m.role = any(_roles)
  );
$$;

create or replace function public.is_client_of(_client uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.client_id = _client and m.user_id = auth.uid() and m.role = 'client'
  );
$$;

-- Onboarding: create an organization and make the caller its owner.
create or replace function public.create_organization(_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.organizations (name) values (trim(_name)) returning id into _org;
  insert into public.memberships (org_id, user_id, role) values (_org, auth.uid(), 'owner');
  return _org;
end;
$$;

revoke execute on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to authenticated;

-- Enable RLS everywhere
alter table public.organizations   enable row level security;
alter table public.memberships     enable row level security;
alter table public.clients         enable row level security;
alter table public.social_accounts enable row level security;
alter table public.posts           enable row level security;
alter table public.post_targets    enable row level security;

-- organizations
create policy "members read their organization" on public.organizations
  for select to authenticated using (
    exists (select 1 from public.memberships m where m.org_id = organizations.id and m.user_id = auth.uid())
  );
create policy "owners and admins update organization" on public.organizations
  for update to authenticated
  using (public.has_role(id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(id, array['owner', 'admin']::public.member_role[]));

-- memberships
create policy "user reads own memberships" on public.memberships
  for select to authenticated using (user_id = auth.uid());
create policy "team reads org memberships" on public.memberships
  for select to authenticated using (public.is_team_member(org_id));
create policy "owners and admins manage memberships" on public.memberships
  for all to authenticated
  using (public.has_role(org_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

-- clients (freelancer restriction to assigned clients follows in phase 1)
create policy "team reads clients" on public.clients
  for select to authenticated using (public.is_team_member(org_id));
create policy "staff manages clients" on public.clients
  for all to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'member']::public.member_role[]))
  with check (public.has_role(org_id, array['owner', 'admin', 'member']::public.member_role[]));
create policy "client reads own client" on public.clients
  for select to authenticated using (public.is_client_of(id));

-- posts
create policy "team manages posts" on public.posts
  for all to authenticated
  using (public.is_team_member(org_id)) with check (public.is_team_member(org_id));
create policy "client reads own posts" on public.posts
  for select to authenticated using (public.is_client_of(client_id));

-- post_targets
create policy "team manages post targets" on public.post_targets
  for all to authenticated
  using (public.is_team_member(org_id)) with check (public.is_team_member(org_id));

-- social_accounts: read only for the team; writes (tokens) happen server-side with the secret key
create policy "team reads social accounts" on public.social_accounts
  for select to authenticated using (public.is_team_member(org_id));
