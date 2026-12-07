"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, ClipboardPlus, Clock, DoorOpen, MessageCircle, Pencil, Tag, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { deleteAppointmentAction, noticeAppointmentAction, setAppointmentStatusAction } from "@/server/actions/appointments";
import { checkInAction } from "@/server/actions/waiting";
import { NoticeBadges } from "./notice-badges";
import { serviceDot } from "./service-colors";
import { APPOINTMENT_STATUSES, APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { APPT_TONE } from "@/lib/appointments";
import { cn, plural } from "@/lib/format";
import { DOT_STYLE, STATUS_ICON } from "./status";
import type { ApptData } from "./types";

/** Cambia el estado con toast; devuelve true si salió bien. Reutilizable desde filas y diálogo. */
export async function changeStatus(appt: ApptData, status: AppointmentStatus, refresh: () => void) {
  if (status === appt.status) return true;
  const res = await setAppointmentStatusAction(appt.id, status);
  if (!res.ok) {
    toast.error(res.error, res.code === "CONFLICT" ? { description: "Cambiá primero el horario del otro turno." } : undefined);
    return false;
  }
  toast.success(`${appt.petName}: ${APPOINTMENT_STATUS_LABEL[status].toLowerCase()}`, { description: `Turno de las ${appt.time} hs` });
  refresh();
  return true;
}

/** Da ingreso a la sala desde un turno. No toca el turno: solo al terminar la atención pasa a "Atendido". */
export async function checkInAppointment(appt: ApptData, refresh: () => void) {
  const res = await checkInAction({ appointmentId: appt.id });
  if (!res.ok) {
    toast.error(res.error);
    return false;
  }
  toast.success(`${appt.petName} está en la sala de espera`, { description: "Ya figura en la cola. Podés verla en Sala de espera." });
  refresh();
  return true;
}

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const Icon = STATUS_ICON[status];
  return (
    <Badge tone={APPT_TONE[status]}>
      <Icon className="size-3" aria-hidden />
      {APPOINTMENT_STATUS_LABEL[status]}
    </Badge>
  );
}

