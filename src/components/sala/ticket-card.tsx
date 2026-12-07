"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Clock, MessageSquare, MoreHorizontal, Play, Megaphone, Receipt, Undo2, LogOut, CheckCheck, UserRound, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { PetPhoto } from "@/components/ui/pet-photo";
import { serviceDot } from "@/components/agenda/service-colors";
import { SERVICE_AREA_LABEL, TICKET_STATUS_LABEL, type ServiceArea } from "@/lib/constants";
import { cn, plural } from "@/lib/format";
import { waitLabel, waitMinutes, waitTone, type TicketView } from "@/lib/waiting";
import { TICKET_ICON, TICKET_TONE, WAIT_STYLE } from "./status";

export type TicketAction = "CALLED" | "WAITING" | "IN_PROGRESS" | "DONE" | "READY_TO_PAY" | "LEFT";

/** Tarjeta de un paciente en la sala: quién es, cuánto espera, en qué estado está y qué sigue. */
export function TicketCard({
  t,
  now,
  meId,
  busy,
  onAction,
  onOpen,
}: {
  t: TicketView;
  now: number;
  meId: string;
  busy: boolean;
  onAction: (t: TicketView, to: TicketAction) => void;
  onOpen: (t: TicketView) => void;
}) {
  const Icon = TICKET_ICON[t.status];
  const active = t.status !== "DONE" && t.status !== "LEFT";
  // La espera cuenta hasta que lo llaman; después es "tiempo en sala".
  const minutes = waitMinutes(new Date(t.arrivedAt), t.status === "WAITING" ? now : t.calledAt ? new Date(t.calledAt) : now);
  const tone = t.status === "WAITING" ? waitTone(minutes, t.priority) : "ok";
  const mine = t.staffId === meId || t.apptStaffId === meId;
  const urgent = t.priority === "URGENT";

  return (
    <article
      aria-label={`${t.petName}: ${TICKET_STATUS_LABEL[t.status]}`}
      className={cn(
        "rounded-[18px] border p-3.5 transition-[border-color,background-color] duration-150",
        urgent && active ? "border-danger/40 bg-danger-soft/60" : "border-edge bg-white/70 [@media(hover:hover)]:hover:bg-white",
      )}
    >
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => onOpen(t)} aria-label={`Abrir detalle de ${t.petName}`} className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left active:scale-[0.99]">
          <PetPhoto species={t.species} photoUrl={t.photoUrl} name={t.petName} size="md" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="max-w-full truncate text-[17px] font-semibold leading-tight tracking-[-0.01em]">{t.petName}</span>
              {urgent && active && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger px-2 py-0.5 text-[11px] font-semibold text-white">
                  <AlertTriangle className="size-3" strokeWidth={1.75} aria-hidden /> Urgente
                </span>
              )}
            </span>
            {t.ownerName && <span className="mt-0.5 block truncate text-[13px] text-ink-3">{t.ownerName}</span>}
          </span>
        </button>
        {active && (
          <span
            className={cn("tnum inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold", WAIT_STYLE[tone])}
            title={t.status === "WAITING" ? "Tiempo de espera" : "Tiempo desde que llegó hasta que lo llamaron"}
          >
            <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
            <span className={t.status === "WAITING" ? "sr-only" : undefined}>{t.status === "WAITING" ? "Espera: " : "Esperó "}</span>
            {waitLabel(minutes)}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <Badge tone={TICKET_TONE[t.status]}>
          <Icon className="size-3" strokeWidth={1.75} aria-hidden />
          {TICKET_STATUS_LABEL[t.status]}
        </Badge>
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2">
          {t.serviceColor && <span className={cn("size-2 rounded-full", serviceDot(t.serviceColor))} aria-hidden />}
          {t.serviceName ?? SERVICE_AREA_LABEL[t.area as ServiceArea] ?? t.area}
        </span>
        {t.apptTime && <span className="tnum text-[12.5px] text-ink-3">Turno {t.apptTime}</span>}
        {t.staffName && (
          <span className={cn("inline-flex items-center gap-1 text-[12.5px]", mine ? "font-medium text-brand-800" : "text-ink-3")}>
            <UserRound className="size-3" aria-hidden strokeWidth={1.75} />
            {mine ? "Vos" : t.staffName.replace(/^Dra?\.\s*/, "")}
          </span>
        )}
        {t.unread > 0 && (
          <button
            type="button"
            onClick={() => onOpen(t)}
            className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-fg active:scale-[0.96]"
            aria-label={`${plural(t.unread, "mensaje sin leer", "mensajes sin leer")} de ${t.petName}`}
          >
            <MessageSquare className="size-3" aria-hidden strokeWidth={1.75} /> {t.unread}
          </button>
        )}
      </div>
      {t.note && <p className="mt-2 line-clamp-2 text-[13px] text-ink-2">{t.note}</p>}
      {t.unread > 0 && t.lastMessage && (
        <p className="mt-2 truncate rounded-control bg-sunken px-2.5 py-1.5 text-[12.5px] text-ink-2">
          <span className="font-semibold">{t.lastMessage.author.replace(/^Dra?\.\s*/, "")}:</span> {t.lastMessage.body}
        </p>
      )}

      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {t.status === "WAITING" && (
            <Button size="sm" className="max-sm:h-10 max-sm:px-4" loading={busy} onClick={() => onAction(t, "CALLED")}>
              <Megaphone className="size-3.5" aria-hidden strokeWidth={1.75} /> Llamar
            </Button>
          )}
          {t.status === "CALLED" && (
            <>
              <Button size="sm" className="max-sm:h-10 max-sm:px-4" loading={busy} onClick={() => onAction(t, "IN_PROGRESS")}>
                <Play className="size-3.5" aria-hidden strokeWidth={1.75} /> Empezar
              </Button>
              <Button size="sm" className="max-sm:h-10 max-sm:px-4" variant="ghost" disabled={busy} onClick={() => onAction(t, "WAITING")}>
                <Undo2 className="size-3.5" aria-hidden strokeWidth={1.75} /> Volver a la cola
              </Button>
            </>
          )}
          {t.status === "IN_PROGRESS" && (
            <>
              <Button size="sm" className="max-sm:h-10 max-sm:px-4" loading={busy} onClick={() => onAction(t, "DONE")}>
                <CheckCheck className="size-3.5" aria-hidden strokeWidth={1.75} /> Terminar
              </Button>
              <Button size="sm" className="max-sm:h-10 max-sm:px-4" variant="secondary" disabled={busy} onClick={() => onAction(t, "READY_TO_PAY")}>
                <Receipt className="size-3.5" aria-hidden strokeWidth={1.75} /> Para cobrar
              </Button>
            </>
          )}
          {t.status === "READY_TO_PAY" && (
            <>
              <Link
                href={t.pendingSaleId ? `/panel/ventas/nueva?cobrar=${t.pendingSaleId}` : "/panel/ventas?vista=pendientes"}
                className={buttonClass("primary", "sm", "max-sm:h-10 max-sm:px-4")}
              >
                <Receipt className="size-3.5" aria-hidden strokeWidth={1.75} /> {t.pendingSaleId ? "Cobrar" : "Ver pendientes"}
              </Link>
              <Button size="sm" className="max-sm:h-10 max-sm:px-4" variant="secondary" loading={busy} onClick={() => onAction(t, "DONE")}>
                <CheckCheck className="size-3.5" aria-hidden strokeWidth={1.75} /> Listo
              </Button>
            </>
          )}
          <div className="ml-auto">
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="ghost" size="icon" className="!size-10 sm:!size-8" aria-label={`Más acciones para ${t.petName}`}>
                  <MoreHorizontal className="size-[18px]" strokeWidth={1.75} />
                </Button>
              </DropdownTrigger>
              <DropdownContent align="end">
                <DropdownItem onSelect={() => onOpen(t)}><MessageSquare  strokeWidth={1.75} /> Mensajes y detalle</DropdownItem>
                <DropdownItem asChild>
                  <Link href={`/panel/mascotas/${t.petId}`}><ExternalLink  strokeWidth={1.75} /> Ver ficha</Link>
                </DropdownItem>
                <DropdownItem danger onSelect={() => onAction(t, "LEFT")}><LogOut  strokeWidth={1.75} /> Se fue</DropdownItem>
              </DropdownContent>
            </DropdownMenu>
          </div>
        </div>
      )}
    </article>
  );
}

