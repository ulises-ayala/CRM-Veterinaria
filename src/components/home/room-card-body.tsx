"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, DoorOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PetPhoto } from "@/components/ui/pet-photo";
import { TICKET_ICON, TICKET_TONE, WAIT_STYLE } from "@/components/sala/status";
import { useAutoRefresh, useNow } from "@/components/sala/use-auto-refresh";
import { ILLUSTRATIONS } from "@/lib/assets";
import { SERVICE_AREA_LABEL, TICKET_STATUS_LABEL, type ServiceArea, type TicketPriority, type TicketStatus } from "@/lib/constants";
import { cn } from "@/lib/format";
import { waitLabel, waitMinutes, waitTone } from "@/lib/waiting";

export interface RoomItem {
  id: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  area: string;
  serviceName: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  arrivedAt: string;
}

/** Cuerpo de la card "En sala" del inicio: los que están esperando o en atención, con su espera corriendo. */
export function RoomCardBody({ items, serverNow }: { items: RoomItem[]; serverNow: number }) {
  useAutoRefresh(15_000);
  const now = useNow(serverNow);
  if (items.length === 0) {
    return (
      <EmptyState
        illustration={ILLUSTRATIONS.emptyAgenda}
        title="No hay nadie en la sala"
        description="Cuando llegue un paciente, dale ingreso desde la agenda o la sala."
        action={<Link href="/panel/sala" className={buttonClass("secondary", "sm")}><DoorOpen className="size-3.5" strokeWidth={1.75} aria-hidden /> Abrir la sala</Link>}
        className="px-0 py-4"
      />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((t) => {
        const Icon = TICKET_ICON[t.status];
        const min = waitMinutes(new Date(t.arrivedAt), now);
        const tone = t.status === "WAITING" ? waitTone(min, t.priority) : "ok";
        return (
          <li key={t.id}>
            <Link href={`/panel/sala?ticket=${t.id}`} className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 transition-colors duration-150 [@media(hover:hover)]:hover:bg-sunken">
              <PetPhoto species={t.species} photoUrl={t.photoUrl} name={t.petName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold leading-tight">
                  {t.petName}
                  {t.priority === "URGENT" && <span className="ml-2 rounded-full bg-danger px-2 py-0.5 align-middle text-[12px] font-semibold text-white">Urgente</span>}
                </p>
                <p className="truncate text-[13px] text-ink-3">{t.serviceName ?? SERVICE_AREA_LABEL[t.area as ServiceArea] ?? t.area}</p>
              </div>
              <Badge tone={TICKET_TONE[t.status]} className="max-sm:hidden"><Icon className="size-3" aria-hidden />{TICKET_STATUS_LABEL[t.status]}</Badge>
              {t.status === "WAITING" && (
                <span className={cn("tnum inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold", WAIT_STYLE[tone])}>
                  <Clock className="size-3" aria-hidden strokeWidth={1.75} /> {waitLabel(min)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
