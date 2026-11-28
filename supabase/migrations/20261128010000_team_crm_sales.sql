-- Phase 0 rest + Phase 1: profiles, invitations, freelancer assignments, CRM (contacts, packages,
-- contracts, brand kits, notes, activities, onboarding tasks) and the sales pipeline (deals).

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_staff(_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = _org and m.user_id = auth.uid() and m.role in ('owner', 'admin', 'member')
  );
$$;

-- ---------------------------------------------------------------------------
-- Profiles (mirror of auth.users so teammates can see names/emails)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, lower(new.email))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert or update of email on auth.users
  for each row execute function public.handle_new_user();

-- Backfill users that signed up before this migration
insert into public.profiles (id, email)
select id, lower(email) from auth.users where email is not null
on conflict (id) do nothing;

create or replace function public.shares_org_with(_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on b.org_id = a.org_id
    where a.user_id = auth.uid() and b.user_id = _user
  );
$$;

alter table public.profiles enable row level security;
create policy "read own and teammates' profiles" on public.profiles
  for select to authenticated using (id = auth.uid() or public.shares_org_with(id));
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Invitations: owner/admin invites an email; on login the user accepts them.
-- ---------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  email text not null check (email = lower(email)),
  role public.member_role not null default 'member' check (role <> 'client' and role <> 'owner'),
  invited_by uuid references auth.users on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, email)
);

alter table public.invitations enable row level security;
create policy "owners and admins manage invitations" on public.invitations
  for all to authenticated
  using (public.has_role(org_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

create or replace function public.accept_invitations()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  _email text;
  _count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select lower(email) into _email from auth.users where id = auth.uid();

  insert into public.memberships (org_id, user_id, role)
  select i.org_id, auth.uid(), i.role
  from public.invitations i
  where i.email = _email and i.accepted_at is null
  on conflict (org_id, user_id) do nothing;
  get diagnostics _count = row_count;

  update public.invitations set accepted_at = now()
  where email = _email and accepted_at is null;

  return _count;
end;
$$;

-- First-run bootstrap only: once an organization exists, new people must be invited.
create or replace function public.can_bootstrap()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.organizations);
$$;

create or replace function public.create_organization(_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from public.organizations) then
    raise exception 'Es gibt bereits eine Organisation. Bitte lass dich einladen.';
  end if;
  insert into public.organizations (name) values (trim(_name)) returning id into _org;
  insert into public.memberships (org_id, user_id, role) values (_org, auth.uid(), 'owner');
  return _org;
end;
$$;

revoke execute on function public.accept_invitations() from public, anon;
grant execute on function public.accept_invitations() to authenticated;
revoke execute on function public.can_bootstrap() from public, anon;
grant execute on function public.can_bootstrap() to authenticated;

-- Members may not change their own role; owners can't be removed by admins.
drop policy "owners and admins manage memberships" on public.memberships;
create policy "owners and admins add memberships" on public.memberships
  for insert to authenticated
  with check (
    public.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and (role <> 'owner' or public.has_role(org_id, array['owner']::public.member_role[]))
  );
create policy "owners and admins update memberships" on public.memberships
  for update to authenticated
  using (
    public.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and user_id <> auth.uid()
    and (role <> 'owner' or public.has_role(org_id, array['owner']::public.member_role[]))
  )
  with check (
    public.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and (role <> 'owner' or public.has_role(org_id, array['owner']::public.member_role[]))
  );
create policy "owners and admins remove memberships" on public.memberships
  for delete to authenticated
  using (
    public.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and user_id <> auth.uid()
    and (role <> 'owner' or public.has_role(org_id, array['owner']::public.member_role[]))
  );

-- ---------------------------------------------------------------------------
-- Clients: richer master data, freelancer assignments, client-level access check
-- ---------------------------------------------------------------------------

alter table public.clients
  drop column monthly_retainer_cents,
  drop column contract_start,
  drop column contract_end,
  drop column notice_period_days,
  add column website text,
  add column industry text,
  add column address text,
  add column vat_id text,
  add constraint clients_id_org_unique unique (id, org_id);

create table public.client_assignments (
  org_id uuid not null,
  client_id uuid not null,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, user_id),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);

