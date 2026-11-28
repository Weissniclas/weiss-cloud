-- Phase 2a: content planning (posts per platform, media, client approval links).
-- Publishing to the platforms (worker + OAuth) follows in phase 2b.

create type public.post_format as enum ('feed', 'carousel', 'reel', 'story', 'short', 'video');

alter table public.posts
  add column format public.post_format not null default 'feed',
  add column platforms public.platform[] not null default '{}',
  -- per-platform caption, e.g. {"linkedin": "Längere Version …"}
  add column caption_overrides jsonb not null default '{}'::jsonb,
  add column first_comment text,
  add column assignee_id uuid references auth.users on delete set null,
  add column published_at timestamptz;

create index on public.posts (client_id, scheduled_at);

-- ---------------------------------------------------------------------------
-- Media assets (files live in the private "media" bucket under {org_id}/{client_id}/...)
-- ---------------------------------------------------------------------------

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  post_id uuid references public.posts on delete set null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  width integer,
  height integer,
  duration_sec numeric,
  position integer not null default 0,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade,
  check (storage_path like org_id::text || '/' || client_id::text || '/%')
);
create index on public.media_assets (post_id, position);
create index on public.media_assets (client_id, created_at desc);

alter table public.media_assets enable row level security;
create policy "team manages media of accessible clients" on public.media_assets
  for all to authenticated
  using (private.is_team_member(org_id) and private.can_access_client(client_id))
  with check (private.is_team_member(org_id) and private.can_access_client(client_id));

-- ---------------------------------------------------------------------------
-- Approval links: the client opens /freigabe/<token> without logging in.
-- Only a SHA-256 hash of the token is stored; the public page is served server-side.
-- ---------------------------------------------------------------------------

create type public.approval_status as enum ('pending', 'approved', 'changes_requested', 'revoked');

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  status public.approval_status not null default 'pending',
  expires_at timestamptz not null default now() + interval '14 days',
  client_comment text,
  responded_at timestamptz,
  viewed_at timestamptz,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.approvals (post_id, created_at desc);

alter table public.approvals enable row level security;
create policy "team manages approvals of accessible posts" on public.approvals
  for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.org_id = approvals.org_id
                 and private.is_team_member(p.org_id) and private.can_access_client(p.client_id)))
  with check (exists (select 1 from public.posts p where p.id = post_id and p.org_id = approvals.org_id
                 and private.is_team_member(p.org_id) and private.can_access_client(p.client_id)));

-- Explicit grants (new projects do not expose tables to the Data API automatically).
grant select, insert, update, delete on public.media_assets, public.approvals to authenticated;

-- ---------------------------------------------------------------------------
-- Storage bucket + object policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

create or replace function private.can_access_media_path(_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  _parts text[] := string_to_array(_name, '/');
begin
  if array_length(_parts, 1) < 3 then
    return false;
  end if;
  return private.is_team_member(_parts[1]::uuid) and private.can_access_client(_parts[2]::uuid)
    and exists (select 1 from public.clients c where c.id = _parts[2]::uuid and c.org_id = _parts[1]::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;
revoke execute on function private.can_access_media_path(text) from public, anon;
grant execute on function private.can_access_media_path(text) to authenticated;

create policy "team reads media files" on storage.objects
  for select to authenticated using (bucket_id = 'media' and private.can_access_media_path(name));
create policy "team uploads media files" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and private.can_access_media_path(name));
create policy "team updates media files" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and private.can_access_media_path(name))
  with check (bucket_id = 'media' and private.can_access_media_path(name));
create policy "team deletes media files" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and private.can_access_media_path(name));

-- ---------------------------------------------------------------------------
-- Video inbox: uploaded videos get frames (extracted in the browser), an AI caption and
-- are planned into the client's next free posting slot.
-- ---------------------------------------------------------------------------

create type public.media_status as enum ('uploaded', 'processing', 'planned', 'failed');

alter table public.media_assets
  add column status public.media_status not null default 'uploaded',
  add column frame_paths text[] not null default '{}',
  add column note text,                 -- optional hint from the uploader ("Worum geht's?")
  add column error text;

-- Weekly posting slots per client, in Europe/Berlin local time.
create table public.posting_slots (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),   -- ISO: 1 = Monday
  time_of_day time not null,
  platforms public.platform[] not null default '{instagram}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade,
  unique (client_id, weekday, time_of_day)
);

alter table public.posting_slots enable row level security;
create policy "team reads slots of accessible clients" on public.posting_slots
  for select to authenticated using (private.is_team_member(org_id) and private.can_access_client(client_id));
create policy "staff manages slots" on public.posting_slots
  for all to authenticated using (private.is_staff(org_id)) with check (private.is_staff(org_id));

-- AI cost tracking per client (see masterplan 6.11)
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  client_id uuid references public.clients on delete set null,
  purpose text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.ai_usage (org_id, created_at desc);

alter table public.ai_usage enable row level security;
create policy "staff reads ai usage" on public.ai_usage
  for select to authenticated using (private.is_staff(org_id));
create policy "team logs ai usage" on public.ai_usage
  for insert to authenticated with check (private.is_team_member(org_id) and created_by = (select auth.uid()));

grant select, insert, update, delete on public.posting_slots, public.ai_usage to authenticated;
