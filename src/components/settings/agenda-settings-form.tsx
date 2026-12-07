"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Field, Input, Select } from "@/components/ui/field";
import { updateAgendaSettingsAction } from "@/server/actions/settings";
import { NOTICE_LEAD_OPTIONS } from "@/lib/constants";
import { WEEKDAY_LABEL, WEEKDAY_ORDER, type BusinessHours } from "@/lib/business-hours";
import { cn } from "@/lib/format";

const leadLabel = (h: number) => (h < 24 ? `${h} horas antes` : h === 24 ? "1 día antes (24 h)" : `${h / 24} días antes (${h} h)`);

/** Horario de atención por día + anticipación del aviso automático de turnos. */
export function AgendaSettingsForm({ hours: initial, noticeLeadHours }: { hours: BusinessHours; noticeLeadHours: number }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [hours, setHours] = React.useState<BusinessHours>(initial);
  const [lead, setLead] = React.useState(String(noticeLeadHours));
  const [error, setError] = React.useState<string | null>(null);

  const set = (wd: number, patch: Partial<{ open: string; close: string }> | null) =>
    setHours((h) => h.map((d, i) => (i !== wd ? d : patch === null ? null : { open: d?.open ?? "09:00", close: d?.close ?? "18:00", ...patch })));

  const invalid = hours.some((d) => d && d.close <= d.open);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("hours", JSON.stringify(hours));
    fd.set("noticeLeadHours", lead);
    startTransition(async () => {
      const res = await updateAgendaSettingsAction(fd);
      if (!res.ok) {
        setError(res.error);
        return void toast.error(res.error);
      }
      setError(null);
      toast.success("Horarios y avisos guardados", { description: "La agenda ya usa el nuevo horario de atención." });
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Section className="glass rounded-card p-5 sm:p-6" title="Horario de atención" description="Define las horas de la agenda y los horarios que se sugieren al agendar. Igual se puede agendar fuera de horario como sobreturno.">
        <ul className="-mx-3 divide-y divide-line">
          {WEEKDAY_ORDER.map((wd) => {
            const d = hours[wd];
            const name = WEEKDAY_LABEL[wd];
            return (
              <li key={wd} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3">
                <label className="flex w-36 items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" checked={!!d} onChange={(e) => set(wd, e.target.checked ? {} : null)} className="size-4" aria-label={`${name}: abre`} />
                  {name}
                </label>
                {d ? (
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`h-open-${wd}`}>{name}: apertura</label>
                    <Input id={`h-open-${wd}`} type="time" value={d.open} onChange={(e) => set(wd, { open: e.target.value })} className="tnum h-9 w-28" aria-invalid={d.close <= d.open} />
                    <span className="text-ink-3" aria-hidden>a</span>
                    <label className="sr-only" htmlFor={`h-close-${wd}`}>{name}: cierre</label>
                    <Input id={`h-close-${wd}`} type="time" value={d.close} onChange={(e) => set(wd, { close: e.target.value })} className="tnum h-9 w-28" aria-invalid={d.close <= d.open} />
                    {d.close <= d.open && <span role="alert" className="text-[13px] text-danger-ink">El cierre va después de la apertura</span>}
                  </div>
                ) : (
                  <span className="text-sm text-ink-3">Cerrado</span>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section className="glass rounded-card p-5 sm:p-6" title="Aviso automático de turnos" description="Un email al dueño con links para confirmar o cancelar. Se manda una sola vez por turno.">
        <Field label="¿Cuánto antes avisamos?" htmlFor="ag-lead" hint="El aviso sale en la primera corrida del job de avisos dentro de ese margen. Para anticipaciones cortas conviene que el job corra cada hora.">
          <div className="max-w-xs">
            <Select id="ag-lead" value={lead} onChange={(e) => setLead(e.target.value)}>
              {NOTICE_LEAD_OPTIONS.map((h) => <option key={h} value={h}>{leadLabel(h)}</option>)}
            </Select>
          </div>
        </Field>
      </Section>

      {error && <p role="alert" className={cn("rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink")}>{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit" size="lg" loading={pending} disabled={invalid}>Guardar cambios</Button>
      </div>
    </form>
  );
}
