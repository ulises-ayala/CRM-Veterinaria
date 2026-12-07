"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ClipboardPlus, DoorOpen, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PetPhoto } from "@/components/ui/pet-photo";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { APPOINTMENT_STATUSES, APPOINTMENT_STATUS_LABEL } from "@/lib/constants";
import { APPT_TONE } from "@/lib/appointments";
import { cn } from "@/lib/format";
import { ILLUSTRATIONS } from "@/lib/assets";
import { changeStatus, WhatsAppNotice } from "./appointment-sheet";
import { DOT_STYLE, STATUS_ICON } from "./status";
import { NoticeBadges } from "./notice-badges";
import { serviceDot } from "./service-colors";
import type { ApptData } from "./types";

/** Lista de turnos de un día (vista Día y vista Semana en mobile). */
export function DayList({
  appointments,
  isToday,
  nowMin,
  onOpen,
  onRegister,
  onCheckIn,
  onCreate,
  emptyText,
  compactEmpty,
}: {
  appointments: ApptData[];
  isToday: boolean;
  nowMin: number;
  onOpen: (a: ApptData) => void;
  onRegister: (a: ApptData) => void;
  onCheckIn?: (a: ApptData) => void;
  onCreate?: () => void;
  emptyText?: string;
  compactEmpty?: boolean;
}) {
  const router = useRouter();
  if (appointments.length === 0) {
    if (compactEmpty) return <p className="px-5 py-4 text-sm text-ink-3">{emptyText ?? "Sin turnos."}</p>;
    return (
      <EmptyState
        illustration={ILLUSTRATIONS.emptyAgenda}
        title={emptyText ?? "No hay turnos para este día"}
        description="Buen momento para un mate. Cuando agendes uno, aparece acá."
        action={onCreate && <Button onClick={onCreate}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo turno</Button>}
      />
    );
  }

  // Marca "ahora" antes del primer turno que todavía no empezó.
  const nextIdx = isToday ? appointments.findIndex((a) => a.startMin + a.durationMin > nowMin) : -1;

  return (
    <ul className="divide-y divide-line border-t border-line">
      {appointments.map((a, i) => {
        const Icon = STATUS_ICON[a.status];
        const closed = a.status === "CANCELLED" || a.status === "NO_SHOW";
        return (
          <React.Fragment key={a.id}>
            {isToday && i === nextIdx && (
              <li aria-hidden className="flex items-center gap-3 px-2 py-1.5 sm:px-4">
                <span className="flex w-14 justify-end"><span className="rounded-full bg-night px-2 py-0.5 text-[11px] font-semibold text-night-fg">Ahora</span></span>
                <span className="h-px flex-1 bg-ink/25" />
              </li>
            )}
            <li
              className={cn(
                "group flex flex-wrap items-center gap-x-4 gap-y-3 px-2 py-3.5 transition-colors duration-150 sm:px-4",
                "[@media(hover:hover)]:hover:bg-white/60",
                closed && "bg-sunken/40",
                isToday && i === nextIdx && !closed && "bg-brand-50 [@media(hover:hover)]:hover:bg-brand-100",
              )}
            >
              <button
                type="button"
                onClick={() => onOpen(a)}
                className="flex min-w-0 flex-1 basis-60 items-center gap-4 rounded-lg text-left"
                aria-label={`Abrir turno de ${a.petName} a las ${a.time}`}
              >
                <div className="w-14 shrink-0 text-right">
                  <p className={cn("display-num text-[26px]", closed && "text-ink-3 line-through decoration-1")}>{a.time}</p>
                  <p className="tnum mt-1 text-[11px] text-ink-3">{a.durationMin} min</p>
                </div>
                <PetPhoto species={a.species} photoUrl={a.photoUrl} name={a.petName} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-[18px] font-semibold leading-tight", closed && "text-ink-3")}>{a.petName}{a.ownerName && <span className="font-sans text-sm font-normal text-ink-3"> · {a.ownerName}</span>}</p>
                  <p className={cn("mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-ink-2", closed && "text-ink-3")}>
                    {a.serviceColor && <span className={cn("size-2 shrink-0 rounded-full", serviceDot(a.serviceColor))} aria-hidden />}
                    <span className="truncate">
                      {a.serviceName && a.serviceName !== a.reason ? `${a.serviceName} · ${a.reason}` : a.reason}
                      {a.staffName && <span className="hidden text-ink-3 sm:inline"> · {a.staffName.replace(/^Dra?\.\s*/, "")}</span>}
                    </span>
                  </p>
                  {!closed && <NoticeBadges appt={a} className="mt-1.5" />}
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-1.5">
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
                        <ChevronDown className="size-3 opacity-60" aria-hidden strokeWidth={1.75} />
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
                {a.ticketStatus ? (
                  <Link href="/panel/sala" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-night px-3 text-[12px] font-semibold text-night-fg transition-transform duration-150 active:scale-[0.97]" aria-label={`${a.petName} está en la sala de espera`}>
                    <DoorOpen className="size-3.5" aria-hidden strokeWidth={1.75} /> En sala
                  </Link>
                ) : (
                  !closed && a.isToday && a.status !== "DONE" && onCheckIn && (
                    <Button size="sm" variant="soft" onClick={() => onCheckIn(a)} aria-label={`Dar ingreso a ${a.petName}`}>
                      <DoorOpen className="size-3.5" aria-hidden strokeWidth={1.75} /> Dar ingreso
                    </Button>
                  )
                )}
                {!closed && <WhatsAppNotice appt={a} />}
                {!closed && (
                  <Button size="icon" variant="ghost" className="!size-10 sm:!size-8" aria-label={`Registrar evento de ${a.petName}`} title="Registrar evento" onClick={() => onRegister(a)}>
                    <ClipboardPlus className="size-[18px]" strokeWidth={1.75} />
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
