"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** Copia un valor al portapapeles, con feedback inline y toast si hay <Toaster/>. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      toast.success(`${label} copiado`);
      setTimeout(() => setDone(false), 1800);
    } catch {
      toast.error("No pudimos copiar. Seleccionalo y copialo a mano.");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copiar ${label}`}
      className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-ink-2 transition-[background-color,color,transform] hover:bg-sunken hover:text-ink active:scale-[0.97]"
    >
      {done ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span aria-live="polite">{done ? "Copiado" : "Copiar"}</span>
    </button>
  );
}
