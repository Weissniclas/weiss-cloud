import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createDb, createUser } from "./harness";

let db: PGlite;
let owner: string, member: string, freelancer: string, stranger: string, invitee: string;
let org: string, clientA: string, clientB: string;

const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = await createDb();
  owner = await createUser(db, "owner@agentur.de");
  member = await createUser(db, "member@agentur.de");
  freelancer = await createUser(db, "free@lancer.de");
  stranger = await createUser(db, "fremd@example.com");

  org = await asUser(db, owner, async () => {
    const [r] = await one<{ id: string }>("select public.create_organization('Weiss Media') as id");
    await one("insert into public.invitations (org_id, email, role) values ($1, 'member@agentur.de', 'member'), ($1, 'free@lancer.de', 'freelancer'), ($1, 'neu@agentur.de', 'member')", [r.id]);
    return r.id;
  });
  await asUser(db, member, () => one("select public.accept_invitations()"));
  await asUser(db, freelancer, () => one("select public.accept_invitations()"));

  [clientA, clientB] = await asUser(db, owner, async () => {
    const rows = await one<{ id: string }>(
      "insert into public.clients (org_id, name) values ($1, 'Bäckerei A'), ($1, 'Autohaus B') returning id",
      [org],
    );
    await one("insert into public.client_assignments (org_id, client_id, user_id) values ($1, $2, $3)", [org, rows[0].id, freelancer]);
    await one("insert into public.contracts (org_id, client_id, monthly_retainer_cents) values ($1, $2, 150000)", [org, rows[0].id]);
    return rows.map((r) => r.id);
  });
});

describe("profiles", () => {
  it("are created for new auth users", async () => {
    const rows = await one<{ email: string }>("select email from public.profiles order by email");
    expect(rows.map((r) => r.email)).toContain("owner@agentur.de");
  });
  it("teammates see each other, strangers see only themselves", async () => {
    const mine = await asUser(db, member, () => one("select id from public.profiles"));
    expect(mine).toHaveLength(3);
    const theirs = await asUser(db, stranger, () => one("select id from public.profiles"));
    expect(theirs).toHaveLength(1);
  });
});

describe("organizations & invitations", () => {
  it("a second organization cannot be bootstrapped", async () => {
    await expect(asUser(db, stranger, () => one("select public.create_organization('Fake')"))).rejects.toThrow(/bereits/);
    expect(await asUser(db, stranger, () => one<{ b: boolean }>("select public.can_bootstrap() as b"))).toEqual([{ b: false }]);
  });
  it("invitations turn into memberships with the invited role", async () => {
    const rows = await one<{ role: string }>("select role from public.memberships where user_id = $1", [freelancer]);
    expect(rows).toEqual([{ role: "freelancer" }]);
  });
  it("strangers see nothing", async () => {
    const rows = await asUser(db, stranger, () => one("select * from public.organizations"));
    expect(rows).toHaveLength(0);
  });
  it("members cannot invite or promote themselves", async () => {
    await expect(asUser(db, member, () => one("insert into public.invitations (org_id, email) values ($1, 'x@y.de')", [org]))).rejects.toThrow();
    const updated = await asUser(db, member, () => one("update public.memberships set role = 'owner' where user_id = $1 returning *", [member]));
    expect(updated).toHaveLength(0);
  });
  it("owners cannot be invited", async () => {
    await expect(asUser(db, owner, () => one("insert into public.invitations (org_id, email, role) values ($1, 'boss@y.de', 'owner')", [org]))).rejects.toThrow();
  });
});