export function WhatsAppNotice({ appt, size = "sm", className }: { appt: ApptData; size?: "sm" | "md"; className?: string }) {
  const router = useRouter();
  if (!appt.waHref || !appt.ownerId) {
    return (
      <Button size={size} variant="secondary" disabled title={appt.ownerId ? "El dueño no tiene teléfono cargado" : "Sin dueño"} className={className}>
        <MessageCircle className="size-3.5" aria-hidden strokeWidth={1.75} /> Avisar
      </Button>
    );
  }
  return (
    <a
      href={appt.waHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={async () => {
        const res = await noticeAppointmentAction(appt.id, appt.ownerId!, appt.waMessage);
        if (res.ok) {
          toast.success(`Aviso registrado a ${appt.ownerName ?? "el dueño"}`, { description: `Turno de ${appt.petName} a las ${appt.time} hs` });
          router.refresh();
        }
      }}
      className={buttonClass("secondary", size, className)}
    >
      <MessageCircle className="size-3.5 text-[oklch(0.5_0.14_150)]" aria-hidden strokeWidth={1.75} /> Avisar
    </a>
  );
}

export function AppointmentSheet({
  appt,
  dayLabel,
  onClose,
  onEdit,
  onRegister,
  canDelete,
}: {
  appt: ApptData | null;
  dayLabel: string;
  onClose: () => void;
  onEdit: (a: ApptData) => void;
  onRegister: (a: ApptData) => void;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  // Mantiene el contenido mientras el diálogo anima su salida.
  const last = React.useRef<ApptData | null>(null);
  if (appt) last.current = appt;
  const a = appt ?? last.current;

  return (
    <>
      <Dialog open={!!appt} onOpenChange={(o) => !o && onClose()}>
        {a && (
          <DialogContent title={a.petName} description={`${dayLabel} · ${a.time} a ${a.endTime} hs`} hideTitle className="max-w-[520px]">
            <div className="flex items-center gap-4 border-b border-line bg-sunken/50 px-6 pb-5 pt-6 pr-14">
              <PetPhoto species={a.species} photoUrl={a.photoUrl} name={a.petName} size="xl" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3 first-letter:uppercase">{dayLabel}</p>
                <p className="display-num mt-1 text-[34px]">{a.time}<span className="ml-1.5 text-lg font-semibold text-ink-3">a {a.endTime}</span></p>
                <h2 className="mt-1.5 truncate text-[22px] leading-tight">{a.petName}</h2>
                <div className="mt-2">
                  <StatusBadge status={a.status} />
                </div>
              </div>
            </div>
            <DialogBody className="space-y-5 pt-5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
                <Link href={`/panel/mascotas/${a.petId}`} className="font-medium text-brand-700 underline-offset-4 hover:underline">
                  Ver ficha de {a.petName}
                </Link>
                {a.ownerName && a.ownerId && (
                  <p className="flex items-center gap-1.5 text-ink-2">
                    <User className="size-3.5 text-ink-3" aria-hidden strokeWidth={1.75} />
                    <Link href={`/panel/duenos/${a.ownerId}`} className="underline-offset-4 hover:underline">{a.ownerName}</Link>
                  </p>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 border-y border-line py-4 text-sm">
                <div className="col-span-2">
                  <dt className="text-xs text-ink-3">Motivo</dt>
                  <dd className="mt-0.5 font-medium">{a.reason}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-ink-3"><Clock className="size-3" aria-hidden strokeWidth={1.75} /> Duración</dt>
                  <dd className="tnum mt-0.5 font-medium">{a.durationMin} min</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-ink-3"><CalendarClock className="size-3" aria-hidden strokeWidth={1.75} /> Profesional</dt>
                  <dd className="mt-0.5 font-medium">{a.staffName ?? <span className="font-normal text-ink-3">Sin asignar</span>}</dd>
                </div>
                {a.serviceName && (
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs text-ink-3"><Tag className="size-3" aria-hidden strokeWidth={1.75} /> Servicio</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                      <span className={cn("size-2 rounded-full", serviceDot(a.serviceColor))} aria-hidden />{a.serviceName}
                    </dd>
                  </div>
                )}
                <div className="col-span-2">
                  <dt className="text-xs text-ink-3">Aviso al dueño</dt>
                  <dd className="mt-1 text-[13px]">
                    {a.notices > 0 || a.ownerResponse ? (
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <NoticeBadges appt={a} />
                        {a.notices > 0 && <span className="text-ink-3">{plural(a.notices, "aviso enviado", "avisos enviados")}</span>}
                      </span>
                    ) : (
                      <span className="text-ink-3">Todavía no se avisó.</span>
                    )}
                  </dd>
                </div>
              </dl>

              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-ink-2">Estado del turno</legend>
                <div className="flex flex-wrap gap-2">
                  {APPOINTMENT_STATUSES.map((s) => {
                    const Icon = STATUS_ICON[s];
                    const on = a.status === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        disabled={pending}
                        onClick={() => startTransition(async () => void (await changeStatus(a, s, () => router.refresh())))}
                        className={cn(
                          "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] disabled:opacity-60",
                          on ? "border-night bg-night text-night-fg" : "border-line-strong bg-surface text-ink-2 hover:bg-sunken",
                        )}
                      >
                        <span className={cn("size-2 rounded-full", DOT_STYLE[s])} aria-hidden />
                        <Icon className="size-3.5" aria-hidden />
                        {APPOINTMENT_STATUS_LABEL[s]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </DialogBody>
            <DialogFooter className="flex-wrap justify-between">
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => onEdit(a)}><Pencil className="size-3.5" aria-hidden strokeWidth={1.75} /> Editar</Button>
                {canDelete && (
                  <Button variant="ghost" size="sm" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="size-3.5" aria-hidden strokeWidth={1.75} /> Eliminar
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {a.ticketStatus ? (
                  <Link href="/panel/sala" className={buttonClass("secondary", "md")}><DoorOpen className="size-4" aria-hidden strokeWidth={1.75} /> En sala</Link>
                ) : (
                  a.isToday && (a.status === "SCHEDULED" || a.status === "CONFIRMED") && (
                    <Button variant="secondary" loading={pending} onClick={() => startTransition(async () => void (await checkInAppointment(a, () => router.refresh())))}>
                      <DoorOpen className="size-4" aria-hidden strokeWidth={1.75} /> Dar ingreso
                    </Button>
                  )
                )}
                <WhatsAppNotice appt={a} size="md" />
                <Button onClick={() => onRegister(a)}><ClipboardPlus className="size-4" aria-hidden strokeWidth={1.75} /> Registrar evento</Button>
              </div>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="¿Eliminar este turno?"
        description={a ? `Se borra el turno de ${a.petName} de las ${a.time} hs. Si solo no va a venir, mejor marcalo como cancelado.` : ""}
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          a &&
          startTransition(async () => {
            const res = await deleteAppointmentAction(a.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Turno eliminado");
            setConfirmDelete(false);
            onClose();
            router.refresh();
          })
        }
      />
    </>
  );
}
