"use client";

import * as React from "react";
import Link from "next/link";
import { BellRing, CalendarClock, Check, MessageCircle, MoreHorizontal, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { Field, Input } from "@/components/ui/field";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cancelReminderAction, notifyReminderAction, postponeReminderAction } from "@/server/actions/reminders";
import { type Urgency } from "@/lib/reminders";
import { cn } from "@/lib/format";

export interface ReminderRowData {
  id: string;
  petId: string;
  petName: string;
  /** Opcionales: solo hacen falta cuando se muestra la foto de la mascota (`showPet`). */
  species?: string;
  photoUrl?: string | null;
  title: string;
  dueInput: string; // yyyy-MM-dd
  dueLabel: string; // dd/MM/yyyy
  relative: string;
  urgency: Urgency;
  status: "PENDING" | "NOTIFIED";
  notes: string | null;
  ownerId: string | null;
  ownerName: string | null;
  waHref: string | null;
  message: string;
}

const TONE = { OVERDUE: "danger", SOON: "warn", FUTURE: "neutral" } as const;
const POSTPONE = [7, 15, 30] as const;

function addDaysInput(base: string, n: number) {
  const d = new Date(`${base}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const shortDate = (input: string) => `${input.slice(8, 10)}/${input.slice(5, 7)}`;

/**
 * Fila de recordatorio: foto de la mascota, qué hay que avisar, urgencia y acciones rápidas
 * (WhatsApp, marcar avisado, posponer +7/+15/+30, cancelar). `compact` para el inicio.
 */
export function ReminderRow({
  r,
  today,
  showPet = true,
  compact,
  selected,
  onSelectedChange,
}: {
  r: ReminderRowData;
  today: string;
  showPet?: boolean;
  compact?: boolean;
  /** Con `onSelectedChange` aparece el tilde de selección múltiple (solo para pendientes de avisar). */
  selected?: boolean;
  onSelectedChange?: (checked: boolean) => void;
}) {
  const [pending, startTransition] = React.useTransition();
  const [postponeOpen, setPostponeOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  // Posponer cuenta desde hoy si ya venció; si no, desde su fecha.
  const base = r.dueInput < today ? today : r.dueInput;
  const [date, setDate] = React.useState(() => addDaysInput(base, 7));

  function markNotified(channel: "WHATSAPP" | null) {
    startTransition(async () => {
      const res = await notifyReminderAction(r.id, channel, r.ownerId, r.message);
      if (!res.ok) return void toast.error(res.error);
      toast.success(channel ? `Aviso registrado a ${r.ownerName ?? "el dueño"}` : "Marcado como avisado", {
        description: `${r.title} de ${r.petName}`,
      });
    });
  }

  function postponeTo(input: string, after?: () => void) {
    const fd = new FormData();
    fd.set("dueDate", input);
    startTransition(async () => {
      const res = await postponeReminderAction(r.id, fd);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Pospuesto al ${res.dueDate}`, { description: `${r.title} de ${r.petName}` });
      after?.();
    });
  }

  const selectable = !!onSelectedChange && r.status === "PENDING";

  const urgencyBadge = (
    <Badge tone={TONE[r.urgency]} dot className="tnum">
      {r.urgency === "OVERDUE" ? `Vencido ${r.relative}` : r.relative.charAt(0).toUpperCase() + r.relative.slice(1)}
    </Badge>
  );

  return (
    <li
      className={cn(
        "flex items-center gap-x-4 gap-y-3 rounded-control px-2 transition-[opacity,background-color] duration-200 sm:px-3",
        // En compacto (inicio) todo va en una línea: la urgencia baja debajo del texto
        // para que el botón de WhatsApp quede siempre en el mismo lugar.
        compact ? "flex-nowrap" : "flex-wrap",
        compact ? "py-3" : "py-3.5",
        selected && "bg-brand-50",
        pending && "opacity-60",
      )}
    >
      {onSelectedChange && (
        <input
          type="checkbox"
          checked={!!selected}
          disabled={!selectable}
          onChange={(e) => onSelectedChange(e.target.checked)}
          aria-label={`Seleccionar ${r.title} de ${r.petName}`}
          className="size-[18px] shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-30"
        />
      )}
      {showPet && <PetPhoto species={r.species ?? "OTHER"} photoUrl={r.photoUrl} name={r.petName} size={compact ? "md" : "lg"} />}
      <div className={cn("min-w-0 flex-1", compact ? "basis-0" : "basis-52")}>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <p className="font-semibold leading-snug">{r.title}</p>
          {r.status === "NOTIFIED" && (
            <Badge tone="info"><BellRing className="size-3" aria-hidden strokeWidth={1.75} /> Avisado</Badge>
          )}
        </div>
        <p className="mt-0.5 text-[13px] text-ink-3">
          {showPet && (
            <>
              <Link href={`/panel/mascotas/${r.petId}`} className="font-medium text-ink-2 underline-offset-4 hover:text-brand-700 hover:underline">{r.petName}</Link>
              {r.ownerName && <> · {r.ownerName}</>}
              {" · "}
            </>
          )}
          <span className="tnum">{r.dueLabel}</span>
        </p>
        {r.notes && !compact && <p className="mt-1 text-[13px] text-ink-2">{r.notes}</p>}
        {compact && <div className="mt-1.5">{urgencyBadge}</div>}
      </div>

      {!compact && urgencyBadge}

      <div className="flex items-center gap-1.5">
        {r.waHref ? (
          <a
            href={r.waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => markNotified("WHATSAPP")}
            className={buttonClass("secondary", "sm", "max-sm:h-10 max-sm:px-4")}
          >
            <MessageCircle className="size-3.5 text-[oklch(0.5_0.14_150)]" strokeWidth={1.75} aria-hidden /> WhatsApp
          </a>
        ) : (
          <Button size="sm" variant="secondary" disabled title="El dueño no tiene teléfono cargado" className="max-sm:h-10 max-sm:px-4">
            <MessageCircle className="size-3.5" strokeWidth={1.75} aria-hidden /> WhatsApp
          </Button>
        )}
        {r.status === "PENDING" && !compact && (
          <Button size="icon" variant="ghost" className="!size-10 sm:!size-8" aria-label={`Marcar como avisado: ${r.title} de ${r.petName}`} title="Marcar como avisado" onClick={() => markNotified(null)}>
            <Check className="size-[18px]" strokeWidth={1.75} />
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownTrigger asChild>
            <Button size="icon" variant="ghost" aria-label={`Más acciones para ${r.title} de ${r.petName}`} className="!size-10 sm:!size-8">
              <MoreHorizontal className="size-[18px]" strokeWidth={1.75} />
            </Button>
          </DropdownTrigger>
          <DropdownContent>
            {r.status === "PENDING" && (
              <DropdownItem onSelect={() => markNotified(null)}><Check  strokeWidth={1.75} /> Marcar como avisado</DropdownItem>
            )}
            <DropdownSeparator />
            <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Posponer</p>
            {POSTPONE.map((n) => {
              const target = addDaysInput(base, n);
              return (
                <DropdownItem key={n} onSelect={() => postponeTo(target)}>
                  <CalendarClock  strokeWidth={1.75} /> <span className="flex-1">{n} días</span> <span className="tnum text-xs text-ink-3">{shortDate(target)}</span>
                </DropdownItem>
              );
            })}
            <DropdownItem onSelect={() => setPostponeOpen(true)}><CalendarClock  strokeWidth={1.75} /> Elegir otra fecha…</DropdownItem>
            <DropdownSeparator />
            <DropdownItem danger onSelect={() => setCancelOpen(true)}><XCircle  strokeWidth={1.75} /> Cancelar recordatorio</DropdownItem>
          </DropdownContent>
        </DropdownMenu>
      </div>

      <Dialog open={postponeOpen} onOpenChange={setPostponeOpen}>
        <DialogContent title="Posponer recordatorio" description={`${r.title} · ${r.petName}`} className="max-w-[440px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postponeTo(date, () => setPostponeOpen(false));
            }}
          >
            <DialogBody className="space-y-4">
              <Field label="Nueva fecha" htmlFor={`pp-${r.id}`}>
                <Input id={`pp-${r.id}`} type="date" name="dueDate" required value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
              <Button type="submit" loading={pending}>Posponer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="¿Cancelar este recordatorio?"
        description={`Dejás de avisar “${r.title}” de ${r.petName}. Si después se vacuna, el sistema genera uno nuevo solo.`}
        confirmLabel="Cancelar recordatorio"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await cancelReminderAction(r.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Recordatorio cancelado");
            setCancelOpen(false);
          })
        }
      />
    </li>
  );
}
