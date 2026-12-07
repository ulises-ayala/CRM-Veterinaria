"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { DictationTextarea } from "@/components/ui/dictation-textarea";
import { AttachmentDropzone } from "@/components/attachments/attachment-dropzone";
import { useAttachmentQueue } from "@/components/attachments/use-attachment-queue";
import { createEventAction } from "@/server/actions/pets";
import { saveEventOrderAction } from "@/server/actions/sales";
import { OrderPicker, orderError, orderPayload } from "@/components/sales/order-picker";
import type { CartLine } from "@/components/sales/cart";
import type { PosProduct } from "@/server/services/catalog";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABEL } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";

export interface EventTypeOption {
  id: string;
  name: string;
  category: string;
  repeatEveryDays: number | null;
}

function addDaysLabel(dateInput: string, days: number) {
  const d = new Date(`${dateInput}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + days);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

export function RegisterEventDialog({
  petId,
  petName,
  types,
  today,
  size = "lg",
  defaultTypeId,
  open: controlledOpen,
  onOpenChange,
  hideTrigger,
  onRegistered,
  defaultNotes,
  openFromQuery,
  catalog,
}: {
  petId: string;
  petName: string;
  types: EventTypeOption[];
  today: string;
  size?: "md" | "lg";
  defaultTypeId?: string;
  /** Modo controlado (ej: abrirlo desde un turno de la agenda). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  /** Se llama después de guardar el evento. */
  onRegistered?: () => void;
  defaultNotes?: string;
  /** Se abre solo si la URL trae ?evento=1 (menú "+ Nuevo" → Registrar evento) y limpia el parámetro al cerrar. */
  openFromQuery?: boolean;
  /** Catálogo para cargar productos y servicios aplicados (comanda). Sin catálogo, la sección no aparece. */
  catalog?: PosProduct[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fromQuery = !!openFromQuery && params.get("evento") === "1";
  const [innerOpen, setInnerOpen] = React.useState(fromQuery);
  React.useEffect(() => {
    if (fromQuery) setInnerOpen(true);
  }, [fromQuery]);
  const open = controlledOpen ?? innerOpen;
  const setOpen = (o: boolean) => {
    setInnerOpen(o);
    onOpenChange?.(o);
    if (!o && openFromQuery && params.get("evento")) {
      const next = new URLSearchParams(params.toString());
      next.delete("evento");
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    }
  };
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [typeId, setTypeId] = React.useState(defaultTypeId ?? types[0]?.id ?? "");
  const [date, setDate] = React.useState(today);
  const queue = useAttachmentQueue();
  const [orderLines, setOrderLines] = React.useState<CartLine[]>([]);
  const type = types.find((t) => t.id === typeId);
  const next = type?.repeatEveryDays ? addDaysLabel(date, type.repeatEveryDays) : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("petId", petId);
    const orderErr = orderError(orderLines);
    if (orderErr) return void toast.error(orderErr);
    startTransition(async () => {
      const res = await createEventAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      // Comanda: lo aplicado en la atención queda pendiente de cobro en Ventas.
      if (orderLines.length > 0) {
        const o = await saveEventOrderAction({ eventId: res.eventId, lines: orderPayload(orderLines) });
        if (o.ok) toast.success("Comanda enviada a cobrar", { description: "Está en Ventas → Pendientes de cobro." });
        else toast.error(`La atención quedó registrada, pero no se pudo guardar la comanda: ${o.error}`, { duration: 8000 });
      }
      // Adjuntos: la atención ya existe, así que se suben ahora (con progreso) y recién después se cierra.
      if (queue.items.length > 0) {
        const up = await queue.upload(res.eventId);
        if (up.failed) {
          toast.error(`${res.typeName} quedó registrada, pero ${up.failed === 1 ? "un archivo no se pudo subir" : `${up.failed} archivos no se pudieron subir`}.`, {
            description: "Podés adjuntarlos de nuevo desde la atención en la línea de tiempo.",
            duration: 8000,
          });
        }
      }
      const extra = [
        res.closedCount > 0 ? "Se cerró el recordatorio anterior." : null,
        res.weightSaved ? "Peso agregado a la curva." : null,
      ].filter(Boolean);
      if (res.nextDue) {
        toast.success(`Próxima dosis agendada para el ${res.nextDue}`, {
          description: [`${res.typeName} de ${petName} registrada.`, ...extra].join(" "),
          icon: <CalendarCheck2 className="size-5" strokeWidth={1.75} />,
          duration: 6000,
        });
      } else {
        toast.success(`${res.typeName} registrada`, { description: [`Quedó en el historial de ${petName}.`, ...extra].join(" ") });
      }
      queue.clear();
      setOrderLines([]);
      setOpen(false);
      setErrors({});
      setDate(today);
      onRegistered?.();
    });
  }

  const grouped = EVENT_CATEGORIES.map((c) => ({ c, items: types.filter((t) => t.category === c) })).filter((g) => g.items.length);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setErrors({}); queue.clear(); setOrderLines([]); } }}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button size={size}>
            <Plus className="size-4" aria-hidden strokeWidth={1.75} /> Registrar evento
          </Button>
        </DialogTrigger>
      )}
      <DialogContent title="Registrar evento" description={`Vacuna, consulta o control de ${petName}.`}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            <Field label="Tipo de evento" htmlFor="ev-type" error={errors.eventTypeId?.[0]}>
              <Select id="ev-type" name="eventTypeId" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                {grouped.map((g) => (
                  <optgroup key={g.c} label={EVENT_CATEGORY_LABEL[g.c]}>
                    {g.items.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </optgroup>
                ))}
              </Select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha" htmlFor="ev-date" error={errors.date?.[0]}>
                <Input id="ev-date" name="date" type="date" required value={date} max={today} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Peso (kg)" htmlFor="ev-weight" error={errors.weightKg?.[0]} hint="Opcional">
                <Input id="ev-weight" name="weightKg" inputMode="decimal" placeholder="Ej: 12,4" className="tnum" />
              </Field>
            </div>

            {/* La regla 4.1 hecha visible: se ve qué va a pasar antes de guardar */}
            <div
              aria-live="polite"
              className="flex items-start gap-3 rounded-control border border-brand-200 bg-brand-50 px-3.5 py-3 text-sm text-brand-800"
            >
              <CalendarCheck2 className="mt-0.5 size-[18px] shrink-0" aria-hidden strokeWidth={1.75} />
              {next ? (
                <p>
                  <span className="font-semibold">Próxima dosis: {next}.</span>{" "}
                  <span className="text-brand-700">Se agenda sola ({type?.repeatEveryDays} días) y cierra el recordatorio pendiente.</span>
                </p>
              ) : (
                <p className="text-brand-700">Este tipo no se repite: no genera recordatorio nuevo.</p>
              )}
            </div>

            {type?.category === "VACCINE" && (
              <Field label="Lote de la vacuna" htmlFor="ev-batch" hint="Opcional">
                <Input id="ev-batch" name="batch" placeholder="Ej: L2391-A" />
              </Field>
            )}
            <Field label="Notas" htmlFor="ev-notes" error={errors.notes?.[0]}>
              <DictationTextarea id="ev-notes" name="notes" defaultValue={defaultNotes} rows={4} placeholder="Observaciones, dosis, reacciones…" aria-invalid={!!errors.notes} />
            </Field>
            {catalog && catalog.length > 0 && (
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-2">Productos y servicios aplicados <span className="font-normal text-ink-3">(opcional · se cobran en el mostrador)</span></p>
                <OrderPicker catalog={catalog} lines={orderLines} onChange={setOrderLines} disabled={pending} />
              </div>
            )}
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-2">Adjuntos <span className="font-normal text-ink-3">(opcional)</span></p>
              <AttachmentDropzone compact items={queue.items} onAdd={queue.add} onRemove={queue.remove} disabled={pending} />
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>Registrar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
