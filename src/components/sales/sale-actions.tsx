"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, HandCoins, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { ChoiceChips } from "@/components/finance/choice-chips";
import { cancelOpenSaleAction, paySaleBalanceAction, voidSaleAction } from "@/server/actions/sales";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";

export function SaleActions({
  saleId,
  number,
  status,
  balanceCents,
  totalLabel,
  canVoid,
}: {
  saleId: string;
  number: string;
  status: string;
  balanceCents: number;
  totalLabel: string;
  canVoid: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [payOpen, setPayOpen] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [method, setMethod] = React.useState<PaymentMethod>("CASH");
  const [amount, setAmount] = React.useState(centsToInput(balanceCents));
  const cents = parseAmountToCents(amount);
  const payValid = !!cents && cents > 0 && cents <= balanceCents;

  const printBtn = (
    <Link href={`/imprimir/ventas/${saleId}`} target="_blank" className={buttonClass("secondary", "md")}>
      <Printer className="size-4" aria-hidden strokeWidth={1.75} /> Imprimir comprobante
    </Link>
  );

  if (status === "OPEN") {
    return (
      <div className="flex flex-wrap items-center gap-2.5">
        <Link href={`/panel/ventas/nueva?cobrar=${saleId}`} className={buttonClass("primary", "md")}>Cobrar</Link>
        <Button variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setDiscardOpen(true)}><Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Descartar</Button>
        <ConfirmDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          title="¿Descartar este pendiente?"
          description={`Se descarta ${number} por ${totalLabel}. No se cobra ni toca el stock.`}
          confirmLabel="Sí, descartar"
          danger
          loading={pending}
          onConfirm={() =>
            startTransition(async () => {
              const res = await cancelOpenSaleAction(saleId);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Pendiente descartado");
              router.push("/panel/ventas?vista=pendientes");
            })
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {printBtn}
      {status === "COMPLETED" && balanceCents > 0 && (
        <Button variant="money" onClick={() => { setAmount(centsToInput(balanceCents)); setPayOpen(true); }}><HandCoins className="size-4" aria-hidden strokeWidth={1.75} /> Cobrar saldo</Button>
      )}
      <Link href="/panel/ventas/nueva" className={buttonClass("ghost", "md")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nueva venta</Link>
      {status === "COMPLETED" && canVoid && (
        <Button variant="ghost" className="ml-auto text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setVoidOpen(true)}><Ban className="size-4" aria-hidden strokeWidth={1.75} /> Anular</Button>
      )}

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent title="Cobrar saldo" description={`${number} · le quedan ${formatARS(balanceCents)} a cuenta.`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!payValid || !cents) return;
              startTransition(async () => {
                const res = await paySaleBalanceAction(saleId, [{ method, amountCents: cents }]);
                if (!res.ok) return void toast.error(res.error);
                toast.success(`Cobro registrado · ${formatARS(cents)}`, { description: res.balanceCents > 0 ? `Quedan ${formatARS(res.balanceCents)} a cuenta.` : "La venta quedó saldada." });
                setPayOpen(false);
                router.refresh();
              });
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <DialogBody className="space-y-5">
              <Field label="Monto" htmlFor="bal-amount" error={amount && !payValid ? `Ingresá un monto de hasta ${formatARS(balanceCents)}.` : undefined}>
                <Input id="bal-amount" autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="tnum text-lg font-semibold" />
              </Field>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-2">Medio de pago</p>
                <ChoiceChips label="Medio de pago" value={method} onChange={setMethod} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))} />
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
              <Button type="submit" loading={pending} disabled={!payValid}>Registrar cobro</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent title="Anular venta" description={`${number} por ${totalLabel}. Se devuelve el stock y se quitan los cobros de Movimientos y Análisis.`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await voidSaleAction(saleId, { reason });
                if (!res.ok) return void toast.error(res.error);
                toast.success(`Venta ${number} anulada`, { description: "Devolvimos el stock y sacamos los cobros." });
                setVoidOpen(false);
                router.refresh();
              });
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <DialogBody className="space-y-4">
              <Field label="Motivo" htmlFor="void-reason" hint="Opcional, queda en el comprobante.">
                <Input id="void-reason" autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej: error de carga, devolución del cliente" />
              </Field>
              <p className="rounded-control bg-warn-soft px-3.5 py-3 text-sm text-warn-ink">El comprobante no se borra: queda marcado como anulado. Esto no se puede deshacer.</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Volver</Button></DialogClose>
              <Button type="submit" variant="danger" loading={pending}>Anular venta</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