-- Staff sees every client of the org; freelancers only assigned ones; clients only themselves.
create or replace function public.can_access_client(_client uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.clients c
    join public.memberships m on m.org_id = c.org_id and m.user_id = auth.uid()
    where c.id = _client
      and (
        m.role in ('owner', 'admin', 'member')
        or (m.role = 'freelancer' and exists (
              select 1 from public.client_assignments a where a.client_id = c.id and a.user_id = auth.uid()))
      )
  );
$$;

drop policy "team reads clients" on public.clients;
drop policy "staff manages clients" on public.clients;
-- is_staff(org_id) first: can_access_client() can't see a row that is being inserted (INSERT ... RETURNING).
create policy "team reads accessible clients" on public.clients
  for select to authenticated using (public.is_staff(org_id) or public.can_access_client(id));
create policy "staff inserts clients" on public.clients
  for insert to authenticated with check (public.is_staff(org_id));
create policy "staff updates clients" on public.clients
  for update to authenticated using (public.is_staff(org_id)) with check (public.is_staff(org_id));
create policy "owners and admins delete clients" on public.clients
  for delete to authenticated using (public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

alter table public.client_assignments enable row level security;
create policy "team reads assignments" on public.client_assignments
  for select to authenticated using (public.is_team_member(org_id));
create policy "owners and admins manage assignments" on public.client_assignments
  for all to authenticated
  using (public.has_role(org_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

-- Posts follow client access (freelancers only for assigned clients)
alter table public.posts
  add constraint posts_client_org_fk foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade;
drop policy "team manages posts" on public.posts;
create policy "team manages posts of accessible clients" on public.posts
  for all to authenticated
  using (public.is_team_member(org_id) and public.can_access_client(client_id))
  with check (public.is_team_member(org_id) and public.can_access_client(client_id));

drop policy "team manages post targets" on public.post_targets;
create policy "team manages targets of accessible posts" on public.post_targets
  for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.org_id = post_targets.org_id
                 and public.is_team_member(p.org_id) and public.can_access_client(p.client_id)))
  with check (exists (select 1 from public.posts p where p.id = post_id and p.org_id = post_targets.org_id
                 and public.is_team_member(p.org_id) and public.can_access_client(p.client_id)));

drop policy "team reads social accounts" on public.social_accounts;
create policy "team reads social accounts of accessible clients" on public.social_accounts
  for select to authenticated using (public.is_team_member(org_id) and public.can_access_client(client_id));

-- ---------------------------------------------------------------------------
-- CRM tables
-- ---------------------------------------------------------------------------

create table public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  name text not null,
  position text,
  email text,
  phone text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index on public.client_contacts (client_id);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null,
  description text,
  monthly_price_cents integer not null default 0 check (monthly_price_cents >= 0),
  -- deliverables per month, e.g. {"posts": 12, "reels": 4, "reports": 1}
  deliverables jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id)
);

create type public.contract_status as enum ('draft', 'active', 'ended');

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  package_id uuid references public.packages on delete set null,
  status public.contract_status not null default 'active',
  monthly_retainer_cents integer not null default 0 check (monthly_retainer_cents >= 0),
  start_date date not null default current_date,
  end_date date,
  notice_period_days integer check (notice_period_days >= 0),
  deliverables jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade,
  check (end_date is null or end_date >= start_date)
);
create index on public.contracts (client_id);
create index on public.contracts (org_id, status);

