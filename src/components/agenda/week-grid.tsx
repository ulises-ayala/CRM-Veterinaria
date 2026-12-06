"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/format";
import { TimeGrid } from "./time-grid";
import type { AgendaDay, ApptData, GridColumn } from "./types";

/** Calendario semanal: una columna por día. El domingo solo aparece si hay turnos. */
export function WeekGrid({
  days,
  columns,
  startHour,
  endHour,
  nowMin,
  href,
  onOpen,
  onCreateAt,
}: {
  days: AgendaDay[];
  columns: GridColumn[];
  startHour: number;
  endHour: number;
  nowMin: number;
  /** Link al día con los filtros vigentes. */
  href: (date: string) => string;
  onOpen: (a: ApptData) => void;
  onCreateAt: (date: string, time: string) => void;
}) {
  const byKey = new Map(days.map((d) => [d.key, d]));
  const cols = columns.filter((c) => new Date(`${c.date}T12:00:00Z`).getUTCDay() !== 0 || c.items.length > 0);
  return (
    <TimeGrid
      label="Semana"
      columns={cols}
      startHour={startHour}
      endHour={endHour}
      nowMin={nowMin}
      onOpen={onOpen}
      onCreateAt={(d, t) => onCreateAt(d, t)}
      header={(c) => {
        const d = byKey.get(c.date)!;
        return (
          <Link href={href(d.key)} scroll={false} aria-label={`Ver ${d.long}`} className="group flex flex-col items-center gap-0.5 py-2.5 transition-colors duration-150 hover:bg-sunken/70">
            <span className="text-xs font-medium capitalize text-ink-3">{d.weekday}</span>
            <span className={cn("tnum grid size-8 place-items-center rounded-full text-[15px] font-semibold", d.isToday ? "bg-night text-night-fg" : "text-ink")}>{d.dayNum}</span>
          </Link>
        );
      }}
    />
  );
}
