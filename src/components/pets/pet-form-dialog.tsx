"use client";

import * as React from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SEXES, SEX_LABEL, SPECIES, SPECIES_LABEL } from "@/lib/constants";
import { PetPhotoPicker } from "@/components/pets/pet-photo-picker";
import { updatePetAction } from "@/server/actions/pets";
import type { ActionResult, FieldErrors } from "@/lib/schemas";

export interface PetFormValues {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  sex: string;
  birthDate: string | null; // yyyy-MM-dd
  neutered: boolean;
  deceased: boolean;
  adopted: boolean;
  adoptedAt: string | null; // yyyy-MM-dd
  color: string | null;
  microchip: string | null;
  notes: string | null;
  photoUrl?: string | null;
}

/** Edición de una mascota (el alta vive en `pet-onboarding.tsx`). Controlable para abrirlo desde un menú. */
export function PetFormDialog({
  pet,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  pet: PetFormValues;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = React.useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = (o: boolean) => {
    setInnerOpen(o);
    onOpenChange?.(o);
  };
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [adopted, setAdopted] = React.useState(pet.adopted);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updatePetAction(pet.id, fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success("Ficha actualizada");
      setOpen(false);
      setErrors({});
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setErrors({}); }}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent side="right" title={`Editar a ${pet.name}`}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre" htmlFor="p-name" error={errors.name?.[0]}>
                <Input id="p-name" name="name" required autoFocus defaultValue={pet.name} aria-invalid={!!errors.name} />
              </Field>
              <Field label="Especie" htmlFor="p-species" error={errors.species?.[0]}>
                <Select id="p-species" name="species" defaultValue={pet.species}>
                  {SPECIES.map((s) => <option key={s} value={s}>{SPECIES_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Raza" htmlFor="p-breed" error={errors.breed?.[0]}>
                <Input id="p-breed" name="breed" placeholder="Ej: Labrador" defaultValue={pet.breed ?? ""} />
              </Field>
              <Field label="Sexo" htmlFor="p-sex" error={errors.sex?.[0]}>
                <Select id="p-sex" name="sex" defaultValue={pet.sex}>
                  {SEXES.map((s) => <option key={s} value={s}>{SEX_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nacimiento" htmlFor="p-birth" error={errors.birthDate?.[0]} hint="Aproximada si no se sabe.">
                <Input id="p-birth" name="birthDate" type="date" defaultValue={pet.birthDate ?? ""} className="tnum" />
              </Field>
              <Field label="Color / pelaje" htmlFor="p-color" error={errors.color?.[0]}>
                <Input id="p-color" name="color" defaultValue={pet.color ?? ""} />
              </Field>
            </div>
            <Field label="Microchip" htmlFor="p-chip" error={errors.microchip?.[0]}>
              <Input id="p-chip" name="microchip" inputMode="numeric" defaultValue={pet.microchip ?? ""} />
            </Field>
            <PetPhotoPicker petId={pet.id} name={pet.name} species={pet.species} photoUrl={pet.photoUrl ?? null} />
            <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" name="neutered" defaultChecked={pet.neutered} className="size-5 rounded accent-brand-700" /> Castrado/a
              </label>
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" name="adopted" checked={adopted} onChange={(e) => setAdopted(e.target.checked)} className="size-5 rounded accent-brand-700" /> Adoptado/a
              </label>
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" name="deceased" defaultChecked={pet.deceased} className="size-5 rounded accent-brand-700" /> Fallecido/a
              </label>
            </div>
            {adopted && (
              <Field label="Fecha de adopción" htmlFor="p-adopted-at" error={errors.adoptedAt?.[0]} hint="Opcional.">
                <Input id="p-adopted-at" name="adoptedAt" type="date" defaultValue={pet.adoptedAt ?? ""} className="tnum" />
              </Field>
            )}
            <Field label="Notas" htmlFor="p-notes" error={errors.notes?.[0]}>
              <Textarea id="p-notes" name="notes" placeholder="Alergias, carácter, alimentación…" defaultValue={pet.notes ?? ""} />
            </Field>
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

export function EditPetButton({ pet }: { pet: PetFormValues }) {
  return (
    <PetFormDialog
      pet={pet}
      trigger={
        <Button variant="secondary" size="sm">
          <Pencil className="size-3.5" aria-hidden strokeWidth={1.75} /> Editar
        </Button>
      }
    />
  );
}

/** Menú ⋯ de la ficha: Editar / Eliminar (con confirmación). */
export function PetActionsMenu({
  pet,
  canDelete,
  deleteAction,
}: {
  pet: PetFormValues;
  canDelete: boolean;
  deleteAction: () => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [edit, setEdit] = React.useState(false);
  const [del, setDel] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownTrigger asChild>
          <Button variant="secondary" size="icon" aria-label="Más acciones" className="size-11">
            <MoreHorizontal className="size-[18px]" aria-hidden strokeWidth={1.75} />
          </Button>
        </DropdownTrigger>
        <DropdownContent>
          <DropdownItem onSelect={() => setEdit(true)}>
            <Pencil aria-hidden strokeWidth={1.75} /> Editar ficha
          </DropdownItem>
          {canDelete && (
            <>
              <DropdownSeparator />
              <DropdownItem danger onSelect={() => setDel(true)}>
                <Trash2 aria-hidden strokeWidth={1.75} /> Eliminar
              </DropdownItem>
            </>
          )}
        </DropdownContent>
      </DropdownMenu>
      <PetFormDialog pet={pet} open={edit} onOpenChange={setEdit} />
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`¿Eliminar a ${pet.name}?`}
        description="Se borra la ficha con todo su historial, pesos y recordatorios. No se puede deshacer."
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await deleteAction();
            if (!res.ok) return void toast.error(res.error);
            toast.success(`${pet.name} fue eliminado/a`);
            setDel(false);
            router.push("/panel/mascotas");
          })
        }
      />
    </>
  );
}