create table public.brand_kits (
  client_id uuid primary key,
  org_id uuid not null,
  colors text[] not null default '{}',
  fonts text[] not null default '{}',
  tone_of_voice text,
  dos text,
  donts text,
  hashtag_sets text[] not null default '{}',
  sample_captions text,
  logo_path text,
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  author_id uuid references auth.users on delete set null default auth.uid(),
  body text not null check (char_length(body) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index on public.notes (client_id, created_at desc);

create table public.onboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  title text not null,
  done boolean not null default false,
  position integer not null default 0,
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index on public.onboarding_tasks (client_id, position);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  client_id uuid,
  deal_id uuid,
  actor_id uuid references auth.users on delete set null default auth.uid(),
  type text not null,      -- e.g. client_created, note_added, stage_changed, deal_won
  summary text not null,
  created_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index on public.activities (client_id, created_at desc);
create index on public.activities (deal_id, created_at desc);

create trigger set_updated_at before update on public.client_contacts  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.packages         for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.contracts        for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.brand_kits       for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.notes            for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.onboarding_tasks for each row execute function public.set_updated_at();

alter table public.client_contacts  enable row level security;
alter table public.packages         enable row level security;
alter table public.contracts        enable row level security;
alter table public.brand_kits       enable row level security;
alter table public.notes            enable row level security;
alter table public.onboarding_tasks enable row level security;
alter table public.activities       enable row level security;

-- Client-scoped tables: anyone on the team with access to the client may read and write.
create policy "team manages contacts of accessible clients" on public.client_contacts
  for all to authenticated
  using (public.is_team_member(org_id) and public.can_access_client(client_id))
  with check (public.is_team_member(org_id) and public.can_access_client(client_id));
create policy "team manages brand kits of accessible clients" on public.brand_kits
  for all to authenticated
  using (public.is_team_member(org_id) and public.can_access_client(client_id))
  with check (public.is_team_member(org_id) and public.can_access_client(client_id));
create policy "client reads own brand kit" on public.brand_kits
  for select to authenticated using (public.is_client_of(client_id));
create policy "team manages onboarding tasks of accessible clients" on public.onboarding_tasks
  for all to authenticated
  using (public.is_team_member(org_id) and public.can_access_client(client_id))
  with check (public.is_team_member(org_id) and public.can_access_client(client_id));

create policy "team reads notes of accessible clients" on public.notes
  for select to authenticated using (public.is_team_member(org_id) and public.can_access_client(client_id));
create policy "team adds notes to accessible clients" on public.notes
  for insert to authenticated
  with check (public.is_team_member(org_id) and public.can_access_client(client_id) and author_id = auth.uid());
create policy "authors edit own notes" on public.notes
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "authors and admins delete notes" on public.notes
  for delete to authenticated
  using (author_id = auth.uid() or public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

-- Money: packages are visible to the team, contracts only to staff (no freelancers).
create policy "team reads packages" on public.packages
  for select to authenticated using (public.is_team_member(org_id));
create policy "owners and admins manage packages" on public.packages
  for all to authenticated
  using (public.has_role(org_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(org_id, array['owner', 'admin']::public.member_role[]));

create policy "staff reads contracts" on public.contracts
  for select to authenticated using (public.is_staff(org_id));
create policy "staff manages contracts" on public.contracts
  for all to authenticated using (public.is_staff(org_id)) with check (public.is_staff(org_id));

-- Activities are an append-only timeline.
create policy "team reads activities" on public.activities
  for select to authenticated
  using (
    public.is_team_member(org_id)
    and (
      (client_id is not null and public.can_access_client(client_id))
      or (client_id is null and public.is_staff(org_id))
    )
  );
create policy "team appends activities" on public.activities
  for insert to authenticated
  with check (
    public.is_team_member(org_id)
    and actor_id = auth.uid()
    and (client_id is null and public.is_staff(org_id) or public.can_access_client(client_id))
  );

-- ---------------------------------------------------------------------------
-- Sales pipeline
-- ---------------------------------------------------------------------------

create type public.deal_stage as enum (
  'new', 'contacted', 'meeting', 'proposal', 'negotiation', 'won', 'lost'
);
create type public.lead_source as enum (
  'website', 'instagram', 'referral', 'cold_outreach', 'ads', 'event', 'other'
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  title text not null,                -- usually the company name
  contact_name text,
  contact_email text,
  contact_phone text,
  source public.lead_source not null default 'other',
  stage public.deal_stage not null default 'new',
  value_cents integer not null default 0 check (value_cents >= 0),  -- expected monthly retainer
  probability integer not null default 10 check (probability between 0 and 100),
  package_id uuid references public.packages on delete set null,
  expected_close_date date,
  next_step text,
  next_step_at date,
  lost_reason text,
  owner_id uuid references auth.users on delete set null default auth.uid(),
  client_id uuid references public.clients on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.deals (org_id, stage);
create index on public.deals (org_id, next_step_at);
create trigger set_updated_at before update on public.deals for each row execute function public.set_updated_at();

alter table public.activities
  add constraint activities_deal_fk foreign key (deal_id) references public.deals on delete cascade;

alter table public.deals enable row level security;
create policy "staff manages deals" on public.deals
  for all to authenticated using (public.is_staff(org_id)) with check (public.is_staff(org_id));

-- Keep probability/closed_at consistent with the stage and log stage changes.
create or replace function public.deals_stage_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    if tg_op = 'UPDATE' and new.probability = old.probability or tg_op = 'INSERT' and new.probability = 10 then
      new.probability := case new.stage
        when 'new' then 10 when 'contacted' then 20 when 'meeting' then 40
        when 'proposal' then 60 when 'negotiation' then 80 when 'won' then 100 when 'lost' then 0 end;
    end if;
    new.closed_at := case when new.stage in ('won', 'lost') then coalesce(new.closed_at, now()) else null end;
  end if;
  return new;
end;
$$;
create trigger deals_stage_change before insert or update on public.deals
  for each row execute function public.deals_stage_change();

-- Won deal -> client + primary contact + contract + onboarding checklist + timeline entries.
-- Runs with the caller's rights, so RLS still applies (only staff can win deals).
create or replace function public.win_deal(_deal uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  d public.deals;
  p public.packages;
  _client uuid;
  _title text;
  _i integer := 0;
begin
  select * into d from public.deals where id = _deal for update;
  if not found then
    raise exception 'Deal nicht gefunden';
  end if;
  if d.client_id is not null then
    return d.client_id;
  end if;

  insert into public.clients (org_id, name, status)
  values (d.org_id, d.title, 'onboarding') returning id into _client;

  if d.contact_name is not null or d.contact_email is not null then
    insert into public.client_contacts (org_id, client_id, name, email, phone, is_primary)
    values (d.org_id, _client, coalesce(d.contact_name, d.contact_email), d.contact_email, d.contact_phone, true);
  end if;

  if d.package_id is not null then
    select * into p from public.packages where id = d.package_id;
  end if;
  insert into public.contracts (org_id, client_id, package_id, status, monthly_retainer_cents, deliverables)
  values (d.org_id, _client, d.package_id, 'active',
          case when d.value_cents > 0 then d.value_cents else coalesce(p.monthly_price_cents, 0) end,
          coalesce(p.deliverables, '{}'::jsonb));

  insert into public.brand_kits (client_id, org_id) values (_client, d.org_id);

  foreach _title in array array[
    'Kickoff-Termin vereinbaren',
    'Vertrag unterschrieben zurückerhalten',
    'Brand Kit ausfüllen (Logo, Farben, Schriften, Tonalität)',
    'Social-Accounts per OAuth verbinden',
    'Zugänge zu Werbekonten erhalten',
    'Content-Strategie & Säulen festlegen',
    'Ersten Redaktionsplan erstellen',
    'Erste Rechnung stellen'
  ] loop
    insert into public.onboarding_tasks (org_id, client_id, title, position) values (d.org_id, _client, _title, _i);
    _i := _i + 1;
  end loop;

  update public.deals set stage = 'won', client_id = _client where id = d.id;

  insert into public.activities (org_id, client_id, deal_id, type, summary)
  values (d.org_id, _client, d.id, 'deal_won', 'Deal gewonnen, Kunde angelegt');

  return _client;
end;
$$;
revoke execute on function public.win_deal(uuid) from public, anon;
grant execute on function public.win_deal(uuid) to authenticated;
