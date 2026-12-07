"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { createAppointmentAction, updateAppointmentAction } from "@/server/actions/appointments";
import type { FieldErrors } from "@/lib/schemas";
import { PetPicker, type PetOption } from "./pet-picker";
import { suggestSlots, type DayHours } from "@/lib/business-hours";
import { cn } from "@/lib/format";
import { serviceDot } from "./service-colors";
import type { ServiceTypeOption, StaffOption } from "./types";

const REASONS = ["Consulta general", "Vacunación", "Control", "Desparasitación", "Baño y corte", "Cirugía"];
const DURATIONS = [15, 30, 45, 60];
const FIRST_VISIBLE = 10;

export interface AppointmentDraft {
  id?: string;
  petId?: string;
  date: string;
  /** Vacío = elegir el primer horario libre del día. */
  time: string;
  durationMin?: number;
  reason?: string;
  staffId?: string | null;
  serviceTypeId?: string | null;
}

interface Busy {
  start: number;
  end: number;
  staffId: string | null;
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function durationLabel(n: number) {
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Turnos del día (intervalos) para sugerir horarios libres. Se vuelve a pedir al cambiar el día. */
function useDayBusy(date: string, open: boolean, excludeId?: string) {
  const [state, setState] = React.useState<{ date: string; busy: Busy[]; nowMin: number | null; hours: DayHours | null } | null>(null);
  React.useEffect(() => {
    if (!open || !date) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ date, ...(excludeId ? { exclude: excludeId } : {}) });
    fetch(`/api/agenda/day?${qs}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { busy: Busy[]; nowMin: number | null; hours: DayHours | null } | null) => d && setState({ date, busy: d.busy, nowMin: d.nowMin, hours: d.hours }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [date, open, excludeId]);
  return state?.date === date ? state : null;
}

/** Alta y edición de turnos. Si el profesional ya está ocupado avisa y deja "Agendar igual". */
export function AppointmentFormDialog({
  open,
  onOpenChange,
  draft,
  pets,
  fixedPet,
  staff,
  serviceTypes = [],
  currentStaffId,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  draft: AppointmentDraft;
  pets?: PetOption[];
  fixedPet?: { id: string; name: string; species?: string; photoUrl?: string | null };
  staff: StaffOption[];
  serviceTypes?: ServiceTypeOption[];
  currentStaffId?: string;
  today: string;
}) {
  const router = useRouter();
  const editing = !!draft.id;
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [conflict, setConflict] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const defaultStaff = draft.staffId ?? (draft.id ? "" : currentStaffId && staff.some((s) => s.id === currentStaffId) ? currentStaffId : "");

  const [date, setDate] = React.useState(draft.date);
  const [time, setTime] = React.useState(draft.time);
  const [timeTouched, setTimeTouched] = React.useState(!!draft.time);
  const [duration, setDuration] = React.useState(draft.durationMin ?? 30);
  const [staffId, setStaffId] = React.useState(defaultStaff);
  const [reason, setReason] = React.useState(draft.reason ?? "");
  const [serviceTypeId, setServiceTypeId] = React.useState(draft.serviceTypeId ?? "");
  /** El motivo lo completó el tipo de servicio (se reemplaza al cambiar de tipo); al escribir uno propio deja de ser automático. */
  const [reasonAuto, setReasonAuto] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);

  // Reinicia el formulario cada vez que se abre (o cambia el borrador).
  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setConflict(null);
    setDate(draft.date);
    setTime(draft.time);
    setTimeTouched(!!draft.time);
    setDuration(draft.durationMin ?? 30);
    setStaffId(defaultStaff);
    setReason(draft.reason ?? "");
    setServiceTypeId(draft.serviceTypeId ?? "");
    setReasonAuto(false);
    setShowAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft.id, draft.date, draft.time, draft.reason, draft.durationMin, draft.staffId, draft.serviceTypeId]);

  const day = useDayBusy(date, open, draft.id);

  const slots = React.useMemo(() => {
    if (!day) return null;
    // Con profesional elegido cuenta solo su agenda; sin profesional, la de toda la clínica.
    const mine = day.busy.filter((b) => !staffId || b.staffId === staffId);
    return suggestSlots(day.hours, { durationMin: duration, busy: mine, nowMin: day.nowMin });
  }, [day, staffId, duration]);

  function pickService(id: string) {
    const next = id === serviceTypeId ? "" : id;
    setServiceTypeId(next);
    const st = serviceTypes.find((t) => t.id === next);
    if (!st) return;
    setDuration(st.durationMin);
    if (!reason.trim() || reasonAuto) {
      setReason(st.name);
      setReasonAuto(true);
    }
  }

  // Sin hora elegida: propone el primer horario libre.
  React.useEffect(() => {
    if (open && !editing && !timeTouched && slots && slots.length > 0) setTime(hhmm(slots[0]));
    else if (open && !editing && !timeTouched && slots && slots.length === 0 && !time) setTime(day?.hours?.open ?? "10:00");
  }, [open, editing, timeTouched, slots, time, day]);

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

  const durations = [...new Set([...DURATIONS, duration])].sort((a, b) => a - b);
  const visibleSlots = slots ? (showAll ? slots : slots.slice(0, FIRST_VISIBLE)) : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={editing ? "Editar turno" : "Nuevo turno"}
        description={fixedPet ? undefined : "Elegí la mascota, el día y la hora."}
        className="max-w-[560px]"
      >
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody className="space-y-6 pt-4">
            {fixedPet ? (
              <div className="flex items-center gap-3 rounded-control bg-sunken/70 p-2.5">
                <PetPhoto species={fixedPet.species ?? "OTHER"} photoUrl={fixedPet.photoUrl} name={fixedPet.name} size="md" />
                <p className="text-lg font-semibold">{fixedPet.name}</p>
              </div>
            ) : (
              pets && (
                <Field label="Mascota" htmlFor="ap-pet" error={errors.petId?.[0]}>
                  <PetPicker id="ap-pet" name="petId" options={pets} defaultValue={draft.petId} invalid={!!errors.petId} />
                </Field>
              )
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Día" htmlFor="ap-date" error={errors.date?.[0]}>
                <Input id="ap-date" name="date" type="date" required value={date} min={editing ? undefined : today} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Hora" htmlFor="ap-time" error={errors.time?.[0]}>
                <Input
                  id="ap-time"
                  name="time"
                  type="time"
                  step={300}
                  required
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setTimeTouched(true);
                  }}
                  className="tnum"
                />
              </Field>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-2" id="ap-slots-label">
                Horarios libres {staffId ? "del profesional" : "del día"}
              </p>
              {slots === null ? (
                <p className="text-[13px] text-ink-3" aria-live="polite">Buscando horarios…</p>
              ) : slots.length === 0 ? (
                <p className="text-[13px] text-ink-3" aria-live="polite">
                  {day && !day.hours ? "La clínica no atiende ese día. Podés agendarlo igual si es un sobreturno." : "No quedan horarios libres ese día. Probá otra fecha o agendalo como sobreturno."}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="ap-slots-label">
                  {visibleSlots.map((m) => (
                    <Chip
                      key={m}
                      selected={time === hhmm(m)}
                      className="tnum"
                      onClick={() => {
                        setTime(hhmm(m));
                        setTimeTouched(true);
                      }}
                    >
                      {hhmm(m)}
                    </Chip>
                  ))}
                  {slots.length > FIRST_VISIBLE && (
                    <button
                      type="button"
                      onClick={() => setShowAll((v) => !v)}
                      aria-expanded={showAll}
                      className="h-8 rounded-full px-3 text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline"
                    >
                      {showAll ? "Ver menos" : `Ver los ${slots.length}`}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-2" aria-hidden>Duración</p>
                <Segmented
                  name="durationMin"
                  label="Duración"
                  value={String(duration)}
                  onChange={(v) => setDuration(Number(v))}
                  options={durations.map((n) => ({ value: String(n), label: durationLabel(n) }))}
                />
                {errors.durationMin?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.durationMin[0]}</p>}
              </div>
              <Field label="Profesional" htmlFor="ap-staff">
                <Select id="ap-staff" name="staffUserId" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                  <option value="">Sin asignar</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            </div>

            {serviceTypes.length > 0 && (
              <div>
                <p className="mb-2 text-[13px] font-medium text-ink-2" id="ap-service-label">Tipo de servicio</p>
                <input type="hidden" name="serviceTypeId" value={serviceTypeId} />
                <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="ap-service-label">
                  {serviceTypes.map((t) => (
                    <Chip key={t.id} selected={serviceTypeId === t.id} onClick={() => pickService(t.id)} className="gap-1.5">
                      <span className={cn("size-2 rounded-full", serviceDot(t.color))} aria-hidden />
                      {t.name}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            <Field label="Motivo" htmlFor="ap-reason" error={errors.reason?.[0]}>
              {serviceTypes.length === 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Motivos frecuentes">
                  {REASONS.map((r) => (
                    <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>{r}</Chip>
                  ))}
                </div>
              )}
              <Input
                id="ap-reason"
                autoComplete="off"
                name="reason"
                required
                maxLength={120}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonAuto(false);
                }}
                placeholder={serviceTypes.length ? "Ej: control de peso" : "O escribí otro motivo, ej: control de peso"}
                aria-invalid={!!errors.reason}
              />
            </Field>

            {conflict && (
              <div role="alert" className="flex items-start gap-3 rounded-control border border-warn/50 bg-warn-soft px-3.5 py-3 text-sm text-warn-ink">
                <TriangleAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden strokeWidth={1.75} />
                <div>
                  <p className="font-semibold">{conflict}</p>
                  <p className="mt-0.5">Elegí otro horario de los de arriba, o agendalo igual si es un sobreturno.</p>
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
  serviceTypes,
  currentStaffId,
  today,
  size = "sm",
}: {
  pet: { id: string; name: string; species?: string; photoUrl?: string | null };
  staff: StaffOption[];
  serviceTypes?: ServiceTypeOption[];
  currentStaffId?: string;
  today: string;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="secondary" size={size} onClick={() => setOpen(true)}>
        <CalendarPlus className="size-3.5" aria-hidden strokeWidth={1.75} /> Nuevo turno
      </Button>
      <AppointmentFormDialog open={open} onOpenChange={setOpen} draft={{ date: today, time: "" }} fixedPet={pet} staff={staff} serviceTypes={serviceTypes} currentStaffId={currentStaffId} today={today} />
    </>
  );
}
