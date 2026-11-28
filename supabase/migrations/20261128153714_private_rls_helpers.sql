-- Security advisor fixes:
-- 1) RLS helper functions are SECURITY DEFINER and must not be callable through the Data API.
--    Move them (and the auth trigger function) into a non-exposed "private" schema. Policies and
--    triggers reference functions by OID, so they keep working without being recreated.
-- 2) Wrap auth.uid() in (select ...) inside policies so Postgres evaluates it once per query.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_team_member(uuid)                    set schema private;
alter function public.has_role(uuid, public.member_role[])    set schema private;
alter function public.is_client_of(uuid)                      set schema private;
alter function public.is_staff(uuid)                          set schema private;
alter function public.can_access_client(uuid)                 set schema private;
alter function public.shares_org_with(uuid)                   set schema private;
alter function public.handle_new_user()                       set schema private;

-- Policies run as the querying role, so authenticated needs EXECUTE on the helpers (not via REST).
revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_team_member(uuid)                 to authenticated;
grant execute on function private.has_role(uuid, public.member_role[]) to authenticated;
grant execute on function private.is_client_of(uuid)                   to authenticated;
grant execute on function private.is_staff(uuid)                       to authenticated;
grant execute on function private.can_access_client(uuid)              to authenticated;
grant execute on function private.shares_org_with(uuid)                to authenticated;
revoke execute on function private.handle_new_user() from authenticated;

-- PUBLIC holds EXECUTE on functions by default; anon inherits it. Close that for the remaining RPCs.
revoke execute on function public.accept_invitations()     from public, anon;
revoke execute on function public.can_bootstrap()          from public, anon;
revoke execute on function public.create_organization(text) from public, anon;
revoke execute on function public.win_deal(uuid)           from public, anon;
revoke execute on function public.set_updated_at()         from public, anon, authenticated;
revoke execute on function public.deals_stage_change()     from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;

-- auth.uid() -> (select auth.uid())
alter policy "members read their organization" on public.organizations
  using (exists (select 1 from public.memberships m where m.org_id = organizations.id and m.user_id = (select auth.uid())));

alter policy "user reads own memberships" on public.memberships
  using (user_id = (select auth.uid()));
alter policy "owners and admins update memberships" on public.memberships
  using (
    private.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and user_id <> (select auth.uid())
    and (role <> 'owner' or private.has_role(org_id, array['owner']::public.member_role[]))
  );
alter policy "owners and admins remove memberships" on public.memberships
  using (
    private.has_role(org_id, array['owner', 'admin']::public.member_role[])
    and user_id <> (select auth.uid())
    and (role <> 'owner' or private.has_role(org_id, array['owner']::public.member_role[]))
  );

alter policy "read own and teammates' profiles" on public.profiles
  using (id = (select auth.uid()) or private.shares_org_with(id));
alter policy "update own profile" on public.profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter policy "team adds notes to accessible clients" on public.notes
  with check (private.is_team_member(org_id) and private.can_access_client(client_id) and author_id = (select auth.uid()));
alter policy "authors edit own notes" on public.notes
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
alter policy "authors and admins delete notes" on public.notes
  using (author_id = (select auth.uid()) or private.has_role(org_id, array['owner', 'admin']::public.member_role[]));

alter policy "team appends activities" on public.activities
  with check (
    private.is_team_member(org_id)
    and actor_id = (select auth.uid())
    and (client_id is null and private.is_staff(org_id) or private.can_access_client(client_id))
  );
