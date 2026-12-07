"use client";

import * as React from "react";
import { BellRing, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { notifyRemindersBulkAction } from "@/server/actions/reminders";
import { cn } from "@/lib/format";
import { ReminderRow, type ReminderRowData } from "./reminder-row";

export interface ReminderGroup {
  key: string;
  title: string;
  hint: string;
  dot: string;
  rows: ReminderRowData[];
}

/** Bandeja de recordatorios agrupada, con selección múltiple para "Marcar como avisados". */
export function ReminderInbox({ groups, today }: { groups: ReminderGroup[]; today: string }) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [pending, startTransition] = React.useTransition();
  const selectable = React.useMemo(() => new Set(groups.flatMap((g) => g.rows).filter((r) => r.status === "PENDING").map((r) => r.id)), [groups]);

  // Si una fila desaparece (se avisó, se pospuso), sale de la selección.
  React.useEffect(() => {
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => selectable.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [selectable]);

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  function toggleGroup(g: ReminderGroup, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of g.rows) {
        if (r.status !== "PENDING") continue;
        if (on) next.add(r.id);
        else next.delete(r.id);
      }
      return next;
    });
  }

  function markSelected() {
    const ids = [...selected];
    startTransition(async () => {
      const res = await notifyRemindersBulkAction(ids);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.count === 1 ? "1 recordatorio marcado como avisado" : `${res.count} recordatorios marcados como avisados`);
      setSelected(new Set());
    });
  }

  return (
    <>
      <div className="space-y-3 sm:space-y-4">
        {groups.map((g, gi) => {
          const pendings = g.rows.filter((r) => r.status === "PENDING");
          const allOn = pendings.length > 0 && pendings.every((r) => selected.has(r.id));
          return (
            <Section
              key={g.key}
              className="glass rise rounded-card px-5 pb-3 pt-5 sm:px-6 sm:pt-6"
              description={g.hint}
              title={
                <span className="flex items-center gap-2.5">
                  <span className={cn("size-2.5 rounded-full", g.dot)} aria-hidden />
                  {g.title}
                  <span className="tnum text-base font-medium text-ink-3">{g.rows.length}</span>
                </span>
              }
              action={
                pendings.length > 1 ? (
                  <Button size="sm" variant="ghost" onClick={() => toggleGroup(g, !allOn)}>
                    {allOn ? "Quitar selección" : `Seleccionar ${pendings.length}`}
                  </Button>
                ) : undefined
              }
            >
              <ul className="-mx-2 divide-y divide-line sm:-mx-3" style={{ ["--i" as string]: gi }}>
                {g.rows.map((r) => (
                  <ReminderRow key={r.id} r={r} today={today} selected={selected.has(r.id)} onSelectedChange={(on) => toggle(r.id, on)} />
                ))}
              </ul>
            </Section>
          );
        })}
      </div>

      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Acciones sobre la selección"
          className="night-scope rise fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-xl items-center gap-2 rounded-full bg-night py-2 pl-5 pr-2 text-night-fg shadow-pop"
        >
          <p className="flex-1 text-sm font-medium" aria-live="polite">
            <span className="tnum text-xl font-semibold tracking-[-0.015em]">{selected.size}</span>{" "}
            {selected.size === 1 ? "seleccionado" : "seleccionados"}
          </p>
          <Button size="md" variant="ghost" className="text-night-fg-2 hover:bg-night-2 hover:text-night-fg max-sm:px-3" onClick={() => setSelected(new Set())}>
            <X className="size-4" strokeWidth={1.75} aria-hidden /> Limpiar
          </Button>
          <Button size="md" variant="secondary" loading={pending} onClick={markSelected}>
            <BellRing className="size-4" strokeWidth={1.75} aria-hidden /> Marcar como avisados
          </Button>
        </div>
      )}
    </>
  );
}
