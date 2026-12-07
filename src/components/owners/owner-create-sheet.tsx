"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, PawPrint, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogFooter, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { LocalityField } from "@/components/owners/locality-field";
import { PetOnboardingSheet, type NewOwnerDraft } from "@/components/pets/pet-onboarding";
import { createOwnerAction } from "@/server/actions/owners";
import { newOwnerSchema } from "@/lib/onboarding-schemas";
import type { FieldErrors } from "@/lib/schemas";
import type { PlanItem } from "@/server/services/onboarding";

/**
 * Alta de dueño en hoja lateral. Con "Agregar su primera mascota" continúa en el alta guiada
 * (pasos 2 y 3) y el dueño se crea junto con la mascota, en una sola transacción.
 */
export function NewOwnerLauncher({
  plan,
  today,
  autoOpen,
  localities = [],
  label = "Nuevo dueño",
  variant = "primary",
}: {
  plan: PlanItem[];
  today: string;
  autoOpen?: boolean;
  /** Barrios ya cargados, para sugerir. */
  localities?: string[];
  label?: string;
  variant?: "primary" | "secondary" | "night";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wantsOpen = !!autoOpen && params.get("nuevo") === "1";
  const [open, setOpen] = React.useState(wantsOpen);
  const [petDraft, setPetDraft] = React.useState<NewOwnerDraft | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [withPet, setWithPet] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [confirm, setConfirm] = React.useState(false);
  const dirty = React.useRef(false);

  React.useEffect(() => {
    if (wantsOpen) setOpen(true);
  }, [wantsOpen]);

  function reset() {
    setErrors({});
    setFormError(null);
    setWithPet(false);
    dirty.current = false;
  }

  function change(o: boolean) {
    setOpen(o);
    if (!o) {
      reset();
      if (params.get("nuevo")) {
        const next = new URLSearchParams(params.toString());
        next.delete("nuevo");
        router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
      }
    }
  }

  function requestClose() {
    if (dirty.current) setConfirm(true);
    else change(false);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (withPet) {
      const draft = Object.fromEntries(
        ["firstName", "lastName", "phone", "email", "dni", "address", "locality", "notes"].map((k) => [k, String(fd.get(k) ?? "")]),
      );
      const r = newOwnerSchema.safeParse(draft);
      if (!r.success) {
        const fe: FieldErrors = {};
        for (const i of r.error.issues) fe[String(i.path[0])] = [i.message];
        setErrors(fe);
        return;
      }
      setPetDraft(draft as unknown as NewOwnerDraft);
      change(false);
      return;
    }
    startTransition(async () => {
      const res = await createOwnerAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`${res.name} ya está en tu base`, { description: "Ahora podés agregarle sus mascotas." });
      dirty.current = false;
      change(false);
      router.push(`/panel/duenos/${res.id}`);
    });
  }

  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden strokeWidth={1.75} /> {label}
      </Button>

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : requestClose())}>
        <SheetContent title="Nuevo dueño" description="Cargá lo básico; el resto se completa después.">
          <form onSubmit={onSubmit} noValidate onInput={() => (dirty.current = true)} className="flex min-h-0 flex-1 flex-col">
            <DialogBody className="space-y-4 pb-4">
              {formError && (
                <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nombre" htmlFor="no-first" error={errors.firstName?.[0]}>
                  <Input id="no-first" name="firstName" autoFocus autoComplete="off" aria-invalid={!!errors.firstName} />
                </Field>
                <Field label="Apellido" htmlFor="no-last" error={errors.lastName?.[0]}>
                  <Input id="no-last" name="lastName" autoComplete="off" aria-invalid={!!errors.lastName} />
                </Field>
              </div>
              <Field label="Teléfono / WhatsApp" htmlFor="no-phone" error={errors.phone?.[0]} hint="Se usa para avisar por WhatsApp.">
                <Input id="no-phone" name="phone" type="tel" inputMode="tel" placeholder="+54 9 11 1234-5678" autoComplete="off" aria-invalid={!!errors.phone} />
              </Field>
              <Field label="Email" htmlFor="no-email" error={errors.email?.[0]} hint="Con el email puede entrar al portal.">
                <Input id="no-email" name="email" type="email" spellCheck={false} placeholder="nombre@correo.com" autoComplete="off" aria-invalid={!!errors.email} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="DNI" htmlFor="no-dni" error={errors.dni?.[0]}>
                  <Input id="no-dni" name="dni" inputMode="numeric" autoComplete="off" className="tnum" />
                </Field>
                <Field label="Dirección" htmlFor="no-address" error={errors.address?.[0]}>
                  <Input id="no-address" name="address" autoComplete="off" />
                </Field>
              </div>
              <LocalityField id="no-locality" localities={localities} error={errors.locality?.[0]} />
              <Field label="Notas" htmlFor="no-notes" error={errors.notes?.[0]}>
                <Textarea id="no-notes" name="notes" placeholder="Ej: prefiere que le escriban por la tarde" />
              </Field>

              <label className="flex cursor-pointer items-start gap-3 rounded-card glass px-4 py-3.5 transition-colors hover:border-line-strong">
                <input type="checkbox" checked={withPet} onChange={(e) => setWithPet(e.target.checked)} className="mt-0.5 size-5 shrink-0 rounded accent-brand-700" />
                <span>
                  <span className="flex items-center gap-2 text-[15px] font-semibold">
                    <PawPrint className="size-4 text-ink-3" aria-hidden strokeWidth={1.75} /> Agregar su primera mascota
                  </span>
                  <span className="mt-0.5 block text-[13px] text-ink-3">Seguimos con los datos y las vacunas de su mascota. Para avisarle necesitamos su teléfono.</span>
                </span>
              </label>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={requestClose}>
                Cancelar
              </Button>
              <Button type="submit" loading={pending}>
                {withPet ? (
                  <>
                    Continuar con la mascota <ArrowRight className="size-4" aria-hidden strokeWidth={1.75} />
                  </>
                ) : (
                  "Crear dueño"
                )}
              </Button>
            </DialogFooter>
          </form>
        </SheetContent>
      </Dialog>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Salir sin guardar?"
        description="Ya cargaste datos de este dueño. Si salís ahora se pierden."
        confirmLabel="Salir y descartar"
        danger
        onConfirm={() => {
          setConfirm(false);
          change(false);
        }}
      />

      {petDraft && (
        <PetOnboardingSheet
          open
          onOpenChange={(o) => {
            if (!o) setPetDraft(null);
          }}
          plan={plan}
          today={today}
          newOwnerDraft={petDraft}
        />
      )}
    </>
  );
}
