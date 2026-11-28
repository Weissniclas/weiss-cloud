import { CalendarClock } from "lucide-react";
import { Card, Input } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { WEEKDAYS, type Platform } from "@/lib/slots";
import { addSlot, deleteSlot } from "@/app/(app)/content/actions";
import { PlatformCheckboxes, PlatformChips } from "./platforms";

type SlotRow = { id: string; weekday: number; time_of_day: string; platforms: Platform[] };

export function SlotsCard({ clientId, slots, canEdit }: { clientId: string; slots: SlotRow[]; canEdit: boolean }) {
  const sorted = [...slots].sort((a, b) => a.weekday - b.weekday || a.time_of_day.localeCompare(b.time_of_day));
  return (
    <Card icon={CalendarClock} accent="orange" title="Posting-Slots">
      <p className="mb-3 text-xs text-zinc-500">Neue Videos werden automatisch in den nächsten freien Slot eingeplant (Uhrzeit Deutschland).</p>
      {sorted.length === 0 ? (
        <p className="mb-3 text-sm text-zinc-500">Noch keine Slots. Ohne Slots bekommen Videos keinen Termin.</p>
      ) : (
        <ul className="mb-3 space-y-2">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <span className="w-7 font-semibold">{WEEKDAYS[s.weekday - 1]}</span>
                <span className="tabular-nums">{s.time_of_day.slice(0, 5)}</span>
                <PlatformChips platforms={s.platforms} />
              </span>
              {canEdit && (
                <form action={deleteSlot}><input type="hidden" name="id" value={s.id} /><button className="text-zinc-400 hover:text-pop-pink" aria-label="Slot löschen">×</button></form>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-brand-600">Slot hinzufügen</summary>
          <ActionForm action={addSlot} resetOnSuccess className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="client_id" value={clientId} />
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d, i) => (
                <label key={d} className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-xs font-semibold has-[:checked]:border-brand-400 has-[:checked]:bg-brand-600 has-[:checked]:text-white">
                  <input type="checkbox" name={`d_${i + 1}`} className="sr-only" />{d}
                </label>
              ))}
            </div>
            <Input name="time" type="time" defaultValue="18:00" required className="w-32" />
            <PlatformCheckboxes selected={["instagram"]} />
            <div><SubmitButton variant="secondary">Slot speichern</SubmitButton></div>
          </ActionForm>
        </details>
      )}
    </Card>
  );
}
