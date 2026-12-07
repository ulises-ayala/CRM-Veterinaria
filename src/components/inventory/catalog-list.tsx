"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Percent, Stethoscope, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { bulkPriceAction } from "@/server/actions/catalog";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, isLowStock, marginPct, promoPrice } from "@/lib/sales-math";
import { ProductDialog, type Option, type ProductRow } from "./product-dialog";

export function StockLabel({ p }: { p: Pick<ProductRow, "kind" | "trackStock" | "stockMilli" | "minStockMilli" | "unitLabel"> }) {
  if (p.kind === "SERVICE" || !p.trackStock) return <span className="text-[13px] text-ink-3">Sin control</span>;
  const out = p.stockMilli <= 0;
  const low = !out && isLowStock(p.stockMilli, p.minStockMilli);
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cn("tnum text-[15px] font-semibold", out && "text-danger-ink", low && "text-warn-ink")}>{formatQty(p.stockMilli, p.unitLabel)}</span>
      {out ? <Badge tone="danger">Sin stock</Badge> : low ? <Badge tone="warn">Bajo</Badge> : null}
    </span>
  );
}

export function CatalogList({ rows, categories, suppliers, canManage, showCost }: { rows: ProductRow[]; categories: Option[]; suppliers: Option[]; canManage: boolean; showCost: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [editing, setEditing] = React.useState<ProductRow | null>(null);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [pct, setPct] = React.useState("");
  const [busy, startTransition] = React.useTransition();

  const ids = rows.map((r) => r.id);
  const allOn = ids.length > 0 && ids.every((id) => selected.has(id));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pctN = Number(pct.replace(",", "."));
  const pctOk = pct.trim() !== "" && Number.isFinite(pctN) && pctN !== 0 && pctN >= -90 && pctN <= 500;

  function applyBulk() {
    startTransition(async () => {
      const res = await bulkPriceAction([...selected], pctN);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.updated === 1 ? "1 precio actualizado" : `${res.updated} precios actualizados`}`, { description: `${pctN > 0 ? "Aumento" : "Baja"} de ${Math.abs(pctN)}%` });
      setBulkOpen(false);
      setPct("");
      setSelected(new Set());
      router.refresh();
    });
  }

  return (
    <>
      {canManage && selected.size > 0 && (
        <div role="region" aria-label="Acciones sobre la selección" className="sticky top-20 z-20 mb-3 flex flex-wrap items-center gap-3 rounded-full glass-pop py-2 pl-5 pr-2 shadow-pop">
          <span className="text-sm font-medium">{selected.size === 1 ? "1 seleccionado" : `${selected.size} seleccionados`}</span>
          <Button size="sm" variant="secondary" onClick={() => setBulkOpen(true)}><Percent className="size-4" aria-hidden strokeWidth={1.75} /> Cambiar precios</Button>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelected(new Set())}><X className="size-4" aria-hidden strokeWidth={1.75} /> Quitar selección</Button>
        </div>
      )}
      <div className="glass rounded-card px-2 pb-1.5 sm:px-3">
      <div className="hidden items-center gap-4 border-b border-line px-3 pb-3 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3 md:flex">
        {canManage && (
          <input type="checkbox" aria-label="Seleccionar todo" className="size-4 accent-[var(--brand-700)]" checked={allOn} onChange={() => setSelected(allOn ? new Set() : new Set(ids))} />
        )}
        <span className="min-w-0 flex-1">Ítem</span>
        <span className="w-28 text-right">Precio</span>
        {showCost && <span className="w-32 text-right">Costo · margen</span>}
        <span className="w-40">Stock</span>
        {canManage && <span className="w-10" />}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((p) => {
          const margin = showCost && p.priceMode === "FIXED" && p.costCents > 0 ? marginPct(p.costCents, p.priceCents) : null;
          const final = p.promoDiscountPct > 0 && p.priceMode === "FIXED" ? promoPrice(p.priceCents, p.promoDiscountPct) : null;
          return (
            <li key={p.id} className={cn("flex items-center gap-3 rounded-control px-3 py-3 transition-colors hover:bg-sunken md:gap-4", !p.active && "opacity-60", selected.has(p.id) && "bg-brand-50 hover:bg-brand-100")}>
              {canManage && (
                <input type="checkbox" aria-label={`Seleccionar ${p.name}`} className="size-4 shrink-0 accent-[var(--brand-700)]" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
              )}
              <div className="min-w-0 flex-1">
                <Link href={`/panel/inventario/productos/${p.id}`} className="group flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2">
                  {p.kind === "SERVICE" && <Stethoscope className="size-4 shrink-0 text-ink-3" aria-label="Servicio" strokeWidth={1.75} />}
                  <span className="truncate text-[15px] font-medium group-hover:text-brand-700">{p.name}</span>
                  {!p.active && <Badge>Inactivo</Badge>}
                </Link>
                <p className="tnum mt-0.5 truncate text-[13px] text-ink-3">
                  {p.code}{p.barcode ? ` · ${p.barcode}` : ""}{p.categoryName ? ` · ${p.categoryName}` : ""}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-3 md:hidden">
                  <span className="tnum text-[15px] font-semibold">{p.priceMode === "OPEN" ? "Precio abierto" : formatARS(final ?? p.priceCents)}</span>
                  <StockLabel p={p} />
                </div>
              </div>
              <div className="hidden w-28 text-right md:block">
                {p.priceMode === "OPEN" ? (
                  <span className="text-[13px] text-ink-3">Abierto</span>
                ) : (
                  <>
                    <span className="tnum block text-[15px] font-semibold">{formatARS(final ?? p.priceCents)}</span>
                    {final !== null && <span className="tnum block text-[12px] text-ok-ink">-{p.promoDiscountPct}% promo</span>}
                    {p.unitMode === "FRACTIONAL" && <span className="block text-[12px] text-ink-3">por {p.unitLabel}</span>}
                  </>
                )}
              </div>
              {showCost && (
                <div className="tnum hidden w-32 text-right md:block">
                  {p.kind === "SERVICE" ? <span className="text-ink-3">—</span> : (
                    <>
                      <span className="block text-[15px]">{p.costCents > 0 ? formatARS(p.costCents) : "—"}</span>
                      {margin !== null && <span className="block text-[12px] text-ink-3">{String(margin).replace(".", ",")}%</span>}
                    </>
                  )}
                </div>
              )}
              <div className="hidden w-40 md:block"><StockLabel p={p} /></div>
              {canManage && (
                <Button size="icon" variant="ghost" aria-label={`Editar ${p.name}`} className="shrink-0" onClick={() => setEditing(p)}>
                  <Pencil className="size-4" aria-hidden strokeWidth={1.75} />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      </div>
      {canManage && (
        <ProductDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} product={editing} categories={categories} suppliers={suppliers} />
      )}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent title="Cambiar precios" description={`Se aplica a ${selected.size === 1 ? "1 ítem" : `${selected.size} ítems`}. Los de precio abierto no cambian.`} className="max-w-[440px]">
          <DialogBody className="space-y-3">
            <Field label="Porcentaje" htmlFor="bulk-pct" hint="Positivo sube, negativo baja. Ej: 12 o -5. Se redondea a pesos enteros.">
              <Input id="bulk-pct" inputMode="decimal" autoFocus value={pct} onChange={(e) => setPct(e.target.value)} onKeyDown={(e) => e.key === "Enter" && pctOk && applyBulk()} placeholder="Ej: 10" className="tnum" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button loading={busy} disabled={!pctOk} onClick={applyBulk}>Aplicar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
