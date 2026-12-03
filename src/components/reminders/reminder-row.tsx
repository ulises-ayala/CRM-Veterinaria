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
import { cancelReminderAction, notifyReminderAction, postponeReminderAction } from "@/server/actions/reminders";
import { type Urgency } from "@/lib/reminders";
import { cn } from "@/lib/format";

export interface ReminderRowData {
  id: string;
  petId: string;
  petName: string;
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

function addDaysInput(base: string, n: number) {
  const d = new Date(`${base}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function ReminderRow({ r, today, showPet = true }: { r: ReminderRowData; today: string; showPet?: boolean }) {
  const [pending, startTransition] = React.useTransition();
  const [postponeOpen, setPostponeOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [date, setDate] = React.useState(() => addDaysInput(r.dueInput < today ? today : r.dueInput, 7));

  function markNotified(channel: "WHATSAPP" | null) {
    startTransition(async () => {
      const res = await notifyReminderAction(r.id, channel, r.ownerId, r.message);
      if (!res.ok) return void toast.error(res.error);
      toast.success(channel ? `Aviso registrado a ${r.ownerName ?? "el dueño"}` : "Marcado como avisado", {
        description: `${r.title} de ${r.petName}`,
      });
    });
  }

  function postpone(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await postponeReminderAction(r.id, fd);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Recordatorio pospuesto al ${res.dueDate}`, { description: `${r.title} de ${r.petName}` });
      setPostponeOpen(false);
    });
  }

  return (
    <li className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5 transition-opacity duration-200", pending && "opacity-60")}>
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <p className="font-semibold leading-snug">{r.title}</p>
          {r.status === "NOTIFIED" && (
            <Badge tone="info"><BellRing className="size-3" aria-hidden /> Avisado</Badge>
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
        {r.notes && <p className="mt-1 text-[13px] text-ink-2">{r.notes}</p>}
      </div>

      <Badge tone={TONE[r.urgency]} dot className="tnum">
        {r.urgency === "OVERDUE" ? `Vencido ${r.relative}` : r.relative.charAt(0).toUpperCase() + r.relative.slice(1)}
      </Badge>

      <div className="flex items-center gap-1.5">
        {r.waHref ? (
          <a
            href={r.waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => markNotified("WHATSAPP")}
            className={buttonClass("secondary", "sm")}
          >
            <MessageCircle className="size-3.5 text-[oklch(0.55_0.14_150)]" aria-hidden /> Avisar
          </a>
        ) : (
          <Button size="sm" variant="secondary" disabled title="El dueño no tiene teléfono cargado">
            <MessageCircle className="size-3.5" aria-hidden /> Avisar
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownTrigger asChild>
            <Button size="icon" variant="ghost" aria-label={`Más acciones para ${r.title}`} className="!size-8">
              <MoreHorizontal className="size-[18px]" />
            </Button>
          </DropdownTrigger>
          <DropdownContent>
            {r.status === "PENDING" && (
              <DropdownItem onSelect={() => markNotified(null)}><Check /> Marcar como avisado</DropdownItem>
            )}
            <DropdownItem onSelect={() => setPostponeOpen(true)}><CalendarClock /> Posponer…</DropdownItem>
            <DropdownSeparator />
            <DropdownItem danger onSelect={() => setCancelOpen(true)}><XCircle /> Cancelar recordatorio</DropdownItem>
          </DropdownContent>
        </DropdownMenu>
      </div>

      <Dialog open={postponeOpen} onOpenChange={setPostponeOpen}>
        <DialogContent title="Posponer recordatorio" description={`${r.title} · ${r.petName}`} className="max-w-[440px]">
          <form onSubmit={postpone}>
            <DialogBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  ["1 semana", 7],
                  ["15 días", 15],
                  ["1 mes", 30],
                  ["3 meses", 90],
                ].map(([label, n]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setDate(addDaysInput(today, n as number))}
                    className="h-8 rounded-full border border-line-strong bg-surface px-3.5 text-[13px] font-medium text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.96]"
                  >
                    {label}
                  </button>
                ))}
              </div>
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
