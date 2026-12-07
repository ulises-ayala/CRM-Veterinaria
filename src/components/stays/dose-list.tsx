"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CircleSlash, Clock, Pill, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { resolveDoseAction } from "@/server/actions/stays";
import { ORDER_ROUTE_LABEL, type OrderRoute } from "@/lib/constants";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/format";
import type { DoseView } from "@/server/services/stay-queries";
import { DOSE_LABEL, DOSE_STYLE, relativeMinutes } from "./meta";

/**
 * Checklist de dosis: atrasadas, para ahora y próximas. "Dar" registra quién y cuándo (un toque, botón grande para el celular);
 * "Omitir" pide el motivo. Si la indicación está vinculada a un producto, se puede cargar a la cuenta en el mismo gesto.
 */
export function DoseList({
  doses,
  now,
  timeZone,
  canGive,
  showPet,
  emptyText,
}: {
  doses: DoseView[];
  now: number;
  timeZone: string;
  canGive: boolean;
  showPet?: boolean;
  emptyText: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [skipping, setSkipping] = React.useState<DoseView | null>(null);
  const [reason, setReason] = React.useState("");
  const [charge, setCharge] = React.useState<Set<string>>(new Set());
  const [, startTransition] = React.useTransition();
  const keyOf = (d: DoseView) => `${d.orderId}:${d.scheduledFor}`;

  function give(d: DoseView) {
    setBusy(keyOf(d));
    startTransition(async () => {
      const res = await resolveDoseAction(d.stayId, { orderId: d.orderId, scheduledFor: d.scheduledFor, charge: charge.has(keyOf(d)) });
      setBusy(null);
      if (!res.ok) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      toast.success(`${d.drug} dado${showPet ? ` a ${d.petName}` : ""}`, { description: charge.has(keyOf(d)) ? "Se sumó a los cargos de la estadía." : undefined });
      router.refresh();
    });
  }

  function skip() {
    if (!skipping) return;
    const d = skipping;
    setBusy(keyOf(d));
    startTransition(async () => {
      const res = await resolveDoseAction(d.stayId, { orderId: d.orderId, scheduledFor: d.scheduledFor, skippedReason: reason });
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Dosis omitida", { description: "Quedó anotado el motivo en la evolución." });
      setSkipping(null);
      setReason("");
      router.refresh();
    });
  }

  if (doses.length === 0) {
    return (
      <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-3.5 text-sm text-ink-2">
        <Pill className="size-5 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} /> {emptyText}
      </p>
    );
  }

  return (
    <>
      <ul className="divide-y divide-line">
        {doses.map((d) => {
          const k = keyOf(d);
          return (
            <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 py-3.5">
              <span className={cn("tnum inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold", DOSE_STYLE[d.state])}>
                <Clock className="size-3.5" aria-hidden strokeWidth={1.75} />
                {formatTime(new Date(d.scheduledFor), timeZone)}
                <span className="sr-only"> · {DOSE_LABEL[d.state]}</span>
              </span>
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-[15px] font-semibold leading-tight">
                  {showPet && (
                    <Link href={`/panel/internacion/${d.stayId}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      {d.petName}
                    </Link>
                  )}
                  {showPet && " · "}
                  {d.drug} <span className="font-medium text-ink-2">{d.dose}</span>
                </p>
                <p className="text-[13px] text-ink-3">
                  {ORDER_ROUTE_LABEL[d.route as OrderRoute] ?? d.route} ·{" "}
                  <span className={d.state === "OVERDUE" ? "font-semibold text-danger-ink" : undefined}>
                    {d.state === "OVERDUE" ? "Atrasada, " : ""}
                    {relativeMinutes(d.scheduledFor, now)}
                  </span>
                </p>
              </div>
              {canGive && (
                <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                  {d.productId && (
                    <button
                      type="button"
                      aria-pressed={charge.has(k)}
                      onClick={() => setCharge((s) => (s.has(k) ? new Set([...s].filter((x) => x !== k)) : new Set(s).add(k)))}
                      className={cn(
                        "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.97] sm:h-9",
                        charge.has(k) ? "border-brand-700 bg-brand-100 text-brand-800" : "border-edge bg-field text-ink-2 hover:bg-white",
                      )}
                      title="Suma el producto a los cargos de la estadía"
                    >
                      <Receipt className="size-3.5" aria-hidden strokeWidth={1.75} /> Cargar
                    </button>
                  )}
                  <Button variant="ghost" className="h-11 flex-1 sm:h-9 sm:flex-none" onClick={() => { setSkipping(d); setReason(""); }} disabled={busy === k} aria-label={`Omitir ${d.drug} de las ${formatTime(new Date(d.scheduledFor), timeZone)}`}>
                    <CircleSlash className="size-4" aria-hidden strokeWidth={1.75} /> Omitir
                  </Button>
                  <Button className="h-11 flex-[2] sm:h-9 sm:flex-none" loading={busy === k} onClick={() => give(d)} aria-label={`Dar ${d.drug} de las ${formatTime(new Date(d.scheduledFor), timeZone)}${showPet ? ` a ${d.petName}` : ""}`}>
                    <Check className="size-4" aria-hidden strokeWidth={1.75} /> Dar
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog open={skipping !== null} onOpenChange={(o) => !o && setSkipping(null)}>
        <DialogContent title="Omitir dosis" description={skipping ? `${skipping.drug} ${skipping.dose} de las ${formatTime(new Date(skipping.scheduledFor), timeZone)} hs` : undefined}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              skip();
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <DialogBody>
              <Field label="¿Por qué se omite?" htmlFor="skip-reason" hint="Queda anotado en la evolución.">
                <Input id="skip-reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Ej: vomitó, se repite en 1 hora" />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild><Button variant="ghost">Volver</Button></DialogClose>
              <Button type="submit" loading={busy !== null} disabled={!reason.trim()}>Omitir dosis</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
