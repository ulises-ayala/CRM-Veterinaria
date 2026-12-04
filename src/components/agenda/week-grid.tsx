"use client";

import * as React from "react";
import Link from "next/link";
import { assignLanes } from "@/lib/appointments";
import { APPOINTMENT_STATUS_LABEL } from "@/lib/constants";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cn } from "@/lib/format";
import { BLOCK_STYLE, STATUS_ICON } from "./status";
import type { AgendaDay, ApptData } from "./types";

const ROW = 76; // px por hora
const GUTTER = 56; // px
/** Foto mini de la mascota dentro de un bloque. */
const MINI = "!size-[18px] !rounded-md [&>svg]:!size-3";

/** Calendario semanal: columnas por día, bloques posicionados por hora, turnos solapados lado a lado. */
export function WeekGrid({
  days,
  appointments,
  nowMin,
  onOpen,
  onCreateAt,
}: {
  days: AgendaDay[];
  appointments: ApptData[];
  nowMin: number;
  onOpen: (a: ApptData) => void;
  onCreateAt: (date: string, time: string) => void;
}) {
  const byDay = React.useMemo(() => {
    const m = new Map<string, ApptData[]>();
    for (const a of appointments) m.set(a.date, [...(m.get(a.date) ?? []), a]);
    return m;
  }, [appointments]);

  // El domingo solo aparece si hay turnos ese día.
  const cols = days.filter((d) => new Date(`${d.key}T12:00:00Z`).getUTCDay() !== 0 || byDay.has(d.key));

  const minStart = appointments.length ? Math.min(...appointments.map((a) => a.startMin)) : 480;
  const maxEnd = appointments.length ? Math.max(...appointments.map((a) => a.startMin + a.durationMin)) : 1200;
  const startHour = Math.max(0, Math.min(8, Math.floor(minStart / 60)));
  const endHour = Math.min(24, Math.max(20, Math.ceil(maxEnd / 60)));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const height = hours.length * ROW;
  const template = { gridTemplateColumns: `${GUTTER}px repeat(${cols.length}, minmax(0, 1fr))` };

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="grid border-b border-line bg-paper/60" style={template}>
        <div />
        {cols.map((d) => (
          <Link
            key={d.key}
            href={`?view=day&date=${d.key}`}
            aria-label={`Ver ${d.long}`}
            className="group flex flex-col items-center gap-0.5 border-l border-line py-2.5 transition-colors duration-150 hover:bg-sunken/70"
          >
            <span className="text-xs font-medium capitalize text-ink-3">{d.weekday}</span>
            <span className={cn("tnum grid size-8 place-items-center rounded-full text-[15px] font-semibold", d.isToday ? "bg-night text-night-fg" : "text-ink")}>{d.dayNum}</span>
          </Link>
        ))}
      </div>

      <div className="relative grid" style={template}>
        <div className="relative" style={{ height }} aria-hidden>
          {hours.map((h, i) => (
            <span key={h} className="tnum absolute right-2 -translate-y-1/2 text-[11px] text-ink-3" style={{ top: i * ROW, display: i === 0 ? "none" : undefined }}>
              {String(h).padStart(2, "0")}:00
            </span>
          ))}
        </div>

        {cols.map((d) => {
          const items = byDay.get(d.key) ?? [];
          const lanes = assignLanes(items.map((a) => ({ id: a.id, start: a.startMin, end: a.startMin + a.durationMin })));
          return (
            <div
              key={d.key}
              role="group"
              aria-label={d.long}
              className={cn("relative border-l border-line", d.isToday && "bg-apricot-soft/30")}
              style={{ height }}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const min = startHour * 60 + Math.floor(((y / ROW) * 60) / 15) * 15;
                onCreateAt(d.key, `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
              }}
            >
              {hours.map((h, i) => (
                <div key={h} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-line/70" style={{ top: i * ROW }} />
              ))}
              {hours.map((h, i) => (
                <div key={`h${h}`} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line/50" style={{ top: i * ROW + ROW / 2 }} />
              ))}

              {d.isToday && nowMin >= startHour * 60 && nowMin <= endHour * 60 && (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: ((nowMin - startHour * 60) / 60) * ROW }}>
                  <span className="-ml-1 size-2 rounded-full bg-danger" />
                  <span className="h-px flex-1 bg-danger" />
                </div>
              )}

              {items.map((a) => {
                const pos = lanes.get(a.id) ?? { lane: 0, lanes: 1 };
                const top = ((a.startMin - startHour * 60) / 60) * ROW;
                const h = Math.max((a.durationMin / 60) * ROW, 26);
                const Icon = STATUS_ICON[a.status];
                const widthPct = 100 / pos.lanes;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpen(a)}
                    aria-label={`${a.time}, ${a.petName}, ${a.reason}. ${APPOINTMENT_STATUS_LABEL[a.status]}`}
                    className={cn(
                      "absolute z-10 overflow-hidden rounded-[0.55rem] border px-1.5 py-[5px] text-left",
                      "transition-[background-color,box-shadow,transform,opacity] duration-150 ease-snap hover:z-30 active:scale-[0.985]",
                      BLOCK_STYLE[a.status],
                    )}
                    style={{ top: top + 1, height: h - 2, left: `calc(${pos.lane * widthPct}% + 2px)`, width: `calc(${widthPct}% - 4px)` }}
                  >
                    {h < 46 ? (
                      <span className="flex items-center gap-1.5 leading-tight">
                        <PetPhoto species={a.species} photoUrl={a.photoUrl} size="sm" className={MINI} />
                        <span className={cn("min-w-0 flex-1 truncate text-[13px] font-semibold", a.status === "CANCELLED" && "line-through")}>{a.petName}</span>
                        <span className="tnum text-[11px] font-medium opacity-85">{a.time}</span>
                      </span>
                    ) : (
                      <span className="flex items-start gap-1.5">
                        <PetPhoto species={a.species} photoUrl={a.photoUrl} size="sm" className={h >= 62 ? "mt-px !size-8 !rounded-lg [&>svg]:!size-4" : cn(MINI, "mt-px")} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 text-[11px] font-medium leading-tight opacity-85">
                            <span className="tnum">{a.time}</span>
                            <Icon className="ml-auto size-3 shrink-0" aria-hidden />
                          </span>
                          <span className={cn("block truncate text-[13px] font-semibold leading-tight", a.status === "CANCELLED" && "line-through")}>{a.petName}</span>
                          {h >= 62 && <span className="mt-0.5 block truncate text-xs leading-tight opacity-85">{a.reason}</span>}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
