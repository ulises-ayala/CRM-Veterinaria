"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { closeCashAction } from "@/server/actions/cash";
import { formatARS, parseAmountToCents } from "@/lib/money";
import { cn } from "@/lib/format";
import type { FieldErrors } from "@/lib/schemas";

/** Arqueo: se cuenta el efectivo del cajón, se ve la diferencia en vivo y se cierra. Con diferencia, la nota es obligatoria. */
export function ClosureForm({ expectedCents, openingCents, canEditOpening }: { expectedCents: number; openingCents: number; canEditOpening: boolean }) {
  const router = useRouter();
  const [counted, setCounted] = React.useState("");
  const [note, setNote] = React.useState("");
  const [opening, setOpening] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [confirm, setConfirm] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const openingEdited = canEditOpening && opening.trim() !== "";
  const openingNow = openingEdited ? (parseAmountToCents(opening) ?? openingCents) : openingCents;
  const expected = expectedCents - openingCents + openingNow;
  const cents = counted.trim() === "" ? null : parseAmountToCents(counted);
  const diff = cents === null ? null : cents - expected;

  function close() {
    const fd = new FormData();
    fd.set("counted", counted.trim());
    fd.set("note", note);
    if (openingEdited) fd.set("opening", opening.trim());
    startTransition(async () => {
      const res = await closeCashAction(fd);
      setConfirm(false);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success("Caja cerrada", {
        description: res.differenceCents === 0 ? "El efectivo coincide con lo esperado." : `${res.differenceCents < 0 ? "Faltan" : "Sobran"} ${res.differenceLabel}. Quedó registrado.`,
      });
      setCounted("");
      setNote("");
      setOpening("");
      router.refresh();
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    if (cents === null) return void setErrors({ counted: ["Ingresá el efectivo que contaste"] });
    if (diff !== 0 && note.trim().length < 3) return void setErrors({ note: ["Hay diferencia: contanos qué pasó."] });
    setConfirm(true);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field label="Efectivo contado en el cajón" htmlFor="cl-counted" error={errors.counted?.[0]} hint="Contá billetes y monedas, incluido el fondo.">
        <div className="flex items-center gap-2 rounded-control border border-line-strong bg-field px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25">
          <span className="display-num text-[28px] text-ink-3" aria-hidden>$</span>
          <input id="cl-counted" inputMode="decimal" autoComplete="off" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="0" className="display-num h-16 min-w-0 flex-1 bg-transparent text-[36px] outline-none! placeholder:text-line-strong" />
        </div>
      </Field>

      <p aria-live="polite" className={cn("rounded-control px-4 py-3 text-[14px]", diff === null ? "bg-sunken text-ink-2" : diff === 0 ? "bg-ok-soft text-ok-ink" : "bg-warn-soft text-warn-ink")}>
        {diff === null ? <>Esperado: <span className="tnum font-semibold">{formatARS(expected)}</span>. Ingresá lo que contaste para ver la diferencia.</> : diff === 0 ? <>Coincide con lo esperado ({formatARS(expected)}). Sin diferencia.</> : <>{diff < 0 ? "Faltan" : "Sobran"} <span className="tnum font-semibold">{formatARS(Math.abs(diff))}</span> respecto de lo esperado ({formatARS(expected)}).</>}
      </p>

      {canEditOpening && (
        <Field label="Fondo inicial" htmlFor="cl-opening" hint={`Por defecto, lo que quedó en el cierre anterior (${formatARS(openingCents)}). Cambialo solo si no coincide.`}>
          <Input id="cl-opening" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder={formatARS(openingCents)} className="tnum w-48" />
        </Field>
      )}

      <Field label={diff !== null && diff !== 0 ? "Nota (obligatoria con diferencia)" : "Nota"} htmlFor="cl-note" error={errors.note?.[0]} hint={diff !== null && diff !== 0 ? undefined : "Opcional."}>
        <Textarea id="cl-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: faltó un vuelto de $ 500" aria-invalid={!!errors.note || undefined} />
      </Field>

      <Button type="submit" loading={pending}><Lock className="size-4" aria-hidden strokeWidth={1.75} /> Cerrar caja</Button>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Cerrar la caja?"
        description={`Se registra el cierre con ${formatARS(cents ?? 0)} contados${diff ? ` (${diff < 0 ? "faltan" : "sobran"} ${formatARS(Math.abs(diff))})` : ""}. El próximo turno arranca con ese efectivo.`}
        confirmLabel="Sí, cerrar caja"
        loading={pending}
        onConfirm={close}
      />
    </form>
  );
}
