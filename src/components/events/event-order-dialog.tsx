"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { OrderPicker, orderError, orderPayload } from "@/components/sales/order-picker";
import { newLine, type CartLine } from "@/components/sales/cart";
import { getEventOrderAction, saveEventOrderAction } from "@/server/actions/sales";
import type { PosProduct } from "@/server/services/catalog";
import { centsToInput, formatARS } from "@/lib/money";
import { qtyToInput } from "@/lib/sales-math";
import { formatSaleNumber } from "@/lib/sales-math";

/** Productos y servicios aplicados en una atención ya registrada: arma o edita la comanda que se cobra en el mostrador. */
export function EventOrderDialog({ open, onOpenChange, eventId, typeName, catalog }: { open: boolean; onOpenChange: (o: boolean) => void; eventId: string; typeName: string; catalog: PosProduct[] }) {
  const router = useRouter();
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [paid, setPaid] = React.useState<{ id: string; number: number; totalCents: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setPaid(null);
    setError(null);
    void getEventOrderAction(eventId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) return void setError(res.error);
      const sale = res.sale;
      if (sale?.status === "COMPLETED") setPaid({ id: sale.id, number: sale.number, totalCents: sale.totalCents });
      setLines(
        (sale?.lines ?? []).flatMap((l) => {
          const product = catalog.find((p) => p.id === l.productId);
          if (!product) return [];
          const base = newLine(product, l.qtyMilli);
          return [{ ...base, qty: qtyToInput(l.qtyMilli), price: product.priceMode === "OPEN" ? centsToInput(l.unitPriceCents) : "", discount: l.discountPct ? String(l.discountPct) : "", description: product.descriptionMode === "OPEN" ? l.description : "" }];
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [open, eventId, catalog]);

  function save() {
    const err = orderError(lines);
    if (err) return void setError(err);
    setError(null);
    startTransition(async () => {
      const res = await saveEventOrderAction({ eventId, lines: orderPayload(lines) });
      if (!res.ok) return void setError(res.error);
      toast.success(res.cleared ? "Comanda quitada" : "Comanda guardada", { description: res.cleared ? undefined : `${formatARS(res.totalCents)} pendientes de cobro en Ventas.` });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Productos y servicios" description={`Lo aplicado en ${typeName}. Queda pendiente de cobro en el mostrador.`}>
        <DialogBody className="space-y-4">
          {loading ? (
            <p className="py-8 text-center text-sm text-ink-3" role="status">Cargando…</p>
          ) : paid ? (
            <p className="rounded-control bg-ok-soft px-4 py-3.5 text-sm text-ok-ink">
              Esta atención ya se cobró: <Link href={`/panel/ventas/${paid.id}`} className="font-semibold underline underline-offset-2">venta {formatSaleNumber(paid.number)}</Link> por {formatARS(paid.totalCents)}.
            </p>
          ) : (
            <>
              <OrderPicker catalog={catalog} lines={lines} onChange={(l) => { setLines(l); setError(null); }} />
              {lines.length === 0 && <p className="flex items-center gap-2 text-sm text-ink-3"><ShoppingCart className="size-4" aria-hidden strokeWidth={1.75} /> Buscá lo que se usó o se vendió en la atención.</p>}
              {error && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{error}</p>}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild><Button variant="ghost">{paid ? "Cerrar" : "Cancelar"}</Button></DialogClose>
          {!paid && <Button onClick={save} loading={pending} disabled={loading}>{lines.length === 0 ? "Guardar sin productos" : "Guardar comanda"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
