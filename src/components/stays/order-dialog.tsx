"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pill } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { addOrderAction } from "@/server/actions/stays";
import { ORDER_FREQUENCIES, ORDER_ROUTES, ORDER_ROUTE_LABEL } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";

export interface DrugOption {
  id: string;
  name: string;
}

/** Nueva indicación de tratamiento: fármaco, dosis, vía y cada cuántas horas. Genera el cronograma de dosis. */
export function OrderDialog({
  open,
  onOpenChange,
  stayId,
  petName,
  drugs,
  todayInput,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stayId: string;
  petName: string;
  drugs: DrugOption[];
  todayInput: string;
}) {
  const router = useRouter();
  const [every, setEvery] = React.useState<number>(8);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (open) {
      setEvery(8);
      setErrors({});
      setFormError(null);
    }
  }, [open]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" && v.trim() ? v.trim() : null;
    };
    startTransition(async () => {
      const res = await addOrderAction(stayId, {
        drug: get("drug") ?? "",
        dose: get("dose") ?? "",
        route: get("route"),
        everyHours: every,
        productId: get("productId"),
        notes: get("notes"),
        firstTime: get("firstTime"),
        endDate: get("endDate"),
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Indicación agregada", { description: `Las dosis de ${petName} aparecen en el checklist.` });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Nueva indicación" description={`Tratamiento de ${petName}. La primera dosis es a la hora que elijas.`}>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            <Field label="Fármaco o indicación" htmlFor="or-drug" error={errors.drug?.[0]}>
              <Input id="or-drug" name="drug" required autoFocus maxLength={120} placeholder="Ej: Metronidazol, Fluidoterapia" aria-invalid={!!errors.drug} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Dosis" htmlFor="or-dose" error={errors.dose?.[0]}>
                <Input id="or-dose" name="dose" required maxLength={120} placeholder="Ej: 250 mg, 10 ml/h" aria-invalid={!!errors.dose} />
              </Field>
              <Field label="Vía" htmlFor="or-route">
                <Select id="or-route" name="route" defaultValue="ORAL">
                  {ORDER_ROUTES.map((r) => <option key={r} value={r}>{ORDER_ROUTE_LABEL[r]}</option>)}
                </Select>
              </Field>
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-2">Cada cuántas horas</p>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Frecuencia">
                {ORDER_FREQUENCIES.map((h) => (
                  <Chip key={h} selected={every === h} onClick={() => setEvery(h)} className="h-10 px-4">cada {h} h</Chip>
                ))}
                <Input aria-label="Otra frecuencia en horas" inputMode="numeric" value={ORDER_FREQUENCIES.includes(every as 4) ? "" : String(every)} placeholder="Otra" onChange={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n > 0) setEvery(n); }} className="tnum h-10 !w-20 text-center" />
              </div>
              {errors.everyHours?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.everyHours[0]}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Primera dosis a las" htmlFor="or-first" hint="Vacío = ahora.">
                <Input id="or-first" name="firstTime" type="time" className="tnum" />
              </Field>
              <Field label="Hasta el (opcional)" htmlFor="or-end">
                <Input id="or-end" name="endDate" type="date" min={todayInput} className="tnum" />
              </Field>
            </div>
            {drugs.length > 0 && (
              <Field label="Producto del inventario (opcional)" htmlFor="or-prod" hint="Si lo vinculás, al dar una dosis podés cargarlo a la cuenta con un toque.">
                <Select id="or-prod" name="productId" defaultValue="">
                  <option value="">Sin vincular</option>
                  {drugs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Notas (opcional)" htmlFor="or-notes">
              <Input id="or-notes" name="notes" maxLength={300} placeholder="Ej: con comida, diluir en 20 ml" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}><Pill className="size-4" aria-hidden strokeWidth={1.75} /> Agregar indicación</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
