import * as React from "react";
import { readableOn } from "@/lib/format";

/**
 * Inyecta el color de marca de la clínica como CSS variable en :root (así también lo heredan
 * los portales de Radix: diálogos, drawers, toasts). La paleta derivada sale de globals.css (color-mix).
 */
export function BrandScope({ color, children }: { color: string; children: React.ReactNode }) {
  const safe = /^#[0-9a-f]{6}$/i.test(color) ? color : "#4aa8e8";
  return (
    <>
      <style
        // valor validado por regex arriba; no hay interpolación de texto libre
        dangerouslySetInnerHTML={{ __html: `:root:root{--brand:${safe};--brand-fg:${readableOn(safe)};}` }}
      />
      {children}
    </>
  );
}
