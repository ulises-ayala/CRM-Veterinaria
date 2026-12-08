"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";

/**
 * Copia un valor al portapapeles con feedback inline ("Copiado") y toast.
 * Un `value` que empieza con "/" es una ruta de la app: se copia con el origen (https://…/c/san-roque).
 */
export function CopyButton({
  value,
  what = "Enlace",
  variant = "secondary",
}: {
  value: string;
  /** Qué se copia, para el aviso y el lector de pantalla ("Email", "Contraseña", "Enlace"). */
  what?: string;
  variant?: "secondary" | "ghost";
}) {
  const [done, setDone] = React.useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value.startsWith("/") ? `${window.location.origin}${value}` : value);
      setDone(true);
      toast.success(`${what}: copiado`);
      setTimeout(() => setDone(false), 1800);
    } catch {
      toast.error("No pudimos copiar. Seleccionalo y copialo a mano.");
    }
  }
  return (
    <Button variant={variant} size="sm" onClick={copy} aria-label={`Copiar ${what.toLowerCase()}`}>
      {done ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span aria-live="polite">{done ? "Copiado" : "Copiar"}</span>
    </Button>
  );
}
