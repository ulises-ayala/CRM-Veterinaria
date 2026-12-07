"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { ProductSearch, StockChip } from "@/components/sales/product-search";
import { createPurchaseAction } from "@/server/actions/sales";
import type { PosProduct } from "@/server/services/catalog";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { cn } from "@/lib/format";
import { Figure } from "@/components/charts/panel-kit";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";
import { lineAmount, marginPct, parseQty, qtyToInput } from "@/lib/sales-math";

export interface PurchaseProductInfo {
  costCents: number;
  supplierId: string | null;
}

interface Line {
  key: string;
  product: PosProduct;
  qty: string;
  cost: string;
  newPrice: string;
}

let seq = 0;

export function PurchaseForm({
  suppliers,
  products,
  info,
  today,
  initialSupplierId,
  initialProductId,
}: {
  suppliers: { id: string; name: string }[];
  products: PosProduct[];
  info: Record<string, PurchaseProductInfo>;
  today: string;
  initialSupplierId?: string;
  initialProductId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [supplierId, setSupplierId] = React.useState(initialSupplierId ?? "");
  const [invoiceNumber, setInvoiceNumber] = React.useState("");
  const [invoiceDate, setInvoiceDate] = React.useState(today);
  const [lines, setLines] = React.useState<Line[]>(() => {
    const p = products.find((x) => x.id === initialProductId);
    return p ? [mk(p, info)] : [];
  });
  const [invoiceTotal, setInvoiceTotal] = React.useState("");
  const [applyBonus, setApplyBonus] = React.useState(false);
  const [paid, setPaid] = React.useState("");
  const [method, setMethod] = React.useState<string>("TRANSFER");
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const lastRef = React.useRef<HTMLLIElement>(null);

  function mk(p: PosProduct, inf: Record<string, PurchaseProductInfo>): Line {
    return { key: `p${seq++}`, product: p, qty: "1", cost: inf[p.id]?.costCents ? centsToInput(inf[p.id].costCents) : "", newPrice: "" };
  }

  function add(p: PosProduct, qtyMilli?: number) {
    if (p.kind !== "PRODUCT") return void toast.error("Los servicios no se compran.", { description: p.name });
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product.id === p.id);
      if (i >= 0) {
        const next = [...ls];
        next[i] = { ...next[i], qty: qtyToInput((parseQty(next[i].qty) ?? 0) + (qtyMilli ?? 1000)) };
        return next;
      }
      const l = mk(p, info);
      if (qtyMilli) l.qty = qtyToInput(qtyMilli);
      return [...ls, l];
    });
    // Si todavía no se eligió proveedor, sugiere el del primer producto.
    setSupplierId((s) => s || info[p.id]?.supplierId || "");
    requestAnimationFrame(() => lastRef.current?.scrollIntoView({ block: "nearest" }));
  }

  const parsed = lines.map((l) => {
    const qtyMilli = parseQty(l.qty);
    const costCents = l.cost.trim() ? parseAmountToCents(l.cost) : null;
    const priceCents = l.newPrice.trim() ? parseAmountToCents(l.newPrice) : null;
    return { qtyMilli, costCents, priceCents, total: qtyMilli && costCents !== null ? lineAmount(costCents, qtyMilli) : 0 };
  });
  const itemsTotal = parsed.reduce((n, p) => n + p.total, 0);
  const invoiceCents = invoiceTotal.trim() ? parseAmountToCents(invoiceTotal) : null;
  const total = invoiceCents ?? itemsTotal;
  const bonus = itemsTotal - total;
  const paidCents = paid.trim() ? (parseAmountToCents(paid) ?? 0) : 0;
  const balance = total - paidCents;
  const bad = parsed.some((p, i) => !p.qtyMilli || p.qtyMilli <= 0 || p.costCents === null || (lines[i].newPrice.trim() !== "" && p.priceCents === null));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierId) return void setError("Elegí el proveedor.");
    if (lines.length === 0) return void setError("Agregá al menos un producto.");
    if (bad) return void setError("Revisá cantidades y costos: cada renglón necesita los dos.");
    if (invoiceTotal.trim() && invoiceCents === null) return void setError("El total de la factura no es un monto válido.");
    if (paidCents > total) return void setError("Lo pagado no puede superar el total.");
    if (paidCents > 0 && !method) return void setError("Elegí con qué medio pagaste.");
    setError(null);
    startTransition(async () => {
      const res = await createPurchaseAction({
        supplierId,
        invoiceNumber: invoiceNumber.trim() || null,
        invoiceDate,
        totalCents: invoiceCents,
        applyBonus: bonus > 0 ? applyBonus : false,
        paidCents,
        paymentMethod: paidCents > 0 ? method : null,
        note: note.trim() || null,
        items: lines.map((l, i) => ({ productId: l.product.id, qtyMilli: parsed[i].qtyMilli!, unitCostCents: parsed[i].costCents!, newPriceCents: parsed[i].priceCents })),
      });
      if (!res.ok) {
        setError(res.error);
        return void toast.error(res.error);
      }
      toast.success("Compra registrada", { description: "Stock, costos y precios actualizados." });
      router.push(`/panel/inventario/compras/${res.id}?nueva=1`);
    });
  }

  const setLine = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-3">
        <section className="glass grid gap-4 rounded-card p-5 sm:grid-cols-[minmax(0,1fr)_200px_170px] sm:p-6" aria-label="Datos de la factura">
          <Field label="Proveedor" htmlFor="pu-sup">
            <Select id="pu-sup" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-11">
              <option value="">Elegí un proveedor</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="N° de factura" htmlFor="pu-inv" hint="Opcional.">
            <Input id="pu-inv" value={invoiceNumber} maxLength={40} onChange={(e) => setInvoiceNumber(e.target.value)} className="tnum" placeholder="A-0001-00001234" />
          </Field>
          <Field label="Fecha" htmlFor="pu-date">
            <Input id="pu-date" type="date" value={invoiceDate} max={today} onChange={(e) => e.target.value && setInvoiceDate(e.target.value)} className="tnum" />
          </Field>
        </section>

        <div className="glass rounded-card p-5 sm:p-6">
        <section aria-label="Productos comprados" className="space-y-4">
          <ProductSearch products={products.filter((p) => p.kind === "PRODUCT")} onAdd={add} placeholder="Escaneá o buscá el producto que compraste…" />
          {lines.length === 0 ? (
            <div className="rounded-control border border-dashed border-line-strong bg-white/30 px-6 py-10 text-center">
              <PackagePlus className="mx-auto size-6 text-ink-3" aria-hidden strokeWidth={1.75} />
              <p className="mt-3 text-[15px] font-medium">Agregá lo que viene en la factura</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">Escaneá el código de barras o buscá por nombre. Después cargá cantidad y costo de cada renglón.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {lines.map((l, i) => {
                const p = parsed[i];
                const newMargin = p.costCents && p.priceCents ? marginPct(p.costCents, p.priceCents) : null;
                const unit = l.product.unitLabel;
                return (
                  <li key={l.key} ref={i === lines.length - 1 ? lastRef : undefined} className="py-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{l.product.name}</p>
                        <p className="tnum flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3">{l.product.code} · <StockChip p={l.product} /></p>
                      </div>
                      <p className="tnum w-28 shrink-0 pt-0.5 text-right text-[15px] font-medium">{formatARS(p.total)}</p>
                      <Button type="button" size="icon" variant="ghost" aria-label={`Quitar ${l.product.name}`} className="-mt-1.5 shrink-0" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><X className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Field label={`Cantidad${unit !== "u" ? ` (${unit})` : ""}`} htmlFor={`q-${l.key}`}>
                        <Input id={`q-${l.key}`} inputMode="decimal" value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} className="tnum" aria-invalid={!p.qtyMilli || undefined} />
                      </Field>
                      <Field label="Costo unitario" htmlFor={`c-${l.key}`} hint={info[l.product.id]?.costCents ? `Antes ${formatARS(info[l.product.id].costCents)}` : undefined}>
                        <Input id={`c-${l.key}`} inputMode="decimal" value={l.cost} onChange={(e) => setLine(l.key, { cost: e.target.value })} className="tnum" placeholder="0" aria-invalid={p.costCents === null || undefined} />
                      </Field>
                      <Field
                        label="Nuevo precio de venta"
                        htmlFor={`n-${l.key}`}
                        className="col-span-2 sm:col-span-1"
                        hint={l.product.priceMode === "OPEN" ? "Precio abierto: no cambia." : newMargin !== null ? `Margen ${String(newMargin).replace(".", ",")} %` : `Hoy ${formatARS(l.product.listPriceCents)}`}
                      >
                        <Input id={`n-${l.key}`} inputMode="decimal" value={l.newPrice} disabled={l.product.priceMode === "OPEN"} onChange={(e) => setLine(l.key, { newPrice: e.target.value })} className="tnum" placeholder="Sin cambios" />
                      </Field>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <Field label="Nota" htmlFor="pu-note" hint="Opcional." className="mt-5 border-t border-line pt-5">
          <Input id="pu-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Resumen de la compra">
        <div className="space-y-5 rounded-card glass p-5 sm:p-6">
          <dl className="space-y-2 text-[15px]">
            <div className="flex justify-between gap-3"><dt className="text-ink-2">Suma de renglones</dt><dd className="tnum font-medium">{formatARS(itemsTotal)}</dd></div>
          </dl>
          <Field label="Total de la factura" htmlFor="pu-total" hint="Si es menor a la suma, la diferencia es bonificación.">
            <Input id="pu-total" inputMode="decimal" value={invoiceTotal} onChange={(e) => setInvoiceTotal(e.target.value)} placeholder={itemsTotal ? centsToInput(itemsTotal) : "0"} className="tnum" />
          </Field>
          {bonus !== 0 && (
            <div className={cn("rounded-control px-3.5 py-3 text-sm", bonus > 0 ? "bg-ok-soft text-ok-ink" : "bg-warn-soft text-warn-ink")}>
              <p className="tnum font-medium">{bonus > 0 ? `Bonificación de ${formatARS(bonus)}` : `Recargo de ${formatARS(-bonus)}`}</p>
              {bonus > 0 && (
                <label className="mt-2 flex cursor-pointer items-start gap-2.5 text-[13px]">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand-700)]" checked={applyBonus} onChange={(e) => setApplyBonus(e.target.checked)} />
                  Descontarla del costo de cada producto
                </label>
              )}
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3 rounded-control bg-sunken px-4 py-3.5">
            <span className="text-sm font-medium text-ink-2">Total a pagar</span>
            <span className="display-num text-[32px]"><Figure value={formatARS(Math.max(total, 0))} /></span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_130px] gap-3">
            <Field label="Pagado ahora" htmlFor="pu-paid">
              <Input id="pu-paid" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" className="tnum" />
            </Field>
            <Field label="Medio" htmlFor="pu-method">
              <Select id="pu-method" value={method} disabled={paidCents === 0} onChange={(e) => setMethod(e.target.value)} className="h-11">
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex items-center justify-between gap-2">
            {total > 0 && (
              <button type="button" className="text-[13px] font-medium text-brand-700 underline-offset-2 hover:underline" onClick={() => setPaid(centsToInput(total))}>Pagué todo</button>
            )}
            <p className={cn("tnum ml-auto text-[13px]", balance > 0 ? "font-medium text-warn-ink" : "text-ink-3")}>{balance > 0 ? `Queda a deber ${formatARS(balance)}` : "Sin deuda"}</p>
          </div>
          {error && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={pending} disabled={lines.length === 0}>Registrar compra</Button>
          <p className="text-center text-[12px] text-ink-3">Suma {lines.length === 1 ? "1 producto" : `${lines.length} productos`} al stock y actualiza costos{lines.some((l) => l.newPrice.trim()) ? " y precios" : ""}.</p>
        </div>
      </aside>
    </form>
  );
}
