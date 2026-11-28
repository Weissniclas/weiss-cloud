import { FolderSync, Laptop } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { formatDateTime } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { revokeDevice } from "./actions";

export const metadata = { title: "Mac-Sync" };

export default async function MacSyncPage() {
  const s = await requireSession();
  const { data: devices } = await s.supabase.from("sync_devices").select("id, name, created_at, last_seen_at, revoked_at, user_id").order("created_at", { ascending: false });
  return (
    <div className="space-y-6">
      <Card icon={FolderSync} accent="brand" title="So funktioniert der Ordner-Sync">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
          <li>Im Finder gibt es den Ordner <b>„Weiss Cloud“</b> (in deinem Benutzerordner) mit einem Unterordner pro Kunde.</li>
          <li>Exportiere fertige Videos in den Ordner des Kunden.</li>
          <li>Der Mac lädt sie automatisch hoch (große Videos werden verkleinert), die KI schreibt die Caption und plant sie in den nächsten freien Slot.</li>
          <li>Erledigte Videos wandern in <b>„Hochgeladen“</b>, Probleme in <b>„Fehler“</b> (mit Begründung).</li>
          <li>Im <b>Planer</b> stehen sie dann mit „Freigabe offen“, bis du freigibst.</li>
        </ol>
      </Card>
      <Card icon={Laptop} title="Verbundene Geräte">
        {(devices ?? []).length === 0 ? (
          <p className="text-sm text-ink-500">Noch kein Mac verbunden.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {(devices ?? []).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-medium">{d.name}</span> {d.revoked_at ? <Badge tone="red">getrennt</Badge> : <Badge tone="green">aktiv</Badge>}
                  <span className="block text-xs text-ink-500">verbunden {formatDateTime(d.created_at)} · zuletzt aktiv {formatDateTime(d.last_seen_at)}</span>
                </span>
                {!d.revoked_at && (d.user_id === s.userId || s.isAdmin) && (
                  <form action={revokeDevice}><input type="hidden" name="id" value={d.id} /><ConfirmSubmit message="Diesen Mac trennen? Er lädt dann nichts mehr hoch." variant="ghost">Trennen</ConfirmSubmit></form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
