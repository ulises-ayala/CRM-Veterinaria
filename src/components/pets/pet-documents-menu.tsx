"use client";

import { Bug, ChevronDown, FileText, ScrollText, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";

/** Documentos imprimibles de la mascota; cada uno abre en una pestaña nueva lista para imprimir o guardar como PDF. */
export function PetDocumentsMenu({ petId }: { petId: string }) {
  const base = `/imprimir/mascotas/${petId}`;
  const items = [
    { href: `${base}/ficha`, label: "Ficha clínica", hint: "Datos + historia completa", Icon: ScrollText },
    { href: `${base}/vacunacion`, label: "Certificado de vacunación", hint: "Vacunas, lotes y próximas dosis", Icon: Syringe },
    { href: `${base}/desparasitacion`, label: "Certificado de desparasitación", hint: "Aplicaciones y próximas dosis", Icon: Bug },
  ];
  return (
    <DropdownMenu>
      <DropdownTrigger asChild>
        <Button variant="secondary" size="md">
          <FileText className="size-4" aria-hidden strokeWidth={1.75} /> Documentos <ChevronDown className="size-3.5 text-ink-3" aria-hidden strokeWidth={1.75} />
        </Button>
      </DropdownTrigger>
      <DropdownContent className="min-w-[280px]">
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
  );
}
