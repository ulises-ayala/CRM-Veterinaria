"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Barra flotante de las páginas imprimibles (píldora de vidrio). No sale en el papel. */
export function PrintToolbar({ backHref, backLabel, title }: { backHref: string; backLabel: string; title: string }) {
  return (
    <div className="print:hidden sticky top-0 z-20 px-3 pt-3 sm:pt-4">
      <div className="glass-strong mx-auto flex max-w-[210mm] items-center gap-2 rounded-full p-1.5 shadow-pop">
        <Link
          href={backHref}
          className="pill-white inline-flex h-10 min-w-0 shrink items-center gap-1.5 rounded-full pl-3 pr-4 text-sm font-medium text-ink transition-colors hover:bg-white"
        >
          <ArrowLeft className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="truncate">{backLabel}</span>
        </Link>
        <p className="hidden min-w-0 flex-1 truncate px-2 text-sm font-medium text-ink-2 sm:block">{title}</p>
        <Button onClick={() => window.print()} className="ml-auto">
          <Printer className="size-4" strokeWidth={1.75} aria-hidden />
          <span>
            Imprimir<span className="hidden sm:inline"> / Guardar como PDF</span>
          </span>
        </Button>
      </div>
    </div>
  );
}