describe("client access", () => {
  it("staff sees all clients, freelancer only assigned ones", async () => {
    expect(await asUser(db, member, () => one("select id from public.clients"))).toHaveLength(2);
    const seen = await asUser(db, freelancer, () => one<{ id: string }>("select id from public.clients"));
    expect(seen.map((r) => r.id)).toEqual([clientA]);
    expect(await asUser(db, stranger, () => one("select id from public.clients"))).toHaveLength(0);
  });
  it("freelancers cannot see contracts (money)", async () => {
    expect(await asUser(db, member, () => one("select id from public.contracts"))).toHaveLength(1);
    expect(await asUser(db, freelancer, () => one("select id from public.contracts"))).toHaveLength(0);
  });
  it("freelancers can write notes only for assigned clients", async () => {
    await asUser(db, freelancer, () => one("insert into public.notes (org_id, client_id, body) values ($1, $2, 'Hallo')", [org, clientA]));
    await expect(asUser(db, freelancer, () => one("insert into public.notes (org_id, client_id, body) values ($1, $2, 'Nope')", [org, clientB]))).rejects.toThrow();
  });
  it("child rows cannot point to another org's client", async () => {
    const other = await createUser(db, "zweite@org.de");
    // Create a second org directly (bootstrap is closed) and make the stranger its owner.
    const [o] = await one<{ id: string }>("insert into public.organizations (name) values ('Andere') returning id");
    await one("insert into public.memberships (org_id, user_id, role) values ($1, $2, 'owner')", [o.id, other]);
    await expect(asUser(db, other, () => one("insert into public.notes (org_id, client_id, body) values ($1, $2, 'x')", [o.id, clientA]))).rejects.toThrow();
  });
});

describe("sales pipeline", () => {
  it("freelancers have no access to deals", async () => {
    await asUser(db, member, () => one("insert into public.deals (org_id, title) values ($1, 'Leadtest')", [org]));
    expect(await asUser(db, freelancer, () => one("select id from public.deals"))).toHaveLength(0);
  });
  it("stage changes update probability and closed_at", async () => {
    const [d] = await asUser(db, member, () =>
      one<{ probability: number }>("update public.deals set stage = 'proposal' where title = 'Leadtest' returning probability"),
    );
    expect(d.probability).toBe(60);
  });
  it("winning a deal creates client, contact, contract, onboarding tasks and timeline", async () => {
    const clientId = await asUser(db, member, async () => {
      const [pkg] = await one<{ id: string }>(
        "insert into public.packages (org_id, name, monthly_price_cents, deliverables) values ($1, 'Growth', 250000, '{\"posts\":12,\"reels\":4}') returning id",
        [org],
      ).catch(() => [{ id: null as unknown as string }]);
      // members may not create packages -> owner does it
      expect(pkg.id).toBeNull();
      return null;
    });
    expect(clientId).toBeNull();

    const [pkg] = await asUser(db, owner, () =>
      one<{ id: string }>("insert into public.packages (org_id, name, monthly_price_cents, deliverables) values ($1, 'Growth', 250000, '{\"posts\":12,\"reels\":4}') returning id", [org]),
    );
    const [deal] = await asUser(db, member, () =>
      one<{ id: string }>("insert into public.deals (org_id, title, contact_name, contact_email, package_id) values ($1, 'Friseur C', 'Clara', 'c@friseur.de', $2) returning id", [org, pkg.id]),
    );
    const [won] = await asUser(db, member, () => one<{ id: string }>("select public.win_deal($1) as id", [deal.id]));

    const [c] = await one<{ name: string; status: string }>("select name, status from public.clients where id = $1", [won.id]);
    expect(c).toEqual({ name: "Friseur C", status: "onboarding" });
    const [contract] = await one<{ monthly_retainer_cents: number }>("select monthly_retainer_cents from public.contracts where client_id = $1", [won.id]);
    expect(contract.monthly_retainer_cents).toBe(250000);
    expect(await one("select id from public.onboarding_tasks where client_id = $1", [won.id])).toHaveLength(8);
    expect(await one("select id from public.client_contacts where client_id = $1 and is_primary", [won.id])).toHaveLength(1);
    const [dl] = await one<{ stage: string; probability: number; closed_at: string | null }>("select stage, probability, closed_at from public.deals where id = $1", [deal.id]);
    expect(dl.stage).toBe("won");
    expect(dl.probability).toBe(100);
    expect(dl.closed_at).not.toBeNull();

    // idempotent
    const [again] = await asUser(db, member, () => one<{ id: string }>("select public.win_deal($1) as id", [deal.id]));
    expect(again.id).toBe(won.id);
  });
});

