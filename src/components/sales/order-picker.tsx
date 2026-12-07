"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ProductSearch } from "@/components/sales/product-search";
import { addToCart, resolveLine, toPayloadLines, type CartLine } from "@/components/sales/cart";
import type { PosProduct } from "@/server/services/catalog";
import { formatARS } from "@/lib/money";

/** Total estimado de la comanda (sin descuentos globales: esos se aplican al cobrar). */
export function orderTotal(lines: CartLine[]) {
  return lines.map(resolveLine).reduce((n, r) => n + r.totalCents, 0);
}

/** Error de la primera línea inválida, o null. */
export function orderError(lines: CartLine[]): string | null {
  const bad = lines.map(resolveLine).find((r) => r.error);
  return bad ? `${bad.line.product.name}: ${bad.error}` : null;
}

export function orderPayload(lines: CartLine[]) {
  return toPayloadLines(lines.map(resolveLine));
}

/**
 * Selector compacto de productos y servicios para una comanda (atención clínica). El mismo buscador del POS,
 * sin pagos ni descuentos: lo que se carga queda pendiente de cobro en el mostrador.
 */
export function OrderPicker({ catalog, lines, onChange, disabled }: { catalog: PosProduct[]; lines: CartLine[]; onChange: (l: CartLine[]) => void; disabled?: boolean }) {
  const resolved = lines.map(resolveLine);
  const set = (key: string, patch: Partial<CartLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-3">
      {!disabled && <ProductSearch products={catalog} onAdd={(p, q) => onChange(addToCart(lines, p, q).lines)} placeholder="Buscá un servicio o producto…" />}
      {lines.length > 0 && (
        <ul className="divide-y divide-line rounded-[18px] border border-line bg-white/35 px-3.5">
          {resolved.map((r) => {
            const l = r.line;
            const open = l.product.priceMode === "OPEN";
            return (
              <li key={l.key} className="py-2.5">
                <div className="flex items-center gap-2.5">
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{l.product.name}</p>
                  <Input aria-label={`Cantidad de ${l.product.name}`} inputMode="decimal" value={l.qty} disabled={disabled} onChange={(e) => set(l.key, { qty: e.target.value })} className="tnum h-9 !w-16 shrink-0 text-center" aria-invalid={!!r.error || undefined} />
                  <span className="tnum w-24 shrink-0 text-right text-sm font-medium">{formatARS(r.totalCents)}</span>
                  {!disabled && (
                    <Button type="button" size="icon" variant="ghost" aria-label={`Quitar ${l.product.name}`} className="size-9 shrink-0" onClick={() => onChange(lines.filter((x) => x.key !== l.key))}><X className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                  )}
                </div>
                {(open || l.product.descriptionMode === "OPEN") && (
                  <div className="mt-2 flex gap-2">
                    {l.product.descriptionMode === "OPEN" && <Input aria-label="Descripción" placeholder="Descripción" value={l.description} disabled={disabled} maxLength={200} onChange={(e) => set(l.key, { description: e.target.value })} className="h-9" />}
                    {open && <Input aria-label="Precio" placeholder="Precio" inputMode="decimal" value={l.price} disabled={disabled} onChange={(e) => set(l.key, { price: e.target.value })} className="tnum h-9 !w-28 shrink-0" />}
                  </div>
                )}
                {r.error && <p role="alert" className="mt-1 text-[12px] text-danger-ink">{r.error}</p>}
              </li>
            );
          })}
          <li className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-2">Total estimado</span><span className="tnum font-medium">{formatARS(orderTotal(lines))}</span></li>
        </ul>
      )}
    </div>
  );
}
