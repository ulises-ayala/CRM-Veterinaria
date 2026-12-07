"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, DoorOpen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { PetPicker, type PetOption } from "@/components/agenda/pet-picker";
import { serviceDot } from "@/components/agenda/service-colors";
import type { ServiceTypeOption } from "@/components/agenda/types";
import { checkInAction } from "@/server/actions/waiting";
import { SERVICE_AREAS, SERVICE_AREA_LABEL, type ServiceArea } from "@/lib/constants";
import { cn } from "@/lib/format";

export interface CheckInAppt {
  id: string;
  time: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  ownerName: string | null;
  reason: string;
  serviceName: string | null;
  serviceColor: string | null;
  staffName: string | null;
}

/** Dar ingreso: un clic desde los turnos de hoy, o sin turno (buscando la mascota). */
export function CheckInDialog({
  open,
  onOpenChange,
  appts,
  pets,
  serviceTypes,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  appts: CheckInAppt[];
  pets: PetOption[];
  serviceTypes: ServiceTypeOption[];
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"appt" | "walkin">(appts.length > 0 ? "appt" : "walkin");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [petId, setPetId] = React.useState("");
  const [serviceTypeId, setServiceTypeId] = React.useState("");
  const [area, setArea] = React.useState("CONSULT");
  const [urgent, setUrgent] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setMode(appts.length > 0 ? "appt" : "walkin");
    setPetId("");
    setServiceTypeId("");
    setArea("CONSULT");
    setUrgent(false);
    setNote("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function submit(input: Parameters<typeof checkInAction>[0], key: string) {
    setBusy(key);
    const res = await checkInAction(input);
    setBusy(null);
    if (!res.ok) {
      setError(res.error);
      toast.error(res.error);
      return false;
    }
    toast.success(`${res.petName} está en la sala`, { description: input.priority === "URGENT" ? "Pasa primero: es urgente." : "Quedó en la cola de espera." });
    router.refresh();
    return true;
  }

  const sortedTypes = serviceTypes;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Dar ingreso" description="Anotá a quién llegó para que entre a la cola de la sala." className="max-w-[560px]">
        <DialogBody className="space-y-5 pt-4">
          <Segmented
            label="Tipo de ingreso"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setError(null);
            }}
            options={[
              { value: "appt", label: `Con turno de hoy${appts.length ? ` (${appts.length})` : ""}` },
              { value: "walkin", label: "Sin turno" },
            ]}
          />
          {error && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{error}</p>}

          {mode === "appt" ? (
            appts.length === 0 ? (
              <p className="rounded-control bg-sunken px-4 py-6 text-center text-sm text-ink-3">No quedan turnos de hoy sin ingreso. Si llegó sin turno, usá “Sin turno”.</p>
            ) : (
              <ul className="-mx-2 divide-y divide-line">
                {appts.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-2 py-2.5">
                    <p className="display-num w-14 shrink-0 text-right text-[22px]">{a.time}</p>
                    <PetPhoto species={a.species} photoUrl={a.photoUrl} name={a.petName} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold leading-tight">{a.petName}{a.ownerName && <span className="font-normal text-ink-3"> · {a.ownerName}</span>}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-ink-2">
                        {a.serviceColor && <span className={cn("size-2 shrink-0 rounded-full", serviceDot(a.serviceColor))} aria-hidden />}
                        <span className="truncate">{a.serviceName ?? a.reason}{a.staffName && ` · ${a.staffName.replace(/^Dra?\.\s*/, "")}`}</span>
                      </p>
                    </div>
                    <Button size="sm" loading={busy === a.id} disabled={busy !== null && busy !== a.id} aria-label={`Dar ingreso a ${a.petName}`} onClick={async () => void ((await submit({ appointmentId: a.id }, a.id)) && undefined)}>
                      <DoorOpen className="size-3.5" aria-hidden strokeWidth={1.75} /> Dar ingreso
                    </Button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <form
              id="ci-form"
              className="space-y-5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!petId) {
                  setError("Elegí la mascota.");
                  return;
                }
                const ok = await submit({ petId, serviceTypeId: serviceTypeId || undefined, area: serviceTypeId ? undefined : (area as ServiceArea), priority: urgent ? "URGENT" : "NORMAL", note: note || undefined }, "walkin");
                if (ok) onOpenChange(false);
              }}
            >
              <Field label="Mascota" htmlFor="ci-pet">
                <PetPicker id="ci-pet" name="petId" options={pets} onChange={(v) => { setPetId(v); setError(null); }} />
              </Field>
              {sortedTypes.length > 0 ? (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-ink-2" id="ci-service-label">¿A qué viene?</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="ci-service-label">
                    {sortedTypes.map((t) => (
                      <Chip key={t.id} selected={serviceTypeId === t.id} className="gap-1.5" onClick={() => setServiceTypeId(serviceTypeId === t.id ? "" : t.id)}>
                        <span className={cn("size-2 rounded-full", serviceDot(t.color))} aria-hidden />
                        {t.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : (
                <Field label="Área" htmlFor="ci-area">
                  <Select id="ci-area" value={area} onChange={(e) => setArea(e.target.value)}>
                    {SERVICE_AREAS.map((a) => <option key={a} value={a}>{SERVICE_AREA_LABEL[a]}</option>)}
                  </Select>
                </Field>
              )}
              <label className="flex items-start gap-3 rounded-control border border-line bg-paper/60 p-3.5 text-sm">
                <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="mt-0.5 size-4" />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-4 text-danger-ink" aria-hidden strokeWidth={1.75} /> Es una urgencia</span>
                  <span className="block text-[13px] text-ink-3">Pasa primero en la cola, antes de los que ya esperan.</span>
                </span>
              </label>
              <Field label="Nota (opcional)" htmlFor="ci-note">
                <Input id="ci-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ej: se atragantó con un hueso" autoComplete="off" />
              </Field>
            </form>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild><Button variant="ghost" type="button">{mode === "appt" ? "Cerrar" : "Cancelar"}</Button></DialogClose>
          {mode === "walkin" && <Button type="submit" form="ci-form" loading={busy === "walkin"}>Dar ingreso</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
