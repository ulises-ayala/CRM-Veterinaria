"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { SearchSelect, type SearchOption } from "@/components/ui/search-select";
import { createAppointmentAction, updateAppointmentAction } from "@/server/actions/appointments";
import { DURATION_OPTIONS } from "@/lib/appointments";
import type { FieldErrors } from "@/lib/schemas";
import type { StaffOption } from "./types";

const REASONS = ["Consulta general", "Vacunación", "Control", "Desparasitación", "Baño y corte", "Cirugía"];

export interface AppointmentDraft {
  id?: string;
  petId?: string;
  date: string;
  time: string;
  durationMin?: number;
  reason?: string;
  staffId?: string | null;
}

function durationLabel(n: number) {
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Alta y edición de turnos. Si el profesional ya está ocupado avisa y deja "Agendar igual". */
export function AppointmentFormDialog({
  open,
  onOpenChange,
  draft,
  pets,
  fixedPet,
  staff,
  currentStaffId,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  draft: AppointmentDraft;
  pets?: SearchOption[];
  fixedPet?: { id: string; name: string };
  staff: StaffOption[];
  currentStaffId?: string;
  today: string;
}) {
  const router = useRouter();
  const editing = !!draft.id;
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [conflict, setConflict] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const [reason, setReason] = React.useState(draft.reason ?? "");

  React.useEffect(() => {
    if (open) {
      setErrors({});
      setConflict(null);
      setReason(draft.reason ?? "");
    }
  }, [open, draft.id, draft.date, draft.time, draft.reason]);

  function submit(allowOverlap: boolean) {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    if (fixedPet) fd.set("petId", fixedPet.id);
    fd.set("allowOverlap", allowOverlap ? "1" : "0");
    startTransition(async () => {
      const res = draft.id ? await updateAppointmentAction(draft.id, fd) : await createAppointmentAction(fd);
      if (!res.ok) {
        if (res.code === "CONFLICT") {
          setConflict(res.error);
          setErrors({});
          return;
        }
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(editing ? "Turno actualizado" : "Turno agendado", { description: `${res.label} hs` });
      onOpenChange(false);
      router.refresh();
    });
  }

  const defaultStaff = draft.staffId ?? (draft.id ? "" : currentStaffId && staff.some((s) => s.id === currentStaffId) ? currentStaffId : "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={editing ? "Editar turno" : "Nuevo turno"}
        description={fixedPet ? `Para ${fixedPet.name}` : "Elegí la mascota, el día y la hora."}
        className="max-w-[500px]"
      >
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody className="space-y-4">
            {!fixedPet && pets && (
              <Field label="Mascota" htmlFor="ap-pet" error={errors.petId?.[0]}>
                <SearchSelect id="ap-pet" name="petId" options={pets} defaultValue={draft.petId} placeholder="Buscar mascota o dueño…" invalid={!!errors.petId} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Día" htmlFor="ap-date" error={errors.date?.[0]}>
                <Input id="ap-date" name="date" type="date" required defaultValue={draft.date} min={editing ? undefined : today} />
              </Field>
              <Field label="Hora" htmlFor="ap-time" error={errors.time?.[0]}>
                <Input id="ap-time" name="time" type="time" step={300} required defaultValue={draft.time} className="tnum" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Duración" htmlFor="ap-dur" error={errors.durationMin?.[0]}>
                <Select id="ap-dur" name="durationMin" defaultValue={String(draft.durationMin ?? 30)}>
                  {[...new Set([...DURATION_OPTIONS, draft.durationMin ?? 30])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>{durationLabel(n)}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Profesional" htmlFor="ap-staff">
                <Select id="ap-staff" name="staffUserId" defaultValue={defaultStaff}>
                  <option value="">Sin asignar</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Motivo" htmlFor="ap-reason" error={errors.reason?.[0]}>
              <Input
                id="ap-reason"
                autoComplete="off"
                name="reason"
                required
                maxLength={120}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej: Vacunación anual"
                aria-invalid={!!errors.reason}
              />
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Motivos frecuentes">
                {REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className="h-7 rounded-full border border-line-strong bg-surface px-3 text-xs font-medium text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.96]"
                  >
                    {r}
                  </button>
                ))}
              </div>
            </Field>

            {conflict && (
              <div role="alert" className="flex items-start gap-3 rounded-control border border-warn/50 bg-warn-soft px-3.5 py-3 text-sm text-warn-ink">
                <TriangleAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden />
                <div>
                  <p className="font-semibold">{conflict}</p>
                  <p className="mt-0.5">Cambiá la hora o el profesional, o agendalo igual si es un sobreturno.</p>
                </div>
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            {conflict ? (
              <Button type="button" variant="secondary" loading={pending} onClick={() => submit(true)}>Agendar igual</Button>
            ) : null}
            <Button type="submit" loading={pending && !conflict}>{editing ? "Guardar cambios" : "Agendar turno"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Botón + diálogo de alta para usar fuera de la agenda (ej: ficha de mascota). */
export function NewAppointmentButton({
  pet,
  staff,
  currentStaffId,
  today,
  size = "sm",
}: {
  pet: { id: string; name: string };
  staff: StaffOption[];
  currentStaffId?: string;
  today: string;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="secondary" size={size} onClick={() => setOpen(true)}>
        <CalendarPlus className="size-3.5" aria-hidden /> Nuevo turno
      </Button>
      <AppointmentFormDialog open={open} onOpenChange={setOpen} draft={{ date: today, time: "10:00" }} fixedPet={pet} staff={staff} currentStaffId={currentStaffId} today={today} />
    </>
  );
}

