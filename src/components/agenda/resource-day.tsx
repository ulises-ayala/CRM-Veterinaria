"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ILLUSTRATIONS } from "@/lib/assets";
import { cn } from "@/lib/format";
import { DayList } from "./day-list";
import { TimeGrid } from "./time-grid";
import type { ApptData, GridColumn } from "./types";

export interface ResourceColumn extends GridColumn {
  name: string;
}

/**
 * Vista Día por profesional: una columna por profesional + "Sin asignar" (desde md).
 * En celular, la misma información apilada: un bloque con lista por profesional.
 */
export function ResourceDay({
  columns,
  startHour,
  endHour,
  nowMin,
  isToday,
  emptyText,
  onOpen,
  onRegister,
  onCheckIn,
  onCreateAt,
}: {
  columns: ResourceColumn[];
  startHour: number;
  endHour: number;
  nowMin: number;
  isToday: boolean;
  emptyText: string;
  onOpen: (a: ApptData) => void;
  onRegister: (a: ApptData) => void;
  onCheckIn: (a: ApptData) => void;
  onCreateAt: (date: string, time: string, staffId?: string | null) => void;
}) {
  const total = columns.reduce((n, c) => n + c.items.length, 0);
  return (
    <>
      <div className="hidden md:block">
        <TimeGrid
          label="Agenda del día por profesional"
          columns={columns}
          startHour={startHour}
          endHour={endHour}
          nowMin={nowMin}
          minColWidth={190}
          onOpen={onOpen}
          onCreateAt={onCreateAt}
          header={(c) => {
            const col = c as ResourceColumn;
            return (
              <div className="flex items-center justify-between gap-2 px-3 py-3">
                <p className={cn("truncate text-[14px] font-semibold", col.staffId === null && "text-ink-2")}>{col.name}</p>
                <span className="tnum shrink-0 rounded-full border border-edge bg-white/70 px-2 py-0.5 text-[12px] font-semibold text-ink-2" aria-label={`${col.items.length} turnos`}>{col.items.length}</span>
              </div>
            );
          }}
        />
      </div>

      <div className="space-y-3 md:hidden">
        {total === 0 ? (
          <div className="glass rounded-card">
            <EmptyState
              illustration={ILLUSTRATIONS.emptyAgenda}
              title={emptyText}
              description="Buen momento para un mate. Cuando agendes uno, aparece acá."
              action={<Button onClick={() => onCreateAt(columns[0]?.date ?? "", "", columns[0]?.staffId)}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo turno</Button>}
            />
          </div>
        ) : (
          columns
            .filter((c) => c.items.length > 0)
            .map((c) => (
              <section key={c.key} aria-label={c.name} className="glass overflow-hidden rounded-card">
                <div className="flex items-center gap-2.5 px-4 py-3">
                  <h3 className="text-[17px]">{c.name}</h3>
                  <span className="tnum text-[13px] text-ink-3">{c.items.length}</span>
                </div>
                <DayList appointments={c.items} isToday={isToday} nowMin={nowMin} onOpen={onOpen} onRegister={onRegister} onCheckIn={onCheckIn} compactEmpty />
              </section>
            ))
        )}
      </div>
    </>
  );
}
