"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardPlus, LogIn, LogOut, MoreHorizontal, Pencil, Pill, Printer, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { cancelStayAction, checkInReservationAction, updateStayAction } from "@/server/actions/stays";
import { KENNEL_AREA_LABEL, KENNEL_AREAS, type KennelArea, type StayEntryKind, type StayKind } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { formatARS } from "@/lib/money";
import { DischargeDialog } from "./discharge-dialog";
import { EntryDialog } from "./entry-dialog";
import { OrderDialog, type DrugOption } from "./order-dialog";
import type { KennelOption, RateOption, StaffOption } from "./admit-dialog";

export interface StayActionsStay {
  id: string;
  kind: StayKind;
  status: string;
  petName: string;
  hasOwner: boolean;
  kennelId: string | null;
  expectedDate: string | null;
  reason: string | null;
  diagnosis: string | null;
  responsibleId: string | null;
  dailyRateProductId: string | null;
  foodPlan: string | null;
  belongings: string | null;
  emergencyContact: string | null;
  notes: string | null;
}

export interface StayPerms {
  entryKinds: StayEntryKind[];
  allowVitals: boolean;
  orders: boolean;
  discharge: boolean;
  edit: boolean;
  cancel: boolean;
}

function EditStayDialog({ open, onOpenChange, stay, kennels, staff, rates, todayInput }: { open: boolean; onOpenChange: (o: boolean) => void; stay: StayActionsStay; kennels: KennelOption[]; staff: StaffOption[]; rates: RateOption[]; todayInput: string }) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const hospital = stay.kind === "HOSPITALIZATION";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" ? v.trim() : "";
    };
    startTransition(async () => {
      const res = await updateStayAction(stay.id, {
        kennelId: get("kennelId") || null,
        expectedDate: get("expectedDate") || null,
        reason: hospital ? get("reason") : undefined,
        diagnosis: hospital ? get("diagnosis") || null : undefined,
        responsibleId: hospital ? get("responsibleId") || null : undefined,
        dailyRateProductId: get("dailyRateProductId") || null,
        foodPlan: hospital ? undefined : get("foodPlan") || null,
        belongings: hospital ? undefined : get("belongings") || null,
        emergencyContact: hospital ? undefined : get("emergencyContact") || null,
        notes: hospital ? undefined : get("notes") || null,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Datos de la estadía actualizados");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="right" title="Datos de la estadía" description={`Editá lo de ${stay.petName}: jaula, salida prevista y tarifa.`}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            {hospital && (
              <>
                <Field label="Motivo" htmlFor="es-reason" error={errors.reason?.[0]}><Input id="es-reason" name="reason" defaultValue={stay.reason ?? ""} required maxLength={300} /></Field>
                <Field label="Diagnóstico" htmlFor="es-dx"><Input id="es-dx" name="diagnosis" defaultValue={stay.diagnosis ?? ""} maxLength={300} /></Field>
                <Field label="Responsable" htmlFor="es-resp">
                  <Select id="es-resp" name="responsibleId" defaultValue={stay.responsibleId ?? ""}><option value="">Sin asignar</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
                </Field>
              </>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Jaula o box" htmlFor="es-kennel" error={errors.kennelId?.[0]}>
                <Select id="es-kennel" name="kennelId" defaultValue={stay.kennelId ?? ""}>
                  <option value="">Sin asignar</option>
                  {KENNEL_AREAS.map((a) => {
                    const items = kennels.filter((k) => k.area === a);
                    return items.length ? (
                      <optgroup key={a} label={KENNEL_AREA_LABEL[a as KennelArea]}>
                        {items.map((k) => <option key={k.id} value={k.id} disabled={!!k.occupiedBy && k.id !== stay.kennelId}>{k.name}{k.occupiedBy && k.id !== stay.kennelId ? ` (ocupa ${k.occupiedBy})` : ""}</option>)}
                      </optgroup>
                    ) : null;
                  })}
                </Select>
              </Field>
              <Field label="Salida prevista" htmlFor="es-exp" error={errors.expectedDate?.[0]}>
                <Input id="es-exp" name="expectedDate" type="date" min={todayInput} defaultValue={stay.expectedDate ?? ""} className="tnum" />
              </Field>
            </div>
            <Field label="Tarifa diaria" htmlFor="es-rate">
              <Select id="es-rate" name="dailyRateProductId" defaultValue={stay.dailyRateProductId ?? ""}>
                <option value="">Sin tarifa diaria</option>
                {rates.map((r) => <option key={r.id} value={r.id}>{r.name} · {formatARS(r.priceCents)}</option>)}
              </Select>
            </Field>
            {!hospital && (
              <>
                <Field label="Plan de comida" htmlFor="es-food"><Textarea id="es-food" name="foodPlan" rows={2} defaultValue={stay.foodPlan ?? ""} maxLength={400} /></Field>
                <Field label="Pertenencias" htmlFor="es-bel"><Input id="es-bel" name="belongings" defaultValue={stay.belongings ?? ""} maxLength={400} /></Field>
                <Field label="Contacto de emergencia" htmlFor="es-emg"><Input id="es-emg" name="emergencyContact" defaultValue={stay.emergencyContact ?? ""} maxLength={200} /></Field>
                <Field label="Notas" htmlFor="es-notes"><Textarea id="es-notes" name="notes" rows={2} defaultValue={stay.notes ?? ""} maxLength={600} /></Field>
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>Guardar cambios</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones de la cabecera de una estadía: evolución, indicación, alta, y el menú con editar y cancelar. Todo según el rol. */
export function StayActions({
  stay,
  perms,
  kennels,
  staff,
  rates,
  drugs,
  todayInput,
  nowTime,
}: {
  stay: StayActionsStay;
  perms: StayPerms;
  kennels: KennelOption[];
  staff: StaffOption[];
  rates: RateOption[];
  drugs: DrugOption[];
  todayInput: string;
  nowTime: string;
}) {
  const router = useRouter();
  const [entry, setEntry] = React.useState(false);
  const [order, setOrder] = React.useState(false);
  const [discharge, setDischarge] = React.useState(false);
  const [edit, setEdit] = React.useState(false);
  const [cancel, setCancel] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const reserved = stay.status === "RESERVED";
  const [kennelPick, setKennelPick] = React.useState(stay.kennelId ?? "");
  const [checkin, setCheckin] = React.useState(false);

  function doCheckIn() {
    startTransition(async () => {
      const res = await checkInReservationAction(stay.id, kennelPick || null);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.petName} ingresó a la guardería`);
      setCheckin(false);
      router.refresh();
    });
  }

  function doCancel() {
    startTransition(async () => {
      const res = await cancelStayAction(stay.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(reserved ? "Reserva cancelada" : `Estadía de ${res.petName} cancelada`, { description: reserved ? undefined : "Se descartaron los cargos pendientes y no se movió stock." });
      setCancel(false);
      router.push("/panel/internacion");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {reserved ? (
        perms.discharge && (
          <Button onClick={() => setCheckin(true)}>
            <LogIn className="size-4" aria-hidden strokeWidth={1.75} /> Ingresar ahora
          </Button>
        )
      ) : (
        <>
          {perms.entryKinds.length > 0 && (
            <Button onClick={() => setEntry(true)} className="max-sm:h-12 max-sm:flex-1">
              <ClipboardPlus className="size-4" aria-hidden strokeWidth={1.75} /> Nueva evolución
            </Button>
          )}
          {perms.orders && (
            <Button variant="secondary" onClick={() => setOrder(true)} className="max-sm:h-12 max-sm:flex-1">
              <Pill className="size-4" aria-hidden strokeWidth={1.75} /> Indicación
            </Button>
          )}
          {perms.discharge && (
            <Button variant="secondary" onClick={() => setDischarge(true)} className="max-sm:h-12 max-sm:flex-1">
              <LogOut className="size-4" aria-hidden strokeWidth={1.75} /> {stay.kind === "HOSPITALIZATION" ? "Dar el alta" : "Registrar salida"}
            </Button>
          )}
        </>
      )}
      {(perms.edit || perms.cancel) && (
        <DropdownMenu>
          <DropdownTrigger asChild>
            <Button variant="secondary" size="icon" aria-label="Más acciones" className="max-sm:size-12"><MoreHorizontal className="size-[18px]" strokeWidth={1.75} /></Button>
          </DropdownTrigger>
          <DropdownContent>
            {perms.edit && <DropdownItem onSelect={() => setEdit(true)}><Pencil strokeWidth={1.75} /> Editar datos</DropdownItem>}
            {perms.cancel && (
              <>
                <DropdownSeparator />
                <DropdownItem danger onSelect={() => setCancel(true)}><XCircle strokeWidth={1.75} /> {reserved ? "Cancelar reserva" : "Cancelar estadía"}</DropdownItem>
              </>
            )}
          </DropdownContent>
        </DropdownMenu>
      )}

      <EntryDialog open={entry} onOpenChange={setEntry} stayId={stay.id} petName={stay.petName} allowedKinds={perms.entryKinds} allowVitals={perms.allowVitals} defaultKind={perms.allowVitals ? "VITALS" : "FEEDING"} />
      {perms.orders && <OrderDialog open={order} onOpenChange={setOrder} stayId={stay.id} petName={stay.petName} drugs={drugs} todayInput={todayInput} />}
      {perms.discharge && <DischargeDialog open={discharge} onOpenChange={setDischarge} stayId={stay.id} petName={stay.petName} kind={stay.kind} todayInput={todayInput} nowTime={nowTime} hasOwner={stay.hasOwner} />}
      <EditStayDialog open={edit} onOpenChange={setEdit} stay={stay} kennels={kennels} staff={staff} rates={rates} todayInput={todayInput} />
      <ConfirmDialog
        open={cancel}
        onOpenChange={setCancel}
        title={reserved ? "¿Cancelar la reserva?" : `¿Cancelar la estadía de ${stay.petName}?`}
        description={reserved ? "La reserva se anula y la jaula queda libre en esas fechas." : "Sirve para una carga por error. Se descartan los cargos pendientes (no se mueve stock ni se cobra nada) y se suspenden las indicaciones. Si el paciente se fue, mejor dale el alta."}
        confirmLabel={reserved ? "Sí, cancelar reserva" : "Sí, cancelar estadía"}
        danger
        loading={pending}
        onConfirm={doCancel}
      />
      <Dialog open={checkin} onOpenChange={setCheckin}>
        <DialogContent title={`Ingresar a ${stay.petName}`} description="El paciente llegó: la estadía empieza ahora.">
          <DialogBody>
            <Field label="Jaula o box" htmlFor="ci-kennel">
              <Select id="ci-kennel" value={kennelPick} onChange={(e) => setKennelPick(e.target.value)}>
                <option value="">Sin asignar</option>
                {kennels.map((k) => <option key={k.id} value={k.id} disabled={!!k.occupiedBy}>{k.name}{k.occupiedBy ? ` (ocupa ${k.occupiedBy})` : ""}</option>)}
              </Select>
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Volver</Button></DialogClose>
            <Button loading={pending} onClick={doCheckIn}><LogIn className="size-4" aria-hidden strokeWidth={1.75} /> Ingresar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PrintLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} target="_blank" className={buttonClass("secondary", "md")}>
      <Printer className="size-4" aria-hidden strokeWidth={1.75} /> {children}
    </Link>
  );
}
