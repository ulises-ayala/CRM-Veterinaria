"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SearchSelect, type SearchOption } from "@/components/ui/search-select";
import { SEXES, SEX_LABEL, SPECIES, SPECIES_LABEL } from "@/lib/constants";
import { createPetAction, updatePetAction } from "@/server/actions/pets";
import type { FieldErrors } from "@/lib/schemas";

export interface PetFormValues {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  sex: string;
  birthDate: string | null; // yyyy-MM-dd
  neutered: boolean;
  deceased: boolean;
  color: string | null;
  microchip: string | null;
  notes: string | null;
}

export function PetFormDialog({
  pet,
  owners,
  defaultOwnerId,
  trigger,
}: {
  pet?: PetFormValues;
  /** Solo en alta: opciones de dueño. */
  owners?: SearchOption[];
  defaultOwnerId?: string;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const editing = !!pet;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = editing ? await updatePetAction(pet.id, fd) : await createPetAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Ficha actualizada" : `${res.name} ya tiene su ficha`, {
        description: editing ? undefined : "Registrá su primera vacuna o consulta cuando quieras.",
      });
      setOpen(false);
      setErrors({});
      if (!editing) router.push(`/panel/mascotas/${res.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setErrors({}); }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="size-4" aria-hidden /> Nueva mascota
          </Button>
        )}
      </DialogTrigger>
      <DialogContent side="right" title={editing ? `Editar a ${pet.name}` : "Nueva mascota"} description={editing ? undefined : "Los datos básicos alcanzan para empezar."}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {!editing && owners && (
              <Field label="Dueño o dueña" htmlFor="p-owner" error={errors.ownerId?.[0]}>
                <SearchSelect id="p-owner" name="ownerId" options={owners} defaultValue={defaultOwnerId} placeholder="Buscar dueño…" invalid={!!errors.ownerId} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre" htmlFor="p-name" error={errors.name?.[0]}>
                <Input id="p-name" name="name" required autoFocus={editing || !!defaultOwnerId} defaultValue={pet?.name} aria-invalid={!!errors.name} />
              </Field>
              <Field label="Especie" htmlFor="p-species" error={errors.species?.[0]}>
                <Select id="p-species" name="species" defaultValue={pet?.species ?? "DOG"}>
                  {SPECIES.map((s) => <option key={s} value={s}>{SPECIES_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Raza" htmlFor="p-breed" error={errors.breed?.[0]}>
                <Input id="p-breed" name="breed" placeholder="Ej: Labrador" defaultValue={pet?.breed ?? ""} />
              </Field>
              <Field label="Sexo" htmlFor="p-sex" error={errors.sex?.[0]}>
                <Select id="p-sex" name="sex" defaultValue={pet?.sex ?? "MALE"}>
                  {SEXES.map((s) => <option key={s} value={s}>{SEX_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nacimiento" htmlFor="p-birth" error={errors.birthDate?.[0]} hint="Aproximada si no se sabe.">
                <Input id="p-birth" name="birthDate" type="date" defaultValue={pet?.birthDate ?? ""} />
              </Field>
              <Field label="Color / pelaje" htmlFor="p-color" error={errors.color?.[0]}>
                <Input id="p-color" name="color" defaultValue={pet?.color ?? ""} />
              </Field>
            </div>
            <Field label="Microchip" htmlFor="p-chip" error={errors.microchip?.[0]}>
              <Input id="p-chip" name="microchip" inputMode="numeric" defaultValue={pet?.microchip ?? ""} />
            </Field>
            <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" name="neutered" defaultChecked={pet?.neutered} className="size-[18px] rounded" /> Castrado/a
              </label>
              {editing && (
                <label className="flex items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" name="deceased" defaultChecked={pet?.deceased} className="size-[18px] rounded" /> Fallecido/a
                </label>
              )}
            </div>
            <Field label="Notas" htmlFor="p-notes" error={errors.notes?.[0]}>
              <Textarea id="p-notes" name="notes" placeholder="Alergias, carácter, alimentación…" defaultValue={pet?.notes ?? ""} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>{editing ? "Guardar cambios" : "Crear mascota"}</Button>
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
          <Pencil className="size-3.5" aria-hidden /> Editar
        </Button>
      }
    />
  );
}
