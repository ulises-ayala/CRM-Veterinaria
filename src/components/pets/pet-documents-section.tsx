"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileSignature, Pill, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { Section } from "@/components/ui/section";
import { deletePetDocumentAction } from "@/server/actions/pet-documents";
import { PET_DOCUMENT_LABEL, type PetDocumentKind } from "@/lib/pet-documents";
import { NewDocumentDialog, type NewDocumentContext } from "./new-document-dialog";

export interface PetDocumentRow {
  id: string;
  kind: PetDocumentKind;
  title: string;
  dateLabel: string;
  staffName: string;
}

const ICON = { PRESCRIPTION: Pill, CONSENT: FileSignature };
const VISIBLE = 5;

/** Recetas y consentimientos de la mascota: alta, reimpresión y borrado. */
export function PetDocumentsSection({ rows, ctx, canPrescribe, canDelete }: { rows: PetDocumentRow[]; ctx: NewDocumentContext; canPrescribe: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState<PetDocumentKind | null>(null);
  const [removing, setRemoving] = React.useState<PetDocumentRow | null>(null);
  const [all, setAll] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const shown = all ? rows : rows.slice(0, VISIBLE);

  return (
    <Section
      className="glass rise rounded-card p-5 sm:p-6"
      title="Recetas y consentimientos"
      action={
        <DropdownMenu>
          <DropdownTrigger asChild>
            <Button variant="secondary" size="sm" className="max-sm:h-10 max-sm:px-4"><FilePlus2 className="size-3.5" strokeWidth={1.75} aria-hidden /> Nuevo</Button>
          </DropdownTrigger>
          <DropdownContent>
            {canPrescribe && <DropdownItem onSelect={() => setCreating("PRESCRIPTION")}><Pill strokeWidth={1.75} aria-hidden /> Receta</DropdownItem>}
            <DropdownItem onSelect={() => setCreating("CONSENT")}><FileSignature strokeWidth={1.75} aria-hidden /> Consentimiento</DropdownItem>
          </DropdownContent>
        </DropdownMenu>
      }
    >
      {rows.length === 0 ? (
        <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
          <Pill className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Las recetas y los consentimientos de {ctx.petName} quedan acá para volver a imprimirlos.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((d) => {
            const Icon = ICON[d.kind];
            return (
              <li key={d.id} className="flex items-center gap-1 py-1">
                <a href={`/imprimir/documentos/${d.id}`} target="_blank" rel="noopener noreferrer" className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-2 transition-colors [@media(hover:hover)]:hover:bg-sunken">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800"><Icon className="size-[18px]" strokeWidth={1.75} aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{d.title}</span>
                    <span className="tnum block truncate text-[13px] text-ink-3">{PET_DOCUMENT_LABEL[d.kind]} · {d.dateLabel} · {d.staffName}</span>
                  </span>
                </a>
                {canDelete && (
                  <Button variant="ghost" size="icon" aria-label={`Eliminar ${PET_DOCUMENT_LABEL[d.kind].toLowerCase()} del ${d.dateLabel}`} onClick={() => setRemoving(d)}>
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > VISIBLE && !all && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>Ver los {rows.length}</Button>
      )}

      <NewDocumentDialog kind={creating} onClose={() => setCreating(null)} ctx={ctx} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing?.kind === "PRESCRIPTION" ? "¿Eliminar la receta?" : "¿Eliminar el consentimiento?"}
        description="Se borra de la ficha y no se puede recuperar."
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!removing) return;
            const res = await deletePetDocumentAction(removing.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Documento eliminado");
            setRemoving(null);
            router.refresh();
          })
        }
      />
    </Section>
  );
}
