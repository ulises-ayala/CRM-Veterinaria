"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightLeft, History, Plus, Star, X } from "lucide-react";
import { TransferPetDialog } from "@/components/pets/transfer-pet-dialog";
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

export interface TransferRow {
  id: string;
  dateLabel: string;
  from: string | null;
  to: string;
  kept: boolean;
  note: string | null;
}

export function PetOwnersCard({
  petId,
  petName,
  owners,
  candidates,
  transferCandidates,
  transfers = [],
}: {
  petId: string;
  petName: string;
  owners: PetOwnerRow[];
  candidates: SearchOption[];
  /** Todos los dueños salvo el principal actual (un co-dueño se puede ascender). */
  transferCandidates: SearchOption[];
  transfers?: TransferRow[];
}) {
  const [open, setOpen] = React.useState(false);
  const [transfer, setTransfer] = React.useState(false);
  const primary = owners.find((o) => o.isPrimary) ?? owners[0];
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
                <Star className="size-3.5" strokeWidth={1.75} />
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
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 -ml-2 flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <Plus className="size-3.5" aria-hidden strokeWidth={1.75} /> Agregar dueño
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setTransfer(true)}>
          <ArrowRightLeft className="size-3.5" aria-hidden strokeWidth={1.75} /> Transferir mascota
        </Button>
      </div>

      {transfers.length > 0 && (
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-1 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
            <History className="size-3.5" aria-hidden strokeWidth={1.75} /> Historial de transferencias ({transfers.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {transfers.map((t) => (
              <li key={t.id} className="text-[13px] leading-snug text-ink-2">
                <span className="tnum font-medium text-ink">{t.dateLabel}</span> · {t.from ? <>de {t.from} a {t.to}</> : <>a {t.to}</>}
                {t.kept && <span className="text-ink-3"> (el anterior siguió como co-dueño)</span>}
                {t.note && <span className="block text-ink-3">{t.note}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <TransferPetDialog
        petId={petId}
        petName={petName}
        currentOwnerName={primary?.name ?? null}
        candidates={transferCandidates}
        open={transfer}
        onOpenChange={setTransfer}
      />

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
