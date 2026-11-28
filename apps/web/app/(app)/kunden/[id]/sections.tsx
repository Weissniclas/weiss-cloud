import { Badge, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { DELIVERABLE_LABELS } from "@/lib/labels";
import { DELIVERABLE_KEYS, deliverablesText } from "@/lib/deliverables";
import { centsToInput, formatCents, formatDate, formatDateTime } from "@/lib/format";
import type { Activity, BrandKit, ClientContact, Contract, Deliverables, Note, OnboardingTask, Package } from "@/lib/types";
import {
  addContact, addNote, addTask, deleteContact, deleteNote, deleteTask, saveBrandKit, saveContract, setAssignment, toggleTask,
} from "../actions";

const Hidden = ({ clientId }: { clientId: string }) => <input type="hidden" name="client_id" value={clientId} />;

export function ContractCard({ clientId, contract, packages }: { clientId: string; contract: Contract | null; packages: Package[] }) {
  return (
    <Card title="Vertrag" actions={contract && <Badge tone={contract.status === "active" ? "green" : "neutral"}>{contract.status === "active" ? "aktiv" : contract.status === "draft" ? "Entwurf" : "beendet"}</Badge>}>
      {contract ? (
        <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-neutral-500">Retainer</dt><dd className="text-right font-semibold tabular-nums">{formatCents(contract.monthly_retainer_cents)} / Monat</dd>
          <dt className="text-neutral-500">Paket</dt><dd className="text-right">{packages.find((p) => p.id === contract.package_id)?.name ?? "individuell"}</dd>
          <dt className="text-neutral-500">Laufzeit</dt><dd className="text-right">{formatDate(contract.start_date)} – {contract.end_date ? formatDate(contract.end_date) : "unbefristet"}</dd>
          <dt className="text-neutral-500">Kündigungsfrist</dt><dd className="text-right">{contract.notice_period_days != null ? `${contract.notice_period_days} Tage` : "–"}</dd>
          <dt className="col-span-2 text-neutral-500">Leistungsumfang</dt>
          <dd className="col-span-2">{deliverablesText(contract.deliverables)}</dd>
        </dl>
      ) : (
        <p className="mb-3 text-sm text-neutral-500">Noch kein Vertrag hinterlegt.</p>
      )}
      <details open={!contract}>
        <summary className="cursor-pointer text-sm text-neutral-500">{contract ? "Bearbeiten" : "Vertrag anlegen"}</summary>
        <ActionForm action={saveContract} className="mt-3 flex flex-col gap-3">
          <Hidden clientId={clientId} />
          {contract && <input type="hidden" name="contract_id" value={contract.id} />}
          <Field label="Paket" hint="Leer lassen übernimmt Preis und Leistungen aus dem Paket.">
            <Select name="package_id" defaultValue={contract?.package_id ?? ""}>
              <option value="">Individuell</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatCents(p.monthly_price_cents)})</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Retainer (€/Monat)"><Input name="retainer" inputMode="decimal" defaultValue={centsToInput(contract?.monthly_retainer_cents)} /></Field>
            <Field label="Status">
              <Select name="status" defaultValue={contract?.status ?? "active"}>
                <option value="active">Aktiv</option><option value="draft">Entwurf</option><option value="ended">Beendet</option>
              </Select>
            </Field>
            <Field label="Beginn"><Input name="start_date" type="date" defaultValue={contract?.start_date ?? ""} /></Field>
            <Field label="Ende"><Input name="end_date" type="date" defaultValue={contract?.end_date ?? ""} /></Field>
            <Field label="Kündigungsfrist (Tage)"><Input name="notice_period_days" type="number" min={0} defaultValue={contract?.notice_period_days ?? ""} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DELIVERABLE_KEYS.map((k) => (
              <Field key={k} label={DELIVERABLE_LABELS[k]}>
                <Input name={k} type="number" min={0} defaultValue={contract?.deliverables?.[k] ?? ""} />
              </Field>
            ))}
          </div>
          <Field label="Notizen zum Vertrag"><Textarea name="notes" defaultValue={contract?.notes ?? ""} /></Field>
          <div><SubmitButton>Vertrag speichern</SubmitButton></div>
        </ActionForm>
      </details>
    </Card>
  );
}