describe("data api grants", () => {
  it("every public table is reachable for authenticated and closed for anon", async () => {
    const rows = await one<{ relname: string; auth: boolean; anon: boolean; rls: boolean }>(`
      select c.relname, c.relrowsecurity as rls,
        has_table_privilege('authenticated', c.oid, 'select') as auth,
        has_table_privilege('anon', c.oid, 'select') as anon
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'sync_pairings'`);
    expect(rows.length).toBeGreaterThan(10);
    for (const r of rows) expect({ table: r.relname, rls: r.rls, auth: r.auth, anon: r.anon }).toEqual({ table: r.relname, rls: true, auth: true, anon: false });
  });
  it("anonymous visitors cannot read anything", async () => {
    await expect(asUser(db, null, () => one("select * from public.clients"))).rejects.toThrow(/permission denied/);
  });
});

describe("function exposure", () => {
  it("RLS helpers live outside the API schema and anon cannot execute any of our functions", async () => {
    const rows = await one<{ schema: string; name: string; anon: boolean }>(`
      select n.nspname as schema, p.proname as name, has_function_privilege('anon', p.oid, 'execute') as anon
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')`);
    const security = rows.filter((r) => ["is_team_member", "has_role", "is_client_of", "is_staff", "can_access_client", "shares_org_with", "handle_new_user"].includes(r.name));
    expect(security.every((r) => r.schema === "private")).toBe(true);
    expect(rows.filter((r) => r.anon)).toEqual([]);
  });
  it("new auth users still get a profile through the moved trigger function", async () => {
    await createUser(db, "trigger@check.de");
    expect(await one("select id from public.profiles where email = 'trigger@check.de'")).toHaveLength(1);
  });
});

describe("content planning", () => {
  it("media files: team can upload into accessible client folders only", async () => {
    const path = (c: string) => `${org}/${c}/videos/a.mp4`;
    await asUser(db, member, () => one("insert into storage.objects (bucket_id, name) values ('media', $1)", [path(clientB)]));
    await asUser(db, freelancer, () => one("insert into storage.objects (bucket_id, name) values ('media', $1)", [path(clientA)]));
    await expect(asUser(db, freelancer, () => one("insert into storage.objects (bucket_id, name) values ('media', $1)", [path(clientB)]))).rejects.toThrow();
    await expect(asUser(db, stranger, () => one("insert into storage.objects (bucket_id, name) values ('media', $1)", [path(clientA)]))).rejects.toThrow();
    // org/client mismatch and garbage paths are rejected
    await expect(asUser(db, member, () => one("insert into storage.objects (bucket_id, name) values ('media', $1)", [`00000000-0000-0000-0000-000000000000/${clientA}/x.mp4`]))).rejects.toThrow();
    await expect(asUser(db, member, () => one("insert into storage.objects (bucket_id, name) values ('media', 'nope')"))).rejects.toThrow();
    expect(await asUser(db, freelancer, () => one("select name from storage.objects"))).toHaveLength(1);
  });

  it("media assets must live under their own org/client path", async () => {
    await asUser(db, member, () => one(
      "insert into public.media_assets (org_id, client_id, storage_path, file_name, mime_type, size_bytes) values ($1, $2, $3, 'a.mp4', 'video/mp4', 1)",
      [org, clientA, `${org}/${clientA}/videos/a.mp4`]));
    await expect(asUser(db, member, () => one(
      "insert into public.media_assets (org_id, client_id, storage_path, file_name, mime_type, size_bytes) values ($1, $2, $3, 'b.mp4', 'video/mp4', 1)",
      [org, clientA, `${org}/${clientB}/videos/b.mp4`]))).rejects.toThrow();
  });

  it("posting slots: freelancers read assigned clients' slots but cannot change them", async () => {
    await asUser(db, member, () => one("insert into public.posting_slots (org_id, client_id, weekday, time_of_day) values ($1, $2, 1, '18:00')", [org, clientA]));
    expect(await asUser(db, freelancer, () => one("select id from public.posting_slots"))).toHaveLength(1);
    const changed = await asUser(db, freelancer, () => one("update public.posting_slots set active = false returning id"));
    expect(changed).toHaveLength(0);
  });

  it("approvals and ai usage follow post / staff access", async () => {
    const [post] = await asUser(db, member, () => one<{ id: string }>("insert into public.posts (org_id, client_id, caption, format, platforms) values ($1, $2, 'Hi', 'reel', '{instagram}') returning id", [org, clientB]));
    await asUser(db, member, () => one("insert into public.approvals (org_id, post_id, token_hash) values ($1, $2, repeat('a', 64))", [org, post.id]));
    expect(await asUser(db, freelancer, () => one("select id from public.approvals"))).toHaveLength(0);
    await asUser(db, freelancer, () => one("insert into public.ai_usage (org_id, client_id, purpose, model) values ($1, $2, 'caption', 'claude-opus-5-5')", [org, clientA]));
    expect(await asUser(db, freelancer, () => one("select id from public.ai_usage"))).toHaveLength(0);
    expect(await asUser(db, owner, () => one("select id from public.ai_usage"))).toHaveLength(1);
  });
});

