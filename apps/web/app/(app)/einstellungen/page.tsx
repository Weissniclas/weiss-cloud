import { Badge, Card, Field, Input, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { ROLE_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { MemberRole, Profile } from "@/lib/types";
import { changeRole, inviteMember, removeMember, renameOrganization, revokeInvitation, updateProfile } from "./actions";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const s = await requireSession();
  const [{ data: members }, { data: invites }, { data: me }] = await Promise.all([
    s.supabase.from("memberships").select("user_id, role, created_at").eq("org_id", s.orgId).neq("role", "client").order("created_at"),
    s.isAdmin
      ? s.supabase.from("invitations").select("id, email, role, created_at").eq("org_id", s.orgId).is("accepted_at", null).order("created_at")
      : Promise.resolve({ data: [] as { id: string; email: string; role: MemberRole; created_at: string }[] }),
    s.supabase.from("profiles").select("full_name").eq("id", s.userId).maybeSingle(),
  ]);
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = ids.length
    ? await s.supabase.from("profiles").select("id, email, full_name").in("id", ids)
    : { data: [] as Profile[] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p as Profile]));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Dein Profil">
          <ActionForm action={updateProfile} className="flex flex-col gap-3">
            <Field label="Name">
              <Input name="full_name" defaultValue={me?.full_name ?? ""} placeholder="Vor- und Nachname" />
            </Field>
            <div><SubmitButton variant="secondary">Speichern</SubmitButton></div>
          </ActionForm>
        </Card>
        {s.isAdmin && (
          <Card title="Agentur">
            <ActionForm action={renameOrganization} className="flex flex-col gap-3">
              <Field label="Name der Agentur">
                <Input name="name" defaultValue={s.orgName} required minLength={2} />
              </Field>
              <div><SubmitButton variant="secondary">Speichern</SubmitButton></div>
            </ActionForm>
          </Card>
        )}
      </div>

      <Card title={`Team (${members?.length ?? 0})`}>
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {(members ?? []).map((m) => {
            const p = byId.get(m.user_id);
            const editable = s.isAdmin && m.user_id !== s.userId && m.role !== "owner" && (s.role === "owner" || m.role !== "admin");
            return (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p?.full_name ?? p?.email ?? "Unbekannt"}</p>
                  <p className="truncate text-xs text-neutral-500">{p?.email} · seit {formatDate(m.created_at)}</p>
                </div>
                {editable ? (
                  <div className="flex items-center gap-2">
                    <form action={changeRole} className="flex items-center gap-2">
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <Select name="role" defaultValue={m.role} className="w-auto">
                        {s.role === "owner" && <option value="admin">Admin</option>}
                        <option value="member">Teammitglied</option>
                        <option value="freelancer">Freelancer</option>
                      </Select>
                      <SubmitButton variant="secondary">Ändern</SubmitButton>
                    </form>
                    <form action={removeMember}>
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <ConfirmSubmit message="Dieses Teammitglied aus der Agentur entfernen?">Entfernen</ConfirmSubmit>
                    </form>
                  </div>
                ) : (
                  <Badge tone={m.role === "owner" ? "blue" : "neutral"}>{ROLE_LABELS[m.role as MemberRole]}</Badge>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {s.isAdmin && (
        <Card title="Teammitglied einladen">
          <ActionForm action={inviteMember} resetOnSuccess className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="E-Mail" className="flex-1">
              <Input name="email" type="email" required placeholder="name@agentur.de" />
            </Field>
            <Field label="Rolle">
              <Select name="role" defaultValue="member">
                {s.role === "owner" && <option value="admin">Admin</option>}
                <option value="member">Teammitglied</option>
                <option value="freelancer">Freelancer (nur zugewiesene Kunden)</option>
              </Select>
            </Field>
            <SubmitButton>Einladen</SubmitButton>
          </ActionForm>
          {(invites ?? []).length > 0 && (
            <ul className="mt-4 divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {(invites ?? []).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">{i.email} <span className="text-neutral-500">· {ROLE_LABELS[i.role as MemberRole]} · eingeladen {formatDate(i.created_at)}</span></span>
                  <form action={revokeInvitation}>
                    <input type="hidden" name="id" value={i.id} />
                    <SubmitButton variant="ghost">Zurückziehen</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
