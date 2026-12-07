"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { createOwnerAction, updateOwnerAction } from "@/server/actions/owners";
import { LocalityField } from "@/components/owners/locality-field";
import { SegmentPicker, type SegmentOption } from "@/components/owners/segment-picker";
import type { FieldErrors } from "@/lib/schemas";

export interface OwnerFormValues {
  id: string;
  firstName: string;
  lastName: string;
  dni: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  locality: string | null;
  notes: string | null;
  referredByName: string | null;
  referredByClinic: string | null;
  referredByPhone: string | null;
  referredByEmail: string | null;
  segmentIds: string[];
}

export function OwnerFormDialog({ owner, trigger, segments = [], localities = [] }: { owner?: OwnerFormValues; trigger?: React.ReactNode; segments?: SegmentOption[]; localities?: string[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const editing = !!owner;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = editing ? await updateOwnerAction(owner.id, fd) : await createOwnerAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Datos actualizados" : `${res.name} ya está en tu base`, {
        description: editing ? undefined : "Ahora podés agregarle sus mascotas.",
      });
      setOpen(false);
      setErrors({});
      setFormError(null);
      if (!editing) router.push(`/panel/duenos/${res.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setErrors({}); setFormError(null); } }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo dueño
          </Button>
        )}
      </DialogTrigger>
      <DialogContent side="right" title={editing ? "Editar dueño" : "Nuevo dueño"} description={editing ? undefined : "Cargá lo básico; el resto se completa después."}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre" htmlFor="o-first" error={errors.firstName?.[0]}>
                <Input id="o-first" name="firstName" required autoFocus defaultValue={owner?.firstName} aria-invalid={!!errors.firstName} />
              </Field>
              <Field label="Apellido" htmlFor="o-last" error={errors.lastName?.[0]}>
                <Input id="o-last" name="lastName" required defaultValue={owner?.lastName} aria-invalid={!!errors.lastName} />
              </Field>
            </div>
            <Field label="Teléfono / WhatsApp" htmlFor="o-phone" error={errors.phone?.[0]} hint="Se usa para avisar por WhatsApp.">
              <Input id="o-phone" name="phone" type="tel" inputMode="tel" placeholder="+54 9 11 1234-5678" defaultValue={owner?.phone ?? ""} />
            </Field>
            <Field label="Email" htmlFor="o-email" error={errors.email?.[0]}>
              <Input id="o-email" name="email" type="email" placeholder="nombre@correo.com" defaultValue={owner?.email ?? ""} aria-invalid={!!errors.email} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="DNI" htmlFor="o-dni" error={errors.dni?.[0]}>
                <Input id="o-dni" name="dni" inputMode="numeric" defaultValue={owner?.dni ?? ""} />
              </Field>
              <Field label="Dirección" htmlFor="o-address" error={errors.address?.[0]}>
                <Input id="o-address" name="address" defaultValue={owner?.address ?? ""} />
              </Field>
            </div>
            <LocalityField id="o-locality" localities={localities} defaultValue={owner?.locality} error={errors.locality?.[0]} />
            <Field label="Notas" htmlFor="o-notes" error={errors.notes?.[0]}>
              <Textarea id="o-notes" name="notes" placeholder="Ej: prefiere que le escriban por la tarde" defaultValue={owner?.notes ?? ""} />
            </Field>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-2">Segmentos</p>
              <SegmentPicker segments={segments} defaultSelected={owner?.segmentIds ?? []} />
            </div>
            <fieldset className="space-y-3 rounded-card border border-line p-4">
              <legend className="px-1.5 text-[13px] font-semibold text-ink-2">Derivado por <span className="font-normal text-ink-3">(colega que lo recomendó)</span></legend>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Profesional" htmlFor="o-ref-name" error={errors.referredByName?.[0]}>
                  <Input id="o-ref-name" name="referredByName" placeholder="Dra. Gómez" defaultValue={owner?.referredByName ?? ""} />
                </Field>
                <Field label="Clínica" htmlFor="o-ref-clinic" error={errors.referredByClinic?.[0]}>
                  <Input id="o-ref-clinic" name="referredByClinic" placeholder="Vet del Sur" defaultValue={owner?.referredByClinic ?? ""} />
                </Field>
                <Field label="Teléfono" htmlFor="o-ref-phone" error={errors.referredByPhone?.[0]}>
                  <Input id="o-ref-phone" name="referredByPhone" type="tel" inputMode="tel" defaultValue={owner?.referredByPhone ?? ""} />
                </Field>
                <Field label="Email" htmlFor="o-ref-email" error={errors.referredByEmail?.[0]}>
                  <Input id="o-ref-email" name="referredByEmail" type="email" defaultValue={owner?.referredByEmail ?? ""} aria-invalid={!!errors.referredByEmail} />
                </Field>
              </div>
            </fieldset>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>{editing ? "Guardar cambios" : "Crear dueño"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditOwnerButton({ owner, segments, localities }: { owner: OwnerFormValues; segments: SegmentOption[]; localities: string[] }) {
  return (
    <OwnerFormDialog
      owner={owner}
      segments={segments}
      localities={localities}
      trigger={
        <Button variant="secondary" size="sm">
          <Pencil className="size-3.5" aria-hidden strokeWidth={1.75} /> Editar
        </Button>
      }
    />
  );
}
