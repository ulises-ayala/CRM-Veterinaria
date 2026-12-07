"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SearchSelect, type SearchOption } from "@/components/ui/search-select";
import { transferPetAction } from "@/server/actions/pets";
import type { FieldErrors } from "@/lib/schemas";

/** Transferir la mascota a otro dueño (existente o nuevo). La historia clínica se queda con la mascota. */
export function TransferPetDialog({
  petId,
  petName,
  currentOwnerName,
  candidates,
  open,
  onOpenChange,
}: {
  petId: string;
  petName: string;
  currentOwnerName: string | null;
  candidates: SearchOption[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"existing" | "new">("existing");
  const [keep, setKeep] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("mode", mode);
    fd.set("keepPrevious", keep ? "true" : "false");
    startTransition(async () => {
      const res = await transferPetAction(petId, fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(`${petName} ahora es de ${res.ownerName}`, {
        description: keep && currentOwnerName ? `${currentOwnerName} sigue como co-dueño/a. La historia clínica se conserva.` : "La historia clínica se conserva.",
      });
      onOpenChange(false);
      setErrors({});
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setErrors({}); }}>
      <DialogContent title={`Transferir a ${petName}`} description="Pasa la mascota a otra persona. Su historia clínica, vacunas y recordatorios se mantienen." side="right">
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-5">
            <Segmented
              label="Nuevo dueño"
              value={mode}
              onChange={setMode}
              options={[
                { value: "existing", label: "Dueño existente" },
                { value: "new", label: "Dueño nuevo" },
              ]}
            />
            {mode === "existing" ? (
              <Field label="Nuevo dueño o dueña" htmlFor="tr-owner" error={errors.ownerId?.[0]}>
                <SearchSelect id="tr-owner" name="ownerId" options={candidates} placeholder="Buscar dueño…" invalid={!!errors.ownerId} />
              </Field>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nombre" htmlFor="tr-first" error={errors.firstName?.[0]}>
                    <Input id="tr-first" name="firstName" autoComplete="off" aria-invalid={!!errors.firstName} />
                  </Field>
                  <Field label="Apellido" htmlFor="tr-last" error={errors.lastName?.[0]}>
                    <Input id="tr-last" name="lastName" autoComplete="off" aria-invalid={!!errors.lastName} />
                  </Field>
                </div>
                <Field label="Teléfono / WhatsApp" htmlFor="tr-phone" error={errors.phone?.[0]}>
                  <Input id="tr-phone" name="phone" type="tel" inputMode="tel" placeholder="+54 9 11 1234-5678" aria-invalid={!!errors.phone} />
                </Field>
                <Field label="Email" htmlFor="tr-email" error={errors.email?.[0]} hint="Opcional. Le sirve para entrar al portal.">
                  <Input id="tr-email" name="email" type="email" aria-invalid={!!errors.email} />
                </Field>
              </div>
            )}

            {currentOwnerName && (
              <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line bg-sunken/50 p-3.5 text-sm">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="mt-0.5 size-5 shrink-0 rounded accent-brand-700" />
                <span>
                  <span className="font-medium">Dejar a {currentOwnerName} como co-dueño/a</span>
                  <span className="mt-0.5 block text-[13px] text-ink-3">
                    {keep ? "Va a seguir viendo a la mascota en su portal." : `Si lo dejás sin marcar, se le quita el vínculo a ${currentOwnerName}.`}
                  </span>
                </span>
              </label>
            )}

            <Field label="Nota" htmlFor="tr-note" hint="Opcional. Queda en el historial de transferencias.">
              <Input id="tr-note" name="note" maxLength={300} placeholder="Ej: la adoptó un familiar" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>
              <ArrowRightLeft className="size-4" aria-hidden strokeWidth={1.75} /> Transferir
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
