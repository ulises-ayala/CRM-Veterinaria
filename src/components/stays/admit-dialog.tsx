"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BedDouble, Bone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { PetPicker, type PetOption } from "@/components/agenda/pet-picker";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { admitStayAction } from "@/server/actions/stays";
import { KENNEL_AREA_LABEL, KENNEL_AREAS, KENNEL_SIZE_LABEL, STAY_KIND_LABEL, type KennelArea, type KennelSize, type StayKind } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { formatARS } from "@/lib/money";

export interface KennelOption {
  id: string;
  name: string;
  area: string;
  size: string;
  /** Nombre de quien la ocupa ahora (estadía en curso). */
  occupiedBy: string | null;
}
export interface StaffOption {
  id: string;
  name: string;
}
export interface RateOption {
  id: string;
  name: string;
  priceCents: number;
}
export interface FixedPet {
  id: string;
  name: string;
  species: string;
  photoUrl: string | null;
}

/** Ingreso a internación o guardería (con reserva para la guardería). Desde la ficha la mascota viene fija. */
export function AdmitDialog({
  open,
  onOpenChange,
  kind,
  pets,
  fixedPet,
  kennels,
  staff,
  rates,
  currentStaffId,
  todayInput,
  tomorrowInput,
  ticketId,
  defaultPetId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: StayKind;
  pets?: PetOption[];
  fixedPet?: FixedPet;
  kennels: KennelOption[];
  staff: StaffOption[];
  rates: RateOption[];
  currentStaffId: string;
  todayInput: string;
  tomorrowInput: string;
  ticketId?: string | null;
  defaultPetId?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"now" | "reserve">("now");
  const [petId, setPetId] = React.useState(fixedPet?.id ?? defaultPetId ?? "");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const hospital = kind === "HOSPITALIZATION";
  const Icon = hospital ? BedDouble : Bone;
  const reserve = !hospital && mode === "reserve";
  const isStaff = staff.some((s) => s.id === currentStaffId);

  React.useEffect(() => {
    if (open) {
      setMode("now");
      setErrors({});
      setFormError(null);
      setPetId(fixedPet?.id ?? defaultPetId ?? "");
    }
  }, [open, fixedPet?.id, defaultPetId]);

  const kennelGroups = KENNEL_AREAS.map((a) => ({ area: a, items: kennels.filter((k) => k.area === a) })).filter((g) => g.items.length > 0);
  // Las jaulas del área natural primero.
  kennelGroups.sort((a, b) => (a.area === (hospital ? "HOSPITAL" : "BOARDING") ? -1 : b.area === (hospital ? "HOSPITAL" : "BOARDING") ? 1 : 0));

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" && v.trim() ? v.trim() : null;
    };
    startTransition(async () => {
      const res = await admitStayAction({
        petId,
        kind,
        reserve,
        kennelId: get("kennelId"),
        admittedDate: reserve ? get("admittedDate") : null,
        admittedTime: reserve ? get("admittedTime") : null,
        expectedDate: get("expectedDate"),
        reason: get("reason"),
        diagnosis: get("diagnosis"),
        responsibleId: get("responsibleId"),
        dailyRateProductId: get("dailyRateProductId"),
        foodPlan: get("foodPlan"),
        belongings: get("belongings"),
        emergencyContact: get("emergencyContact"),
        notes: get("notes"),
        ticketId: ticketId ?? null,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      if (res.reserved) {
        toast.success(`Reserva de ${res.petName} guardada`, { description: "La ves en el calendario de la guardería." });
        onOpenChange(false);
        router.push("/panel/internacion?vista=calendario");
      } else {
        toast.success(hospital ? `${res.petName} quedó internado` : `${res.petName} ingresó a la guardería`, { description: "Ya podés anotar su evolución." });
        onOpenChange(false);
        router.push(`/panel/internacion/${res.id}`);
      }
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        side="right"
        wide
        title={hospital ? "Internar paciente" : reserve ? "Reservar guardería" : "Ingresar a la guardería"}
        description={hospital ? "Quedan registrados el ingreso, el motivo y quién es responsable." : "Datos de la estadía, comida y contacto de emergencia."}
      >
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-5">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}

            <Field label="Paciente" htmlFor="ad-pet" error={errors.petId?.[0]}>
              {fixedPet ? (
                <div className="flex items-center gap-3 rounded-control border border-line bg-sunken/50 px-3 py-2">
                  <PetPhoto species={fixedPet.species} photoUrl={fixedPet.photoUrl} name={fixedPet.name} size="sm" />
                  <span className="font-semibold">{fixedPet.name}</span>
                </div>
              ) : (
                <PetPicker id="ad-pet" name="petId" options={pets ?? []} defaultValue={defaultPetId} onChange={setPetId} invalid={!!errors.petId} placeholder="Buscá por mascota o dueño…" />
              )}
            </Field>

            {!hospital && (
              <Segmented<"now" | "reserve">
                label="Cuándo"
                value={mode}
                onChange={setMode}
                options={[{ value: "now", label: "Ingresa ahora" }, { value: "reserve", label: "Reservar fecha" }]}
              />
            )}

            {reserve && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Ingresa el" htmlFor="ad-date" error={errors.admittedDate?.[0]}>
                  <Input id="ad-date" name="admittedDate" type="date" required min={tomorrowInput} defaultValue={tomorrowInput} className="tnum" />
                </Field>
                <Field label="A las" htmlFor="ad-time">
                  <Input id="ad-time" name="admittedTime" type="time" defaultValue="10:00" className="tnum" />
                </Field>
              </div>
            )}

            {hospital && (
              <>
                <Field label="Motivo de la internación" htmlFor="ad-reason" error={errors.reason?.[0]}>
                  <Input id="ad-reason" name="reason" required autoFocus maxLength={300} placeholder="Ej: gastroenteritis hemorrágica, deshidratación" aria-invalid={!!errors.reason} />
                </Field>
                <Field label="Diagnóstico presuntivo (opcional)" htmlFor="ad-dx">
                  <Input id="ad-dx" name="diagnosis" maxLength={300} placeholder="Ej: parvovirus" />
                </Field>
              </>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Jaula o box" htmlFor="ad-kennel" error={errors.kennelId?.[0]} hint={kennels.length === 0 ? "Todavía no hay jaulas: se cargan en Configuración." : undefined}>
                <Select id="ad-kennel" name="kennelId" defaultValue="">
                  <option value="">Sin asignar</option>
                  {kennelGroups.map((g) => (
                    <optgroup key={g.area} label={KENNEL_AREA_LABEL[g.area as KennelArea]}>
                      {g.items.map((k) => (
                        <option key={k.id} value={k.id} disabled={!reserve && !!k.occupiedBy}>
                          {k.name} · {KENNEL_SIZE_LABEL[k.size as KennelSize] ?? k.size}
                          {k.occupiedBy ? ` (ocupa ${k.occupiedBy})` : ""}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Field>
              <Field label={hospital ? "Salida prevista (opcional)" : "Sale el"} htmlFor="ad-exp" error={errors.expectedDate?.[0]}>
                <Input id="ad-exp" name="expectedDate" type="date" min={reserve ? tomorrowInput : todayInput} className="tnum" required={reserve} />
              </Field>
            </div>

            {hospital && (
              <Field label="Responsable" htmlFor="ad-resp">
                <Select id="ad-resp" name="responsibleId" defaultValue={isStaff ? currentStaffId : ""}>
                  <option value="">Sin asignar</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            )}

            <Field label="Tarifa diaria" htmlFor="ad-rate" hint="Se cobra por noche al dar el alta. Es un servicio de precio fijo del catálogo.">
              <Select id="ad-rate" name="dailyRateProductId" defaultValue="">
                <option value="">Sin tarifa diaria</option>
                {rates.map((r) => <option key={r.id} value={r.id}>{r.name} · {formatARS(r.priceCents)}</option>)}
              </Select>
            </Field>

            {!hospital && (
              <>
                <Field label="Plan de comida" htmlFor="ad-food">
                  <Textarea id="ad-food" name="foodPlan" rows={2} maxLength={400} placeholder="Ej: balanceado adulto, 2 veces por día, 150 g" />
                </Field>
                <Field label="Pertenencias que deja" htmlFor="ad-bel">
                  <Input id="ad-bel" name="belongings" maxLength={400} placeholder="Ej: cama, manta, juguete, correa" />
                </Field>
                <Field label="Contacto de emergencia" htmlFor="ad-emg" hint="Alguien que atienda mientras la familia no está.">
                  <Input id="ad-emg" name="emergencyContact" maxLength={200} placeholder="Nombre y teléfono" />
                </Field>
                <Field label="Notas" htmlFor="ad-notes">
                  <Textarea id="ad-notes" name="notes" rows={2} maxLength={600} placeholder="Medicación, carácter, cuidados…" />
                </Field>
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending} disabled={!petId}>
              <Icon className="size-4" aria-hidden /> {reserve ? "Guardar reserva" : hospital ? "Internar" : "Ingresar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Botón que abre el diálogo de ingreso (para la ficha de la mascota). */
export function AdmitButton({
  kind,
  variant = "secondary",
  ...dialog
}: Omit<React.ComponentProps<typeof AdmitDialog>, "open" | "onOpenChange" | "kind"> & { kind: StayKind; variant?: "primary" | "secondary" | "night" }) {
  const [open, setOpen] = React.useState(false);
  const Icon = kind === "HOSPITALIZATION" ? BedDouble : Bone;
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Icon className="size-4" aria-hidden /> {kind === "HOSPITALIZATION" ? "Internar" : "Guardería"}
      </Button>
      <AdmitDialog open={open} onOpenChange={setOpen} kind={kind} {...dialog} />
    </>
  );
}

export { STAY_KIND_LABEL };
