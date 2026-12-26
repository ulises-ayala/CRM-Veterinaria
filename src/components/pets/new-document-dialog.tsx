"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogBody, DialogClose, DialogFooter, Dialog, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { createConsentAction, createPrescriptionAction } from "@/server/actions/pet-documents";
import { CONSENT_TEMPLATES, PRESCRIPTION_ITEMS_MAX, type PetDocumentKind } from "@/lib/pet-documents";
import type { ActionResult, FieldErrors } from "@/lib/schemas";

export interface NewDocumentContext {
  petId: string;
  petName: string;
  today: string;
  /** Profesionales que pueden firmar (ADMIN y VET). */
  staff: Array<{ id: string; name: string }>;
  currentStaffId: string;
  owners: Array<{ id: string; name: string }>;
}

type FormProps = { ctx: NewDocumentContext };

/** Crea el documento y abre su versión para imprimir. */
function useSubmit(action: (input: unknown) => Promise<ActionResult<{ id: string }>>) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const submit = (input: unknown) =>
    startTransition(async () => {
      const res = await action(input);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success("Guardado en la ficha");
      router.push(`/imprimir/documentos/${res.id}`);
    });
  return { pending, errors, submit };
}

function DateAndStaff({ ctx, errors }: FormProps & { errors: FieldErrors }) {
  const mine = ctx.staff.some((s) => s.id === ctx.currentStaffId);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1.4fr]">
      <Field label="Fecha" htmlFor="nd-date" error={errors.date?.[0]}>
        <Input id="nd-date" name="date" type="date" required defaultValue={ctx.today} max={ctx.today} />
      </Field>
      <Field label="Profesional que firma" htmlFor="nd-staff" error={errors.staffUserId?.[0]}>
        <Select id="nd-staff" name="staffUserId" required defaultValue={mine ? ctx.currentStaffId : ctx.staff[0]?.id}>
          {ctx.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
    </div>
  );
}

function Footer({ pending }: { pending: boolean }) {
  return (
    <DialogFooter>
      <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
      <Button type="submit" loading={pending}>Guardar e imprimir</Button>
    </DialogFooter>
  );
}

function PrescriptionForm({ ctx }: FormProps) {
  const { pending, errors, submit } = useSubmit(createPrescriptionAction);
  const [rows, setRows] = React.useState([0]);
  const next = React.useRef(1);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "");
    submit({
      petId: ctx.petId,
      date: get("date"),
      staffUserId: get("staffUserId"),
      diagnosis: get("diagnosis"),
      notes: get("notes"),
      items: rows.map((r) => ({ drug: get(`drug-${r}`), quantity: get(`quantity-${r}`), directions: get(`directions-${r}`) })),
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-4">
        <DateAndStaff ctx={ctx} errors={errors} />
        <Field label="Diagnóstico (opcional)" htmlFor="nd-diagnosis" error={errors.diagnosis?.[0]}>
          <Input id="nd-diagnosis" name="diagnosis" maxLength={300} />
        </Field>
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r}>
              <fieldset className="rounded-[20px] border border-line p-4">
                <div className="mb-3 flex h-8 items-center justify-between">
                  <legend className="float-left text-sm font-semibold">Medicamento {rows.length > 1 ? i + 1 : ""}</legend>
                  {rows.length > 1 && (
                    <Button variant="ghost" size="icon" aria-label={`Quitar medicamento ${i + 1}`} onClick={() => setRows(rows.filter((x) => x !== r))}>
                      <X className="size-4" strokeWidth={1.75} aria-hidden />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.7fr_1fr]">
                  <Field label="Nombre y presentación" htmlFor={`nd-drug-${r}`}>
                    <Input id={`nd-drug-${r}`} name={`drug-${r}`} required maxLength={160} placeholder="Ej: Amoxicilina 250 mg, comprimidos" autoFocus={r > 0} />
                  </Field>
                  <Field label="Cantidad" htmlFor={`nd-quantity-${r}`}>
                    <Input id={`nd-quantity-${r}`} name={`quantity-${r}`} maxLength={80} placeholder="Ej: 1 caja" />
                  </Field>
                  <Field label="Cómo se administra" htmlFor={`nd-directions-${r}`} className="sm:col-span-2">
                    <Textarea id={`nd-directions-${r}`} name={`directions-${r}`} required maxLength={400} rows={2} placeholder="Dosis, vía, cada cuántas horas y por cuántos días" />
                  </Field>
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
        {errors.items && <p role="alert" className="text-[13px] text-danger-ink">{errors.items[0]}</p>}
        {rows.length < PRESCRIPTION_ITEMS_MAX && (
          <Button variant="secondary" size="sm" onClick={() => setRows([...rows, next.current++])}>
            <Plus className="size-3.5" strokeWidth={1.75} aria-hidden /> Agregar otro medicamento
          </Button>
        )}
        <Field label="Observaciones (opcional)" htmlFor="nd-notes" error={errors.notes?.[0]}>
          <Textarea id="nd-notes" name="notes" maxLength={1000} rows={2} placeholder="Ej: Volver a control en 7 días" />
        </Field>
      </DialogBody>
      <Footer pending={pending} />
    </form>
  );
}

function ConsentForm({ ctx }: FormProps) {
  const { pending, errors, submit } = useSubmit(createConsentAction);
  const [template, setTemplate] = React.useState<(typeof CONSENT_TEMPLATES)[number]>(CONSENT_TEMPLATES[0]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({ petId: ctx.petId, ...Object.fromEntries(new FormData(e.currentTarget)) });
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <DialogBody className="space-y-4">
        <Field label="Modelo" htmlFor="nd-template" hint="Carga un texto base que podés cambiar.">
          <Select id="nd-template" value={template.id} onChange={(e) => setTemplate(CONSENT_TEMPLATES.find((t) => t.id === e.target.value) ?? CONSENT_TEMPLATES[0])}>
            {CONSENT_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </Field>
        <DateAndStaff ctx={ctx} errors={errors} />
        <Field label="Persona que autoriza" htmlFor="nd-owner" error={errors.ownerId?.[0]}>
          <Select id="nd-owner" name="ownerId" defaultValue={ctx.owners[0]?.id ?? ""}>
            {ctx.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            <option value="">Otra persona (completa a mano)</option>
          </Select>
        </Field>
        {/* `key`: al cambiar de modelo, los dos campos arrancan de nuevo con su texto */}
        <Field label="Procedimiento" htmlFor="nd-title" error={errors.title?.[0]}>
          <Input key={template.id} id="nd-title" name="title" required minLength={3} maxLength={160} defaultValue={template.title} />
        </Field>
        <Field label="Texto que se firma" htmlFor="nd-body" error={errors.body?.[0]}>
          <Textarea key={template.id} id="nd-body" name="body" required minLength={20} maxLength={6000} rows={13} defaultValue={template.body} />
        </Field>
      </DialogBody>
      <Footer pending={pending} />
    </form>
  );
}

/** Alta de receta o consentimiento; `kind` en null = cerrado. */
export function NewDocumentDialog({ kind, onClose, ctx }: { kind: PetDocumentKind | null; onClose: () => void; ctx: NewDocumentContext }) {
  const prescription = kind === "PRESCRIPTION";
  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent title={prescription ? "Nueva receta" : "Nuevo consentimiento"} description={`Para ${ctx.petName}. Se guarda en su ficha.`}>
        {kind && (prescription ? <PrescriptionForm ctx={ctx} /> : <ConsentForm ctx={ctx} />)}
      </SheetContent>
    </Dialog>
  );
}
