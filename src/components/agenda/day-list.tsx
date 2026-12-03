"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarHeart, ChevronDown, ClipboardPlus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { APPOINTMENT_STATUSES, APPOINTMENT_STATUS_LABEL } from "@/lib/constants";
import { APPT_TONE } from "@/lib/appointments";
import { cn } from "@/lib/format";
import { changeStatus, WhatsAppNotice } from "./appointment-sheet";
import { DOT_STYLE, STATUS_ICON } from "./status";
import type { ApptData } from "./types";

/** Lista de turnos de un día (vista Día y vista Semana en mobile). */
export function DayList({
  appointments,
  isToday,
  nowMin,
  onOpen,
  onRegister,
  onCreate,
  emptyText,
  compactEmpty,
}: {
  appointments: ApptData[];
  isToday: boolean;
  nowMin: number;
  onOpen: (a: ApptData) => void;
  onRegister: (a: ApptData) => void;
  onCreate?: () => void;
  emptyText?: string;
  compactEmpty?: boolean;
}) {
  const router = useRouter();
  if (appointments.length === 0) {
    if (compactEmpty) return <p className="px-5 py-4 text-sm text-ink-3">{emptyText ?? "Sin turnos."}</p>;
    return (
      <EmptyState
        icon={<CalendarHeart />}
        title={emptyText ?? "No hay turnos para este día"}
        description="Buen momento para un mate. Cuando agendes uno, aparece acá."
        action={onCreate && <Button onClick={onCreate}><Plus className="size-4" aria-hidden /> Nuevo turno</Button>}
      />
    );
  }

  // Marca "ahora" antes del primer turno que todavía no empezó.
  const nextIdx = isToday ? appointments.findIndex((a) => a.startMin + a.durationMin > nowMin) : -1;

  return (
    <ul className="divide-y divide-line">
      {appointments.map((a, i) => {
        const Icon = STATUS_ICON[a.status];
        const closed = a.status === "CANCELLED" || a.status === "NO_SHOW";
        return (
          <React.Fragment key={a.id}>
            {isToday && i === nextIdx && (
              <li aria-hidden className="flex items-center gap-3 px-5 py-1.5 text-[11px] font-semibold text-brand-700">
                <span className="w-12 text-right">Ahora</span>
                <span className="h-px flex-1 bg-brand" />
              </li>
            )}
            <li className={cn("group flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5 transition-colors duration-150 hover:bg-sunken/50", closed && "bg-sunken/30")}>
              <button
                type="button"
                onClick={() => onOpen(a)}
                className="flex min-w-0 flex-1 basis-60 items-center gap-4 rounded-lg text-left"
                aria-label={`Abrir turno de ${a.petName} a las ${a.time}`}
              >
                <div className="tnum w-12 shrink-0 text-right">
                  <p className={cn("text-[17px] font-semibold leading-none", closed && "text-ink-3 line-through decoration-1")}>{a.time}</p>
                  <p className="mt-1 text-[11px] text-ink-3">{a.durationMin} min</p>
                </div>
                <SpeciesAvatar species={a.species} size="md" />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate font-semibold", closed && "text-ink-3")}>{a.petName}{a.ownerName && <span className="font-normal text-ink-3"> · {a.ownerName}</span>}</p>
                  <p className={cn("truncate text-[13px] text-ink-2", closed && "text-ink-3")}>
                    {a.reason}
                    {a.staffName && <span className="hidden text-ink-3 sm:inline"> · {a.staffName.replace(/^Dra?\.\s*/, "")}</span>}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                <DropdownMenu modal={false}>
                  <DropdownTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Cambiar estado de ${a.petName}: ${APPOINTMENT_STATUS_LABEL[a.status]}`}
                      className="group/s inline-flex items-center rounded-full outline-offset-2 transition-transform duration-150 active:scale-[0.96]"
                    >
                      <Badge tone={APPT_TONE[a.status]} className="cursor-pointer gap-1 pr-1.5">
                        <Icon className="size-3" aria-hidden />
                        {APPOINTMENT_STATUS_LABEL[a.status]}
                        <ChevronDown className="size-3 opacity-60" aria-hidden />
                      </Badge>
                    </button>
                  </DropdownTrigger>
                  <DropdownContent align="end">
                    {APPOINTMENT_STATUSES.map((s) => (
                      <DropdownItem key={s} onSelect={() => void changeStatus(a, s, () => router.refresh())}>
                        <span className={cn("!size-2 shrink-0 rounded-full", DOT_STYLE[s])} aria-hidden />
                        <span className="flex-1">{APPOINTMENT_STATUS_LABEL[s]}</span>
                        {a.status === s && <span className="text-xs text-ink-3">Actual</span>}
                      </DropdownItem>
                    ))}
                  </DropdownContent>
                </DropdownMenu>
                {!closed && <WhatsAppNotice appt={a} />}
                {!closed && (
                  <Button size="icon" variant="ghost" className="!size-8" aria-label={`Registrar evento de ${a.petName}`} title="Registrar evento" onClick={() => onRegister(a)}>
                    <ClipboardPlus className="size-[18px]" />
                  </Button>
                )}
              </div>
            </li>
          </React.Fragment>
        );
      })}
    </ul>
  );
}
