"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DictationTextarea } from "@/components/ui/dictation-textarea";
import { Field, Input, Select } from "@/components/ui/field";
import { addEntryAction } from "@/server/actions/stays";
import {
  APPETITE_LABEL,
  APPETITE_VALUES,
  HYDRATION_LABEL,
  HYDRATION_VALUES,
  MUCOUS_LABEL,
  MUCOUS_VALUES,
  PAIN_LABEL,
  STAY_ENTRY_KIND_LABEL,
  type StayEntryKind,
} from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { cn } from "@/lib/format";

/**
 * Nueva anotación de evolución. Pensada para usarse parado al lado de la jaula: tipos y dolor son botones grandes,
 * los signos vitales son campos numéricos y la nota se puede dictar. Recepción solo ve los tipos que puede anotar.
 */
export function EntryDialog({
  open,
  onOpenChange,
  stayId,
  petName,
  allowedKinds,
  allowVitals,
  defaultKind = "NOTE",
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stayId: string;
  petName: string;
  allowedKinds: StayEntryKind[];
  allowVitals: boolean;
  defaultKind?: StayEntryKind;
}) {
  const router = useRouter();
  const first = allowedKinds.includes(defaultKind) ? defaultKind : allowedKinds[0];
  const [kind, setKind] = React.useState<StayEntryKind>(first);
  const [pain, setPain] = React.useState<number | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (open) {
      setKind(allowedKinds.includes(defaultKind) ? defaultKind : allowedKinds[0]);
      setPain(null);
      setErrors({});
      setFormError(null);
    }
  }, [open, defaultKind, allowedKinds]);

  const vitals = allowVitals && kind === "VITALS";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" && v.trim() ? v : null;
    };
    startTransition(async () => {
      const res = await addEntryAction(stayId, {
        kind,
        text: get("text"),
        temperatureC: vitals ? get("temperatureC") : null,
        heartRate: vitals ? get("heartRate") : null,
        respRate: vitals ? get("respRate") : null,
        weightKg: vitals ? get("weightKg") : null,
        painScore: vitals ? pain : null,
        mucous: vitals ? get("mucous") : null,
        hydration: vitals ? get("hydration") : null,
        appetite: vitals || kind === "FEEDING" ? get("appetite") : null,
        visibleToOwner: fd.get("visibleToOwner") === "on",
        time: get("time"),
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`Anotado en la evolución de ${petName}`);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Nueva evolución" description={`Lo que viste o hiciste con ${petName} ahora.`} side="right">
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-5">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            {allowedKinds.length > 1 && (
              <div role="group" aria-label="Tipo de anotación" className="flex flex-wrap gap-2">
                {allowedKinds.map((k) => (
                  <Chip key={k} selected={kind === k} onClick={() => setKind(k)} className="h-11 px-4 text-sm sm:h-9">
                    {STAY_ENTRY_KIND_LABEL[k]}
                  </Chip>
                ))}
              </div>
            )}

            {vitals && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="Temp. (°C)" htmlFor="en-temp" error={errors.temperatureC?.[0]}>
                    <Input id="en-temp" name="temperatureC" inputMode="decimal" placeholder="38,5" className="tnum h-12 text-lg sm:h-10 sm:text-[15px]" autoFocus aria-invalid={!!errors.temperatureC} />
                  </Field>
                  <Field label="FC (lpm)" htmlFor="en-hr" error={errors.heartRate?.[0]}>
                    <Input id="en-hr" name="heartRate" inputMode="numeric" placeholder="110" className="tnum h-12 text-lg sm:h-10 sm:text-[15px]" aria-invalid={!!errors.heartRate} />
                  </Field>
                  <Field label="FR (rpm)" htmlFor="en-rr" error={errors.respRate?.[0]}>
                    <Input id="en-rr" name="respRate" inputMode="numeric" placeholder="24" className="tnum h-12 text-lg sm:h-10 sm:text-[15px]" aria-invalid={!!errors.respRate} />
                  </Field>
                  <Field label="Peso (kg)" htmlFor="en-w" error={errors.weightKg?.[0]}>
                    <Input id="en-w" name="weightKg" inputMode="decimal" placeholder="12,4" className="tnum h-12 text-lg sm:h-10 sm:text-[15px]" aria-invalid={!!errors.weightKg} />
                  </Field>
                </div>
                <fieldset>
                  <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Dolor (0 a 4)</legend>
                  <div role="radiogroup" aria-label="Dolor" className="grid grid-cols-5 gap-2">
                    {PAIN_LABEL.map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={pain === i}
                        onClick={() => setPain(pain === i ? null : i)}
                        className={cn(
                          "flex h-14 flex-col items-center justify-center rounded-control border text-[11px] font-medium leading-tight transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] sm:h-12",
                          pain === i ? "border-night bg-night text-night-fg" : "border-line-strong bg-surface text-ink-2 hover:bg-sunken",
                        )}
                      >
                        <span className="tnum text-[17px] font-semibold">{i}</span>
                        <span className="max-sm:sr-only">{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[12.5px] text-ink-3 sm:hidden">{pain !== null ? PAIN_LABEL[pain] : "Tocá un número para anotar el dolor."}</p>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Mucosas" htmlFor="en-mucous">
                    <Select id="en-mucous" name="mucous" defaultValue=""><option value="">Sin dato</option>{MUCOUS_VALUES.map((v) => <option key={v} value={v}>{MUCOUS_LABEL[v]}</option>)}</Select>
                  </Field>
                  <Field label="Hidratación" htmlFor="en-hyd">
                    <Select id="en-hyd" name="hydration" defaultValue=""><option value="">Sin dato</option>{HYDRATION_VALUES.map((v) => <option key={v} value={v}>{HYDRATION_LABEL[v]}</option>)}</Select>
                  </Field>
                  <Field label="Apetito" htmlFor="en-app">
                    <Select id="en-app" name="appetite" defaultValue=""><option value="">Sin dato</option>{APPETITE_VALUES.map((v) => <option key={v} value={v}>{APPETITE_LABEL[v]}</option>)}</Select>
                  </Field>
                </div>
              </>
            )}

            {kind === "FEEDING" && (
              <Field label="¿Cómo comió?" htmlFor="en-app2">
                <Select id="en-app2" name="appetite" defaultValue=""><option value="">Sin dato</option>{APPETITE_VALUES.map((v) => <option key={v} value={v}>{APPETITE_LABEL[v]}</option>)}</Select>
              </Field>
            )}

            <Field label={vitals ? "Notas" : kind === "FEEDING" ? "Detalle (qué y cuánto)" : "Anotación"} htmlFor="en-text" error={errors.text?.[0]}>
              <DictationTextarea id="en-text" name="text" rows={vitals ? 3 : 5} placeholder={kind === "FEEDING" ? "Ej: comió ½ lata, tomó agua" : "Cómo está, qué se hizo, qué sigue…"} aria-invalid={!!errors.text} />
            </Field>

            <div className="grid gap-3 sm:grid-cols-[150px_1fr] sm:items-end">
              <Field label="Hora (opcional)" htmlFor="en-time" hint="Vacío = ahora.">
                <Input id="en-time" name="time" type="time" className="tnum" />
              </Field>
              {allowVitals && (
                <label className="flex items-start gap-2.5 py-2 text-sm">
                  <input type="checkbox" name="visibleToOwner" className="mt-0.5 size-4" />
                  <span>
                    <span className="font-medium">Mostrar al dueño en el portal</span>
                    <span className="block text-[13px] text-ink-3">Una frase tranquilizadora, sin jerga.</span>
                  </span>
                </label>
              )}
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending} className="h-11 sm:h-10">Guardar evolución</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
