"use client";

import Link from "next/link";
import { ChevronLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Barra superior de las páginas imprimibles. No sale en el papel. */
export function PrintToolbar({ backHref, backLabel, title }: { backHref: string; backLabel: string; title: string }) {
  return (
    <div className="print:hidden sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-ink-3 transition-colors hover:text-ink">
            <ChevronLeft className="size-4" aria-hidden /> {backLabel}
          </Link>
          <span aria-hidden className="h-4 w-px bg-line" />
          <p className="truncate text-sm font-semibold">{title}</p>
        </div>
        <Button onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden /> Imprimir / Guardar como PDF
        </Button>
      </div>
    </div>
  );
}
