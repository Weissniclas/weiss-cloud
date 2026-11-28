-- Expose public tables to signed-in users via the Data API. Newer Supabase projects no longer
-- grant this automatically. RLS (enabled on every table) still decides which rows are visible.
-- anon gets nothing: every page except login/legal requires a session.

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Future tables/sequences created by migrations get the same grants.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- anon never needs our functions (RLS helpers, triggers, RPCs).
revoke execute on all functions in schema public from anon;
alter default privileges in schema public revoke execute on functions from anon;
