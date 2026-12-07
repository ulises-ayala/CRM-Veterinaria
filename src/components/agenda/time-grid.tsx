"use client";

import * as React from "react";
import { assignLanes } from "@/lib/appointments";
import { APPOINTMENT_STATUS_LABEL } from "@/lib/constants";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cn } from "@/lib/format";
import { BLOCK_STYLE, STATUS_ICON } from "./status";
import { serviceDot } from "./service-colors";
import type { ApptData, GridColumn } from "./types";

const ROW = 76; // px por hora
const GUTTER = 56; // px
/** Foto mini de la mascota dentro de un bloque. */
const MINI = "!size-[18px] !rounded-md [&>svg]:!size-3";

/**
 * Grilla horaria genérica: una columna por día (semana) o por profesional (día).
 * Los bloques se posicionan por hora y los turnos que se pisan van lado a lado.
 * Con `minColWidth` la grilla scrollea horizontalmente DENTRO de su contenedor (nunca la página).
 */
export function TimeGrid({
  columns,
  header,
  startHour,
  endHour,
  nowMin,
  minColWidth = 0,
  label,
  onOpen,
  onCreateAt,
}: {
  columns: GridColumn[];
  /** Encabezado de cada columna. */
  header: (c: GridColumn) => React.ReactNode;
  startHour: number;
  endHour: number;
  nowMin: number;
  minColWidth?: number;
  label: string;
  onOpen: (a: ApptData) => void;
  onCreateAt: (date: string, time: string, staffId?: string | null) => void;
}) {
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const height = hours.length * ROW;
  const template = { gridTemplateColumns: `${GUTTER}px repeat(${columns.length}, minmax(${minColWidth}px, 1fr))` };
  const minWidth = minColWidth ? GUTTER + columns.length * minColWidth : undefined;
  const top = (min: number) => ((min - startHour * 60) / 60) * ROW;
  // Teñir "hoy" solo cuando hay otros días al lado (semana); en la vista por profesional todas las columnas son hoy.
  const tintToday = columns.some((c) => !c.isToday);

  return (
    <div className="overflow-x-auto rounded-card glass" role="region" aria-label={label} tabIndex={minColWidth ? 0 : undefined}>
      <div style={{ minWidth }}>
        <div className="grid border-b border-line bg-white/45" style={template}>
          <div />
          {columns.map((c) => (
            <div key={c.key} className="min-w-0 border-l border-line">{header(c)}</div>
          ))}
        </div>

        <div className="relative grid" style={template}>
          <div className="relative" style={{ height }} aria-hidden>
            {hours.map((h, i) => (
              <span key={h} className={cn("tnum absolute right-2 text-[12px] text-ink-3", i === 0 ? "translate-y-1" : "-translate-y-1/2")} style={{ top: i * ROW }}>
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>

          {columns.map((c) => {
            const lanes = assignLanes(c.items.map((a) => ({ id: a.id, start: a.startMin, end: a.startMin + a.durationMin })));
            const gridStart = startHour * 60;
            const gridEnd = endHour * 60;
            return (
              <div
                key={c.key}
                role="group"
                aria-label={c.label}
                className={cn("relative border-l border-line", tintToday && c.isToday && "bg-brand-50/70")}
                style={{ height }}
                onClick={(e) => {
                  if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.slot) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  const min = gridStart + Math.floor(((y / ROW) * 60) / 15) * 15;
                  onCreateAt(c.date, `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`, c.staffId);
                }}
              >
                {/* Fuera del horario de atención: fondo hundido (se puede agendar igual, como sobreturno). */}
                {!c.open ? (
                  <div data-slot="closed" aria-hidden className="absolute inset-0 bg-sunken/55" />
                ) : (
                  <>
                    {c.open.open > gridStart && <div data-slot="before" aria-hidden className="absolute inset-x-0 top-0 bg-sunken/55" style={{ height: top(c.open.open) }} />}
                    {c.open.close < gridEnd && <div data-slot="after" aria-hidden className="absolute inset-x-0 bottom-0 bg-sunken/55" style={{ height: top(gridEnd) - top(c.open.close) }} />}
                  </>
                )}
                {hours.map((h, i) => (
                  <div key={h} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-line/70" style={{ top: i * ROW }} />
                ))}
                {hours.map((h, i) => (
                  <div key={`h${h}`} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line/50" style={{ top: i * ROW + ROW / 2 }} />
                ))}

                {c.isToday && nowMin >= gridStart && nowMin <= gridEnd && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: top(nowMin) }}>
                    <span className="-ml-1 size-2 rounded-full bg-danger" />
                    <span className="h-px flex-1 bg-danger" />
                  </div>
                )}

                {c.items.map((a) => {
                  const pos = lanes.get(a.id) ?? { lane: 0, lanes: 1 };
                  const t = top(a.startMin);
                  const h = Math.max((a.durationMin / 60) * ROW, 26);
                  const Icon = STATUS_ICON[a.status];
                  const widthPct = 100 / pos.lanes;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onOpen(a)}
                      aria-label={`Abrir turno de ${a.petName} a las ${a.time}. ${a.reason}. ${APPOINTMENT_STATUS_LABEL[a.status]}`}
                      className={cn(
                        "absolute z-10 overflow-hidden rounded-[10px] border py-[5px] pl-2.5 pr-1.5 text-left",
                        "transition-[background-color,box-shadow,transform,opacity] duration-150 ease-snap hover:z-30 active:scale-[0.985]",
                        BLOCK_STYLE[a.status],
                      )}
                      style={{ top: t + 1, height: h - 2, left: `calc(${pos.lane * widthPct}% + 2px)`, width: `calc(${widthPct}% - 4px)` }}
                    >
                      {a.serviceColor && <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", serviceDot(a.serviceColor))} />}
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
                              {a.ticketStatus && <span className="rounded-full bg-night px-1.5 text-[10px] font-semibold text-night-fg">En sala</span>}
                              <Icon className="ml-auto size-3 shrink-0" aria-hidden />
                            </span>
                            <span className={cn("block truncate text-[13px] font-semibold leading-tight", a.status === "CANCELLED" && "line-through")}>{a.petName}</span>
                            {h >= 62 && <span className="mt-0.5 block truncate text-xs leading-tight opacity-85">{a.serviceName ?? a.reason}</span>}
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
    </div>
  );
}
