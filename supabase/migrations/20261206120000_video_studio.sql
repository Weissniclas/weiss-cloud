-- Video studio: browser-based editing of client videos.
-- Raw footage is stored as media_assets (kind = 'raw') and never planned automatically.
-- An edit keeps its timeline (clips, texts) as JSON; rendering happens in the browser and the
-- result goes through the normal upload/plan pipeline as a new post.

create type public.media_kind as enum ('post', 'raw');

alter table public.media_assets
  add column kind public.media_kind not null default 'post';
create index on public.media_assets (client_id, kind, created_at desc);

create type public.video_format as enum ('9:16', '1:1', '4:5', '16:9');

create table public.video_edits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  client_id uuid not null,
  title text not null default 'Neuer Schnitt' check (char_length(title) between 1 and 200),
  format public.video_format not null default '9:16',
  -- {"clips": [{id, assetId, in, out, volume, focusX, focusY, zoom}], "texts": [{id, text, start, end, ...}]}
  timeline jsonb not null default '{"clips": [], "texts": []}'::jsonb
    check (jsonb_typeof(timeline) = 'object' and pg_column_size(timeline) < 262144),
  post_id uuid references public.posts on delete set null,
  exported_at timestamptz,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index on public.video_edits (org_id, updated_at desc);
create index on public.video_edits (client_id, updated_at desc);

create trigger set_updated_at before update on public.video_edits
  for each row execute function public.set_updated_at();

alter table public.video_edits enable row level security;
create policy "team manages edits of accessible clients" on public.video_edits
  for all to authenticated
  using (private.is_team_member(org_id) and private.can_access_client(client_id))
  with check (private.is_team_member(org_id) and private.can_access_client(client_id));

grant select, insert, update, delete on public.video_edits to authenticated, service_role;
