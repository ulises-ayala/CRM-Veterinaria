"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { adjustStockAction } from "@/server/actions/catalog";
import { formatQty, parseQty } from "@/lib/sales-math";

type Kind = "COUNT" | "LOSS" | "RETURN";

export interface AdjustTarget {
  id: string;
  name: string;
  unitLabel: string;
  stockMilli: number;
}

/** Conteo / pérdida o vencimiento / devolución. El conteo acepta el stock real y calcula la diferencia. */
export function AdjustStockDialog({ product, label = "Ajustar stock", variant = "secondary", size = "md", iconOnly }: { product: AdjustTarget; label?: string; variant?: ButtonProps["variant"]; size?: ButtonProps["size"]; iconOnly?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<Kind>("COUNT");
  const [qty, setQty] = React.useState("");
  const [note, setNote] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const q = parseQty(qty);
  const unit = product.unitLabel;
  // En conteo, la cantidad es el stock REAL; la diferencia es lo que se registra.
  const delta = q === null ? null : kind === "COUNT" ? q - product.stockMilli : kind === "LOSS" ? -q : q;

  function reset() {
    setKind("COUNT");
    setQty("");
    setNote("");
    setError(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (q === null || q < 0 || delta === null) return void setError("Ingresá una cantidad válida (hasta 3 decimales).");
    if (delta === 0) return void setError("El stock contado es igual al actual: no hay nada que ajustar.");
    const fd = new FormData();
    fd.set("productId", product.id);
    fd.set("type", kind === "COUNT" ? "ADJUSTMENT" : kind);
    fd.set("direction", delta < 0 ? "OUT" : "IN");
    fd.set("qty", String(Math.abs(delta) / 1000));
    fd.set("note", note);
    startTransition(async () => {
      const res = await adjustStockAction(fd);
      if (!res.ok) return void setError(res.error);
      toast.success(`Stock de ${product.name} actualizado`, { description: `Ahora hay ${formatQty(res.stockAfterMilli, unit)}.` });
      setOpen(false);
      reset();
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} aria-label={iconOnly ? `${label}: ${product.name}` : undefined}>
          <SlidersHorizontal className="size-4" aria-hidden strokeWidth={1.75} />{!iconOnly && ` ${label}`}
        </Button>
      </DialogTrigger>
      <DialogContent title="Ajustar stock" description={`${product.name} · hay ${formatQty(product.stockMilli, unit)}`}>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-5">
            <Segmented<Kind>
              label="Tipo de movimiento"
              value={kind}
              onChange={(k) => { setKind(k); setError(null); }}
              options={[{ value: "COUNT", label: "Conteo" }, { value: "LOSS", label: "Pérdida" }, { value: "RETURN", label: "Devolución" }]}
            />
            <Field
              label={kind === "COUNT" ? "Stock real contado" : kind === "LOSS" ? "Cantidad perdida o vencida" : "Cantidad devuelta por un cliente"}
              htmlFor="adj-qty"
              error={error ?? undefined}
              hint={delta !== null && q !== null && delta !== 0 ? `${delta > 0 ? "Suma" : "Resta"} ${formatQty(Math.abs(delta), unit)} · quedan ${formatQty(product.stockMilli + delta, unit)}` : undefined}
            >
              <Input id="adj-qty" autoFocus inputMode="decimal" value={qty} onChange={(e) => { setQty(e.target.value); setError(null); }} placeholder="0" className="tnum" aria-invalid={!!error || undefined} />
            </Field>
            <Field label="Motivo" htmlFor="adj-note" hint="Opcional. Queda en el historial del producto.">
              <Input id="adj-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={kind === "LOSS" ? "Ej: Vencido" : kind === "RETURN" ? "Ej: Devolvió una bolsa cerrada" : "Ej: Conteo de fin de mes"} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>Registrar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
