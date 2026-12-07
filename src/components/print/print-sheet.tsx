import * as React from "react";
import { BrandScope } from "@/components/ui/brand-scope";
import { cn } from "@/lib/format";

/** Hoja A4: en pantalla se ve como papel sobre el fondo; al imprimir, el margen lo da @page. */
export function PrintPage({ color, toolbar, children }: { color: string; toolbar: React.ReactNode; children: React.ReactNode }) {
  return (
    <BrandScope color={color}>
      <style
        // CSS fijo, sin datos del usuario
        dangerouslySetInnerHTML={{
          __html: `@page { size: A4; margin: 14mm 15mm; }
@media print {
  html, body { background: #fff !important; }
  body::before, body::after { display: none !important; }
  .print-sheet { box-shadow: none !important; border: 0 !important; padding: 0 !important; margin: 0 !important; max-width: none !important; min-height: 0 !important; }
  .print-avoid { break-inside: avoid; page-break-inside: avoid; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`,
        }}
      />
      {toolbar}
      <main className="px-3 pb-10 pt-4 print:p-0 sm:px-4 sm:pt-6">
        {/* Urbanist tiene x-height chica: en papel, 13.5px de base y pesos medios (nada de 700) */}
        <article className={cn("print-sheet mx-auto min-h-[297mm] max-w-[210mm] rounded-[6px] border border-edge bg-white p-6 text-[13.5px] leading-[1.45] text-ink sm:p-[15mm] print:rounded-none")}>{children}</article>
      </main>
    </BrandScope>
  );
}

export function PrintHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-6 border-b border-ink/60 pb-1 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink">{children}</h2>;
}

export function Facts({ items }: { items: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="space-y-1.5">
      {items.map(([k, v]) => (
        <div key={k} className="flex min-w-0 gap-2">
          <dt className="w-[26mm] shrink-0 text-ink-3">{k}</dt>
          <dd className="min-w-0 break-words font-medium">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
