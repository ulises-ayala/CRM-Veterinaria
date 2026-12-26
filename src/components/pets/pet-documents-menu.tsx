"use client";

import * as React from "react";
import { Bug, ChevronDown, FileSignature, FileText, Pill, ScrollText, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import type { PetDocumentKind } from "@/lib/pet-documents";
import { NewDocumentDialog, type NewDocumentContext } from "./new-document-dialog";

/** Documentos de la mascota: emitir recetas y consentimientos, y abrir los imprimibles en una pestaña nueva. */
export function PetDocumentsMenu({ ctx, canPrescribe }: { ctx: NewDocumentContext; canPrescribe: boolean }) {
  const [creating, setCreating] = React.useState<PetDocumentKind | null>(null);
  const base = `/imprimir/mascotas/${ctx.petId}`;
  const items = [
    { href: `${base}/ficha`, label: "Ficha clínica", hint: "Datos + historia completa", Icon: ScrollText },
    { href: `${base}/vacunacion`, label: "Certificado de vacunación", hint: "Vacunas, lotes y próximas dosis", Icon: Syringe },
    { href: `${base}/desparasitacion`, label: "Certificado de desparasitación", hint: "Aplicaciones y próximas dosis", Icon: Bug },
  ];
  return (
    <>
    <DropdownMenu>
      <DropdownTrigger asChild>
        <Button variant="secondary" size="md">
          <FileText className="size-4" aria-hidden strokeWidth={1.75} /> Documentos <ChevronDown className="size-3.5 text-ink-3" aria-hidden strokeWidth={1.75} />
        </Button>
      </DropdownTrigger>
      <DropdownContent className="min-w-[280px]">
        {canPrescribe && <DropdownItem onSelect={() => setCreating("PRESCRIPTION")}><Pill aria-hidden /> Nueva receta</DropdownItem>}
        <DropdownItem onSelect={() => setCreating("CONSENT")}><FileSignature aria-hidden /> Nuevo consentimiento</DropdownItem>
        <DropdownSeparator />
        {items.map(({ href, label, hint, Icon }) => (
          <DropdownItem key={href} asChild>
            <a href={href} target="_blank" rel="noopener noreferrer" className="!items-start">
              <Icon aria-hidden className="mt-0.5" />
              <span>
                <span className="block">{label}</span>
                <span className="block text-xs font-normal text-ink-3">{hint}</span>
              </span>
            </a>
          </DropdownItem>
        ))}
      </DropdownContent>
    </DropdownMenu>
    <NewDocumentDialog kind={creating} onClose={() => setCreating(null)} ctx={ctx} />
    </>
  );
}
