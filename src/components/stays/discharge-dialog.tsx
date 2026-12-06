"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DictationTextarea } from "@/components/ui/dictation-textarea";
import { Field, Input, Select } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { dischargeAction, dischargePreviewAction } from "@/server/actions/stays";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL, type PaymentMethod, type StayKind } from "@/lib/constants";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";
import { formatQty } from "@/lib/sales-math";
import type { FieldErrors } from "@/lib/schemas";
import type { DischargePreview } from "@/server/services/stays";

/**
 * Alta: informe (epicrisis), confirmación de cargos con la tarifa por noches y cobro. Lo que no se cobra ahora
 * queda en la cuenta corriente del cliente. Antes de confirmar se ve exactamente cuánto se va a cobrar.
 */
export function DischargeDialog({
  open,
  onOpenChange,
  stayId,
  petName,
  kind,
  todayInput,
  nowTime,
  hasOwner,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stayId: string;
  petName: string;
  kind: StayKind;
  todayInput: string;
  nowTime: string;
  hasOwner: boolean;
}) {
  const router = useRouter();
  const hospital = kind === "HOSPITALIZATION";
  const [date, setDate] = React.useState(todayInput);
  const [time, setTime] = React.useState(nowTime);
  const [preview, setPreview] = React.useState<DischargePreview | null>(null);
  const [suggest, setSuggest] = React.useState<{ diagnosis: string; treatment: string } | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [method, setMethod] = React.useState<PaymentMethod>("CASH");
  const [amount, setAmount] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadError(null);
    void dischargePreviewAction(stayId, date, time).then((res) => {
      if (cancelled) return;
      if (!res.ok) return void setLoadError(res.error);
      setPreview(res.preview);
      setSuggest((s) => s ?? res.suggestion);
    });
    return () => {
      cancelled = true;
    };
  }, [open, stayId, date, time]);

  React.useEffect(() => {
    if (open) {
      setDate(todayInput);
      setTime(nowTime);
      setPreview(null);
      setSuggest(null);
      setAmount("");
      setErrors({});
      setFormError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const total = preview?.totalCents ?? 0;
  const paying = amount.trim() ? parseAmountToCents(amount) : 0;
  const amountInvalid = paying === null || paying > total;
  const rest = total - (paying ?? 0);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (amountInvalid) return void setFormError(paying === null ? "El monto a cobrar no es válido." : "Lo cobrado supera el total.");
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" && v.trim() ? v.trim() : null;
    };
    startTransition(async () => {
      const res = await dischargeAction(stayId, {
        dischargedDate: date,
        dischargedTime: time,
        diagnosis: get("diagnosis"),
        treatment: get("treatment"),
        evolution: get("evolution"),
        homeInstructions: get("homeInstructions"),
        followUpDate: get("followUpDate"),
        payments: paying && paying > 0 ? [{ method, amountCents: paying }] : [],
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      const desc =
        res.totalCents > 0
          ? res.balanceCents > 0
            ? `Cobro de ${formatARS(res.totalCents)}: ${formatARS(res.balanceCents)} quedaron en la cuenta del cliente.`
            : `Cobrado: ${formatARS(res.totalCents)}.`
          : undefined;
      toast.success(`${petName} tiene el alta`, { description: [desc, res.reminderCreated ? "Se agendó el recordatorio de control." : null].filter(Boolean).join(" ") || "Quedó registrado en su historia clínica." });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="right" wide title={hospital ? "Dar el alta" : "Registrar la salida"} description={hospital ? `Informe de alta de ${petName} y cobro de la internación.` : `Salida de ${petName} de la guardería y cobro de la estadía.`}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-6">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            {loadError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{loadError}</p>}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fecha del alta" htmlFor="dc-date" error={errors.dischargedDate?.[0]}>
                <Input id="dc-date" type="date" value={date} max={todayInput} onChange={(e) => e.target.value && setDate(e.target.value)} className="tnum" />
              </Field>
              <Field label="Hora" htmlFor="dc-time">
                <Input id="dc-time" type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} className="tnum" />
              </Field>
            </div>

            <fieldset className="space-y-4">
              <legend className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{hospital ? "Informe de alta" : "Resumen de la estadía"}</legend>
              {hospital && (
                <>
                  <Field label="Diagnóstico" htmlFor="dc-dx" error={errors.diagnosis?.[0]}>
                    <DictationTextarea id="dc-dx" name="diagnosis" rows={2} defaultValue={suggest?.diagnosis ?? ""} key={`dx-${suggest ? "s" : "n"}`} placeholder="Diagnóstico final" />
                  </Field>
                  <Field label="Tratamiento realizado" htmlFor="dc-tx">
                    <DictationTextarea id="dc-tx" name="treatment" rows={3} defaultValue={suggest?.treatment ?? ""} key={`tx-${suggest ? "s" : "n"}`} placeholder="Fármacos, fluidos, procedimientos" />
                  </Field>
                </>
              )}
              <Field label={hospital ? "Evolución" : "Cómo estuvo"} htmlFor="dc-ev">
                <DictationTextarea id="dc-ev" name="evolution" rows={3} placeholder={hospital ? "Cómo respondió al tratamiento, estado al alta" : "Comió bien, jugó, se portó muy bien…"} />
              </Field>
              <Field label={hospital ? "Indicaciones para la casa" : "Recomendaciones para la familia"} htmlFor="dc-home">
                <DictationTextarea id="dc-home" name="homeInstructions" rows={3} placeholder={hospital ? "Medicación, dieta, reposo, signos de alarma" : "Opcional"} />
              </Field>
              <Field label="Control posterior (opcional)" htmlFor="dc-fu" hint="Si elegís una fecha, se crea el recordatorio automáticamente." error={errors.followUpDate?.[0]}>
                <Input id="dc-fu" name="followUpDate" type="date" min={date} className="tnum w-48" />
              </Field>
            </fieldset>

            <section aria-label="Cobro" className="rounded-card border border-line">
              <h3 className="border-b border-line px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Cargos y cobro</h3>
              {!preview ? (
                <div className="space-y-2 p-4" aria-busy>
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : (
                <div className="p-4">
                  <ul className="divide-y divide-line/70 text-sm">
                    {preview.rate && (
                      <li className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0">
                          {preview.rate.name}
                          <span className="block text-[12.5px] text-ink-3">
                            {preview.nights} {preview.nights === 1 ? "noche" : "noches"} × {formatARS(preview.rate.unitPriceCents)}
                          </span>
                        </span>
                        <span className="tnum shrink-0 font-semibold">{formatARS(preview.rate.totalCents)}</span>
                      </li>
                    )}
                    {preview.items.map((i, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0 truncate">
                          {i.description} {i.qtyMilli !== 1000 && <span className="text-ink-3">× {formatQty(i.qtyMilli, i.unitLabel)}</span>}
                        </span>
                        <span className="tnum shrink-0 font-semibold">{formatARS(i.lineTotalCents)}</span>
                      </li>
                    ))}
                    {!preview.rate && preview.items.length === 0 && <li className="py-2 text-ink-3">No hay cargos: se cierra sin cobro.</li>}
                  </ul>
                  {total > 0 && (
                    <>
                      <p className="mt-2 flex items-baseline justify-between border-t border-ink/70 pt-3">
                        <span className="font-semibold">Total</span>
                        <span className="tnum font-display text-[26px] font-bold tracking-[-0.03em]">{formatARS(total)}</span>
                      </p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr]">
                        <Field label="Cobrar ahora" htmlFor="dc-amt">
                          <div className="flex gap-2">
                            <Input id="dc-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="tnum" aria-invalid={amountInvalid || undefined} />
                            <Button type="button" variant="secondary" onClick={() => setAmount(centsToInput(total))}>Todo</Button>
                          </div>
                        </Field>
                        <Field label="Medio de pago" htmlFor="dc-method">
                          <Select id="dc-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}
                          </Select>
                        </Field>
                      </div>
                      <p className={`mt-3 rounded-control px-3.5 py-2.5 text-sm ${rest > 0 ? "bg-apricot-soft text-apricot-ink" : "bg-ok-soft text-ok-ink"}`} aria-live="polite">
                        {rest > 0
                          ? hasOwner
                            ? <>Quedan <span className="tnum font-semibold">{formatARS(rest)}</span> en la cuenta corriente del cliente.</>
                            : <>Sin cliente no se puede dejar saldo: cobrá el total.</>
                          : "Se cobra el total ahora."}
                      </p>
                    </>
                  )}
                </div>
              )}
            </section>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Volver</Button></DialogClose>
            <Button type="submit" loading={pending} disabled={!preview || amountInvalid} className="h-11 sm:h-10">
              <LogOut className="size-4" aria-hidden /> {hospital ? "Dar el alta" : "Registrar salida"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