describe("video studio", () => {
  it("edits follow client access: freelancers only see and create edits of assigned clients", async () => {
    await asUser(db, member, () => one("insert into public.video_edits (org_id, client_id, title) values ($1, $2, 'A'), ($1, $3, 'B')", [org, clientA, clientB]));
    const seen = await asUser(db, freelancer, () => one<{ title: string }>("select title from public.video_edits"));
    expect(seen.map((r) => r.title)).toEqual(["A"]);
    await expect(asUser(db, freelancer, () => one("insert into public.video_edits (org_id, client_id) values ($1, $2)", [org, clientB]))).rejects.toThrow();
    const changed = await asUser(db, freelancer, () => one("update public.video_edits set title = 'X' where client_id = $1 returning id", [clientB]));
    expect(changed).toHaveLength(0);
    expect(await asUser(db, stranger, () => one("select id from public.video_edits"))).toHaveLength(0);
  });

  it("edits cannot point at a client of another org and reject non-object timelines", async () => {
    await expect(asUser(db, member, () => one("insert into public.video_edits (org_id, client_id) values (gen_random_uuid(), $1)", [clientA]))).rejects.toThrow();
    await expect(asUser(db, member, () => one("insert into public.video_edits (org_id, client_id, timeline) values ($1, $2, '[]')", [org, clientA]))).rejects.toThrow();
  });

  it("raw footage is a media asset of kind 'raw'", async () => {
    const [row] = await asUser(db, freelancer, () => one<{ kind: string }>(
      "insert into public.media_assets (org_id, client_id, storage_path, file_name, mime_type, size_bytes, kind) values ($1, $2, $3, 'raw.mp4', 'video/mp4', 1, 'raw') returning kind",
      [org, clientA, `${org}/${clientA}/raw/raw.mp4`]));
    expect(row.kind).toBe("raw");
  });
});

describe("mac sync", () => {
  it("devices are private to their owner (and admins); pairings are closed to clients", async () => {
    await one("insert into public.sync_devices (org_id, user_id, token_hash) values ($1, $2, repeat('b', 64))", [org, member]);
    expect(await asUser(db, member, () => one("select id from public.sync_devices"))).toHaveLength(1);
    expect(await asUser(db, owner, () => one("select id from public.sync_devices"))).toHaveLength(1);
    expect(await asUser(db, freelancer, () => one("select id from public.sync_devices"))).toHaveLength(0);
    await expect(asUser(db, member, () => one("insert into public.sync_devices (org_id, user_id, token_hash) values ($1, $2, repeat('c', 64))", [org, member]))).rejects.toThrow();
    await expect(asUser(db, member, () => one("select * from public.sync_pairings"))).rejects.toThrow(/permission denied/);
  });
});

describe("service role", () => {
  it("can read and write every public table (server routes rely on it)", async () => {
    const rows = await one<{ relname: string; ok: boolean }>(`
      select c.relname,
        has_table_privilege('service_role', c.oid, 'select') and has_table_privilege('service_role', c.oid, 'insert')
        and has_table_privilege('service_role', c.oid, 'update') and has_table_privilege('service_role', c.oid, 'delete') as ok
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'`);
    expect(rows.filter((r) => !r.ok).map((r) => r.relname)).toEqual([]);
  });
});
