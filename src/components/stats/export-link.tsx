"use client";

import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { buttonClass } from "@/components/ui/button";

/** Descarga un CSV generado en el servidor (con los mismos filtros). Avisa con un toast al empezar. */
export function ExportLink({ href, label = "Exportar CSV", disabled }: { href: string; label?: string; disabled?: boolean }) {
  if (disabled) {
    return (
      <span aria-disabled className={buttonClass("secondary", "sm", "pointer-events-none opacity-50 max-sm:h-10")}>
        <Download className="size-3.5" aria-hidden strokeWidth={1.75} /> {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      download
      onClick={() => toast.success("Descargando el CSV", { description: "Se abre en Excel con los acentos y los números bien." })}
      className={buttonClass("secondary", "sm", "max-sm:h-10")}
    >
      <Download className="size-3.5" aria-hidden strokeWidth={1.75} /> {label}
    </a>
  );
}

export function PrintLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "max-sm:h-10")}>
      <Printer className="size-3.5" aria-hidden strokeWidth={1.75} /> Versión para imprimir
    </a>
  );
}