export function DeliveryCard({ agreed, delivered }: { agreed: Deliverables; delivered: Deliverables }) {
  const keys = DELIVERABLE_KEYS.filter((k) => agreed[k]);
  return (
    <Card title="Leistungen diesen Monat">
      {keys.length === 0 ? (
        <p className="text-sm text-neutral-500">Kein Leistungsumfang im Vertrag hinterlegt.</p>
      ) : (
        <ul className="space-y-3">
          {keys.map((k) => {
            const target = agreed[k] ?? 0;
            const done = delivered[k] ?? 0;
            const pct = Math.min(100, Math.round((done / target) * 100));
            return (
              <li key={k} className="text-sm">
                <div className="mb-1 flex justify-between"><span>{DELIVERABLE_LABELS[k]}</span><span className="tabular-nums text-neutral-500">{done} / {target}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-neutral-900 dark:bg-neutral-200"}`} style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-neutral-500">Gezählt werden veröffentlichte Posts aus dem Content-Modul (ab Phase 2).</p>
    </Card>
  );
}

export function ContactsCard({ clientId, contacts }: { clientId: string; contacts: ClientContact[] }) {
  return (
    <Card title="Ansprechpartner">
      <ul className="mb-3 space-y-3">
        {contacts.map((c) => (
          <li key={c.id} className="flex items-start justify-between gap-2 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{c.name} {c.is_primary && <Badge tone="blue">Haupt</Badge>}</p>
              {c.position && <p className="text-neutral-500">{c.position}</p>}
              {c.email && <a href={`mailto:${c.email}`} className="block truncate text-neutral-600 hover:underline dark:text-neutral-400">{c.email}</a>}
              {c.phone && <a href={`tel:${c.phone}`} className="block text-neutral-600 hover:underline dark:text-neutral-400">{c.phone}</a>}
            </div>
            <form action={deleteContact}><input type="hidden" name="id" value={c.id} /><SubmitButton variant="ghost">×</SubmitButton></form>
          </li>
        ))}
        {contacts.length === 0 && <li className="text-sm text-neutral-500">Noch keine Ansprechpartner.</li>}
      </ul>
      <details>
        <summary className="cursor-pointer text-sm text-neutral-500">Ansprechpartner hinzufügen</summary>
        <ActionForm action={addContact} resetOnSuccess className="mt-3 flex flex-col gap-2">
          <Hidden clientId={clientId} />
          <Input name="name" required placeholder="Name" />
          <Input name="position" placeholder="Position" />
          <Input name="email" type="email" placeholder="E-Mail" />
          <Input name="phone" placeholder="Telefon" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_primary" /> Hauptansprechpartner</label>
          <div><SubmitButton variant="secondary">Hinzufügen</SubmitButton></div>
        </ActionForm>
      </details>
    </Card>
  );
}

export function BrandKitCard({ clientId, kit }: { clientId: string; kit: BrandKit | null }) {
  return (
    <Card title="Brand Kit">
      {kit && kit.colors.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {kit.colors.map((c) => (
            <span key={c} className="flex items-center gap-1 text-xs">
              <span className="h-5 w-5 rounded border border-neutral-300 dark:border-neutral-700" style={{ background: /^#[0-9a-f]{3,8}$/i.test(c) ? c : undefined }} />
              {c}
            </span>
          ))}
        </div>
      )}
      <details>
        <summary className="cursor-pointer text-sm text-neutral-500">Bearbeiten</summary>
        <ActionForm action={saveBrandKit} className="mt-3 flex flex-col gap-3">
          <Hidden clientId={clientId} />
          <Field label="Farben" hint="Hex-Werte, durch Komma getrennt"><Input name="colors" defaultValue={kit?.colors.join(", ")} placeholder="#0F172A, #F59E0B" /></Field>
          <Field label="Schriften"><Input name="fonts" defaultValue={kit?.fonts.join(", ")} placeholder="Inter, Playfair Display" /></Field>
          <Field label="Tonalität"><Textarea name="tone_of_voice" defaultValue={kit?.tone_of_voice ?? ""} placeholder="Du-Ansprache, locker, regional" /></Field>
          <Field label="Do's"><Textarea name="dos" defaultValue={kit?.dos ?? ""} /></Field>
          <Field label="Don'ts"><Textarea name="donts" defaultValue={kit?.donts ?? ""} /></Field>
          <Field label="Hashtag-Sets" hint="Ein Set pro Zeile"><Textarea name="hashtag_sets" defaultValue={kit?.hashtag_sets.join("\n")} /></Field>
          <Field label="Beispiel-Captions"><Textarea name="sample_captions" rows={4} defaultValue={kit?.sample_captions ?? ""} /></Field>
          <div><SubmitButton>Speichern</SubmitButton></div>
        </ActionForm>
      </details>
      {kit?.tone_of_voice && <p className="mt-3 text-sm"><span className="text-neutral-500">Tonalität:</span> {kit.tone_of_voice}</p>}
    </Card>
  );
}

export function OnboardingCard({ clientId, tasks }: { clientId: string; tasks: OnboardingTask[] }) {
  const done = tasks.filter((t) => t.done).length;
  return (
    <Card title="Onboarding-Checkliste" actions={tasks.length > 0 && <span className="text-xs text-neutral-500">{done}/{tasks.length} erledigt</span>}>
      <ul className="mb-3 space-y-1">
        {tasks.map((t) => (
          <li key={t.id} className="group flex items-center gap-2 text-sm">
            <form action={toggleTask}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="done" value={String(!t.done)} />
              <button aria-label={t.done ? "Als offen markieren" : "Als erledigt markieren"} className={`flex h-5 w-5 items-center justify-center rounded border ${t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-neutral-400"}`}>
                {t.done && "✓"}
              </button>
            </form>
            <span className={`flex-1 ${t.done ? "text-neutral-400 line-through" : ""}`}>{t.title}</span>
            {t.due_date && <span className="text-xs text-neutral-500">{formatDate(t.due_date)}</span>}
            <form action={deleteTask} className="opacity-0 group-hover:opacity-100"><input type="hidden" name="id" value={t.id} /><button className="text-neutral-400 hover:text-red-600" aria-label="Löschen">×</button></form>
          </li>
        ))}
        {tasks.length === 0 && <li className="text-sm text-neutral-500">Keine Aufgaben.</li>}
      </ul>
      <ActionForm action={addTask} resetOnSuccess className="flex gap-2">
        <Hidden clientId={clientId} />
        <Input name="title" placeholder="Neue Aufgabe" required />
        <Input name="due_date" type="date" className="w-40" />
        <SubmitButton variant="secondary">+</SubmitButton>
      </ActionForm>
    </Card>
  );
}

export function NotesCard({ clientId, notes, names, userId }: { clientId: string; notes: Note[]; names: Map<string, string>; userId: string }) {
  return (
    <Card title="Notizen">
      <ActionForm action={addNote} resetOnSuccess className="mb-4 flex flex-col gap-2">
        <Hidden clientId={clientId} />
        <Textarea name="body" required placeholder="Notiz, Gesprächsprotokoll, Idee …" />
        <div><SubmitButton variant="secondary">Notiz speichern</SubmitButton></div>
      </ActionForm>
      <ul className="space-y-3">
        {notes.map((n) => (
          <li key={n.id} className="rounded-lg bg-neutral-50 p-3 text-sm dark:bg-neutral-900">
            <p className="whitespace-pre-wrap">{n.body}</p>
            <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
              <span>{names.get(n.author_id ?? "") ?? "Unbekannt"} · {formatDateTime(n.created_at)}</span>
              {n.author_id === userId && (
                <form action={deleteNote}><input type="hidden" name="id" value={n.id} /><button className="hover:text-red-600">Löschen</button></form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function TimelineCard({ activities, names }: { activities: Activity[]; names: Map<string, string> }) {
  return (
    <Card title="Timeline">
      {activities.length === 0 ? (
        <p className="text-sm text-neutral-500">Noch keine Aktivitäten.</p>
      ) : (
        <ol className="space-y-3 border-l border-neutral-200 pl-4 dark:border-neutral-800">
          {activities.map((a) => (
            <li key={a.id} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-neutral-400" />
              <p>{a.summary}</p>
              <p className="text-xs text-neutral-500">{names.get(a.actor_id ?? "") ?? "System"} · {formatDateTime(a.created_at)}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export function AssignmentsCard({ clientId, freelancers, assigned }: { clientId: string; freelancers: { id: string; name: string }[]; assigned: Set<string> }) {
  return (
    <Card title="Freelancer-Zugriff">
      {freelancers.length === 0 ? (
        <p className="text-sm text-neutral-500">Keine Freelancer im Team. Teammitglieder sehen alle Kunden.</p>
      ) : (
        <ul className="space-y-2">
          {freelancers.map((f) => {
            const on = assigned.has(f.id);
            return (
              <li key={f.id} className="flex items-center justify-between text-sm">
                <span>{f.name}</span>
                <form action={setAssignment}>
                  <Hidden clientId={clientId} />
                  <input type="hidden" name="user_id" value={f.id} />
                  <input type="hidden" name="assigned" value={String(!on)} />
                  <SubmitButton variant={on ? "secondary" : "ghost"}>{on ? "✓ Zugewiesen" : "Zuweisen"}</SubmitButton>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
