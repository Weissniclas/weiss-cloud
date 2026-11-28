"use client";

import Link from "next/link";
import { useOptimistic, useTransition, useState } from "react";
import { OPEN_STAGES } from "@/lib/labels";
import { formatCents, formatDate } from "@/lib/format";
import type { Deal, DealStage } from "@/lib/types";
import { moveDeal } from "./actions";

type Card = Pick<Deal, "id" | "title" | "contact_name" | "stage" | "value_cents" | "probability" | "next_step" | "next_step_at">;

export function Board({ deals, today }: { deals: Card[]; today: string }) {
  const [optimistic, setOptimistic] = useOptimistic(deals, (state, { id, stage }: { id: string; stage: DealStage }) =>
    state.map((d) => (d.id === id ? { ...d, stage } : d)),
  );
  const [, startTransition] = useTransition();
  const [over, setOver] = useState<DealStage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const move = (id: string, stage: DealStage) =>
    startTransition(async () => {
      setOptimistic({ id, stage });
      const res = await moveDeal(id, stage);
      setError(res?.error ?? null);
    });

  return (
    <>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
        {OPEN_STAGES.map((col) => {
          const items = optimistic.filter((d) => d.stage === col.key);
          const sum = items.reduce((a, d) => a + d.value_cents, 0);
          return (
            <div
              key={col.key}
              onDragOver={(e) => { e.preventDefault(); setOver(col.key); }}
              onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                if (id) move(id, col.key);
              }}
              className={`flex w-72 shrink-0 snap-start flex-col rounded-xl border p-2 transition ${over === col.key ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800" : "border-neutral-200 bg-neutral-100/60 dark:border-neutral-800 dark:bg-neutral-900"}`}
            >
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h3 className="text-sm font-semibold">{col.label} <span className="font-normal text-neutral-500">{items.length}</span></h3>
                <span className="text-xs tabular-nums text-neutral-500">{formatCents(sum)}</span>
              </div>
              <div className="flex min-h-24 flex-col gap-2">
                {items.map((d) => {
                  const overdue = d.next_step_at != null && d.next_step_at < today;
                  const dueToday = d.next_step_at === today;
                  return (
                    <div
                      key={d.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", d.id)}
                      className="cursor-grab rounded-lg border border-neutral-200 bg-white p-3 text-sm shadow-sm active:cursor-grabbing dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <Link href={`/sales/${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                      {d.contact_name && <p className="text-xs text-neutral-500">{d.contact_name}</p>}
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="tabular-nums">{formatCents(d.value_cents)} · {d.probability} %</span>
                      </div>
                      <p className={`mt-1 text-xs ${overdue ? "font-medium text-red-600" : dueToday ? "font-medium text-amber-600" : "text-neutral-500"}`}>
                        {d.next_step_at ? `${overdue ? "Überfällig: " : dueToday ? "Heute: " : ""}${d.next_step ?? "Nächster Schritt"} · ${formatDate(d.next_step_at)}` : "⚠ Kein nächster Schritt"}
                      </p>
                      <select
                        aria-label="Phase ändern"
                        value={d.stage}
                        onChange={(e) => move(d.id, e.target.value as DealStage)}
                        className="mt-2 w-full rounded border border-neutral-200 bg-transparent px-1 py-0.5 text-xs md:hidden dark:border-neutral-800"
                      >
                        {OPEN_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
