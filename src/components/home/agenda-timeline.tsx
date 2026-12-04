import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { STATUS_ICON } from "@/components/agenda/status";
import { APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { APPT_TONE } from "@/lib/appointments";
import { cn } from "@/lib/format";

export interface TimelineAppt {
  id: string;
  time: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  reason: string;
  status: AppointmentStatus;
  /** "past" ya pasó o está cerrado; "next" es el siguiente; "later" viene después. */
  phase: "past" | "next" | "later";
}

/** Línea de tiempo del día: hora, riel con punto por turno y contenido. `nowLabel` inserta el marcador "Ahora". */
export function AgendaTimeline({ items, href, nowIndex, nowLabel }: { items: TimelineAppt[]; href: string; nowIndex: number | null; nowLabel: string }) {
  const marker = (
    <li key="now" aria-label={nowLabel} className="relative flex items-center gap-2 py-1 pl-[3.35rem]">
      <span className="relative z-10 rounded-full bg-apricot px-2.5 py-0.5 text-[11px] font-semibold text-night tnum">{nowLabel}</span>
      <span className="h-px flex-1 bg-apricot" aria-hidden />
    </li>
  );
  const out: React.ReactNode[] = [];
  items.forEach((a, i) => {
    if (nowIndex === i) out.push(marker);
    const Icon = STATUS_ICON[a.status];
    const past = a.phase === "past";
    out.push(
      <li key={a.id} className="relative">
        <Link
          href={href}
          className={cn(
            "group flex items-center gap-3 rounded-control py-2.5 pr-2 transition-colors duration-150 [@media(hover:hover)]:hover:bg-sunken/60",
            past && "opacity-60",
          )}
        >
          <span className={cn("tnum w-[2.9rem] shrink-0 text-[15px] font-semibold", a.status === "CANCELLED" && "line-through decoration-1")}>{a.time}</span>
          <span className="relative z-10 grid w-3 shrink-0 place-items-center" aria-hidden>
            {a.phase === "next" ? (
              <span className="size-3 rounded-full bg-apricot ring-4 ring-apricot-soft" />
            ) : past ? (
              <span className="size-2 rounded-full bg-ink-3" />
            ) : (
              <span className="size-2.5 rounded-full border-2 border-line-strong bg-surface" />
            )}
          </span>
          <PetPhoto species={a.species} photoUrl={a.photoUrl} name={a.petName} size="md" className="ml-1" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{a.petName}</span>
            <span className="block truncate text-[13px] text-ink-3">{a.reason}</span>
          </span>
          <Badge tone={APPT_TONE[a.status]} className="shrink-0 max-sm:px-1.5"><Icon className="size-3" aria-hidden /><span className="max-sm:sr-only">{APPOINTMENT_STATUS_LABEL[a.status]}</span></Badge>
        </Link>
      </li>,
    );
  });
  if (nowIndex !== null && nowIndex >= items.length) out.push(marker);
  return (
    <div className="relative">
      {/* Riel vertical: centrado en la columna de puntos (time 2.9rem + gap .75rem + medio punto). */}
      <span className="pointer-events-none absolute bottom-3 top-3 w-px bg-line-strong" style={{ left: "calc(2.9rem + 0.75rem + 0.375rem)" }} aria-hidden />
      <ol>{out}</ol>
    </div>
  );
}
