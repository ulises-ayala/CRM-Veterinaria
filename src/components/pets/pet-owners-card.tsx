"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/ui/avatar";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SearchSelect, type SearchOption } from "@/components/ui/search-select";
import { addPetOwnerAction, removePetOwnerAction, setPrimaryOwnerAction } from "@/server/actions/pets";

export interface PetOwnerRow {
  id: string;
  name: string;
  phone: string | null;
  isPrimary: boolean;
}

export function PetOwnersCard({ petId, petName, owners, candidates }: { petId: string; petName: string; owners: PetOwnerRow[]; candidates: SearchOption[] }) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await addPetOwnerAction(petId, fd);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.name} ahora también es dueño/a de ${petName}`);
      setOpen(false);
    });
  }

  return (
    <>
      <ul className="space-y-1">
        {owners.map((o) => (
          <li key={o.id} className="group -mx-2 flex items-center gap-3 rounded-[0.7rem] px-2 py-2 transition-colors hover:bg-sunken/70">
            <PersonAvatar name={o.name} size="sm" />
            <div className="min-w-0 flex-1">
              <Link href={`/panel/duenos/${o.id}`} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">{o.name}</Link>
              <p className="truncate text-xs text-ink-3">{o.isPrimary ? "Dueño principal" : "Co-dueño"}{o.phone ? ` · ${o.phone}` : ""}</p>
            </div>
            {!o.isPrimary && (
              <button
                type="button"
                title="Hacer principal"
                aria-label={`Hacer principal a ${o.name}`}
                disabled={pending}
                onClick={() => startTransition(async () => {
                  const res = await setPrimaryOwnerAction(petId, o.id);
                  if (res.ok) toast.success(`${o.name} es ahora el dueño principal`);
                  else toast.error(res.error);
                })}
                className="grid size-7 place-items-center rounded-full text-ink-3 opacity-0 transition-[opacity,background-color] hover:bg-surface hover:text-brand-700 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <Star className="size-3.5" />
              </button>
            )}
            {owners.length > 1 && (
              <button
                type="button"
                title="Quitar"
                aria-label={`Quitar a ${o.name}`}
                disabled={pending}
                onClick={() => startTransition(async () => {
                  const res = await removePetOwnerAction(petId, o.id);
                  if (res.ok) toast.success(`${o.name} ya no figura como dueño/a`);
                  else toast.error(res.error);
                })}
                className="grid size-7 place-items-center rounded-full text-ink-3 opacity-0 transition-[opacity,background-color] hover:bg-danger-soft hover:text-danger-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="mt-2 -ml-2" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" aria-hidden /> Agregar dueño
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Agregar otro dueño" description={`Para ${petName}. Pueden ser varias personas de la misma familia.`} className="max-w-[440px]">
          <form onSubmit={add}>
            <DialogBody className="min-h-[320px]">
              <Field label="Dueño o dueña" htmlFor="po-owner">
                <SearchSelect id="po-owner" name="ownerId" options={candidates} placeholder="Buscar dueño…" />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
              <Button type="submit" loading={pending}>Agregar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
