"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { OrderPicker, orderError, orderPayload } from "@/components/sales/order-picker";
import { newLine, type CartLine } from "@/components/sales/cart";
import { saveChargesAction } from "@/server/actions/stays";
import type { PosProduct } from "@/server/services/catalog";
import { centsToInput, formatARS } from "@/lib/money";
import { qtyToInput } from "@/lib/sales-math";

export interface ChargeItem {
  productId: string | null;
  qtyMilli: number;
  unitPriceCents: number;
  discountPct: number;
  description: string;
}

/** Productos y servicios cargados a la estadía. Se acumulan en una venta abierta que se cobra al dar el alta (no mueven stock hasta entonces). */
export function ChargesDialog({
  open,
  onOpenChange,
  stayId,
  petName,
  catalog,
  items,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stayId: string;
  petName: string;
  catalog: PosProduct[];
  items: ChargeItem[];
}) {
  const router = useRouter();
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setLines(
      items.flatMap((l) => {
        const product = catalog.find((p) => p.id === l.productId);
        if (!product) return [];
        const base = newLine(product, l.qtyMilli);
        return [{ ...base, qty: qtyToInput(l.qtyMilli), price: product.priceMode === "OPEN" ? centsToInput(l.unitPriceCents) : "", discount: l.discountPct ? String(l.discountPct) : "", description: product.descriptionMode === "OPEN" ? l.description : "" }];
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function save() {
    const err = orderError(lines);
    if (err) return void setError(err);
    setError(null);
    startTransition(async () => {
      const res = await saveChargesAction(stayId, { lines: orderPayload(lines) });
      if (!res.ok) return void setError(res.error);
      toast.success(res.totalCents === 0 ? "Cargos quitados" : "Cargos guardados", { description: res.totalCents === 0 ? undefined : `${formatARS(res.totalCents)} se cobran al dar el alta.` });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="right" wide title="Productos y servicios" description={`Lo usado con ${petName}. Se suma a la cuenta y se cobra al dar el alta.`}>
        <DialogBody className="space-y-4">
          <OrderPicker catalog={catalog} lines={lines} onChange={(l) => { setLines(l); setError(null); }} />
          {lines.length === 0 && <p className="flex items-center gap-2 text-sm text-ink-3"><ShoppingCart className="size-4" aria-hidden strokeWidth={1.75} /> Buscá un producto o servicio para cargarlo.</p>}
          {error && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{error}</p>}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
          <Button onClick={save} loading={pending}>{lines.length === 0 ? "Guardar sin cargos" : "Guardar cargos"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
