"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HandCoins } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ChoiceChips } from "@/components/finance/choice-chips";
import { payOwnerAccountAction, paySupplierAction } from "@/server/actions/cash";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";

/**
 * Pago a cuenta: del cliente (cobro, se reparte entre sus ventas de la más vieja a la más nueva) o a un proveedor
 * (egreso, se reparte entre sus compras). Nunca deja pagar más que la deuda.
 */
export function PayAccountButton({
  kind,
  targetId,
  purchaseId,
  balanceCents,
  name,
  label,
  variant = "primary",
  size = "md",
}: {
  kind: "owner" | "supplier";
  targetId: string;
  purchaseId?: string;
  balanceCents: number;
  name: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [amount, setAmount] = React.useState(centsToInput(balanceCents));
  const [method, setMethod] = React.useState<PaymentMethod | "">("CASH");
  const cents = parseAmountToCents(amount);
  const valid = !!cents && cents > 0 && cents <= balanceCents && !!method;
  const owner = kind === "owner";
  const text = label ?? (owner ? "Registrar pago" : "Pagar");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !cents || !method) return;
    startTransition(async () => {
      const lines = [{ method, amountCents: cents }];
      const res = owner ? await payOwnerAccountAction(targetId, lines) : await paySupplierAction({ supplierId: targetId, purchaseId: purchaseId ?? null, payments: lines });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${owner ? "Pago registrado" : "Pago a proveedor registrado"} · ${res.paidLabel}`, {
        description: res.remainingCents > 0 ? `Quedan ${res.remainingLabel} de deuda.` : "La cuenta quedó al día.",
      });
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => {
          setAmount(centsToInput(balanceCents));
          setOpen(true);
        }}
      >
        <HandCoins className="size-4" aria-hidden strokeWidth={1.75} /> {text}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={owner ? "Registrar pago a cuenta" : "Pagar a proveedor"}
          description={`${name} · deuda de ${formatARS(balanceCents)}. ${owner ? "Se aplica primero a la venta más antigua." : purchaseId ? "Se aplica a esta compra." : "Se aplica primero a la compra más antigua."}`}
        >
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
            <DialogBody className="space-y-5">
              <Field label="Monto" htmlFor="acc-amount" error={amount && !valid && cents ? `Ingresá un monto de hasta ${formatARS(balanceCents)}.` : undefined} hint="Podés pagar una parte o todo.">
                <div className="flex items-center gap-2 rounded-control border border-line-strong bg-field px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25">
                  <span className="display-num text-[28px] text-ink-3" aria-hidden>$</span>
                  <input id="acc-amount" autoFocus inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} className="display-num h-16 min-w-0 flex-1 bg-transparent text-[36px] outline-none!" />
                </div>
                {cents !== balanceCents && (
                  <button type="button" className="mt-2 text-[13px] font-medium text-brand-800 underline underline-offset-4" onClick={() => setAmount(centsToInput(balanceCents))}>
                    Saldar todo ({formatARS(balanceCents)})
                  </button>
                )}
              </Field>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-2">Medio de pago</p>
                <ChoiceChips label="Medio de pago" value={method} onChange={setMethod} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))} />
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
              <Button type="submit" loading={pending} disabled={!valid}>{owner ? "Registrar pago" : "Registrar pago"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
