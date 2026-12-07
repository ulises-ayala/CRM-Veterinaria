"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Info, MoreHorizontal, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { createEventTypeAction, deleteEventTypeAction, updateEventTypeAction } from "@/server/actions/settings";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABEL, SPECIES, SPECIES_LABEL, SPECIES_PLURAL, type EventCategory, type Species } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { ShieldPlus } from "lucide-react";

export interface EventTypeRow {
  id: string;
  name: string;
  category: string;
  species: string | null;
  repeatEveryDays: number | null;
  active: boolean;
  eventCount: number;
}

const QUICK_DAYS = [30, 90, 180, 365];

function speciesLabel(csv: string | null) {
  if (!csv) return "Todas las especies";
  return csv.split(",").map((s) => SPECIES_PLURAL[s as Species] ?? s).join(", ");
}

function repeatLabel(d: number | null) {
  if (d == null) return "No se repite";
  if (d % 365 === 0) return d === 365 ? "Cada año" : `Cada ${d / 365} años`;
  if (d % 30 === 0) return d === 30 ? "Cada mes" : `Cada ${d / 30} meses (${d} días)`;
  return `Cada ${d} días`;
}

function TypeForm({ type, onDone }: { type?: EventTypeRow; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [allSpecies, setAllSpecies] = React.useState(type ? type.species === null : true);
  const [repeats, setRepeats] = React.useState(type ? type.repeatEveryDays != null : true);
  const [days, setDays] = React.useState(String(type?.repeatEveryDays ?? 365));
  const selected = new Set(type?.species?.split(",") ?? []);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = type ? await updateEventTypeAction(type.id, fd) : await createEventTypeAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(type ? "Plan actualizado" : `“${res.name}” se sumó al plan sanitario`);
      onDone();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
        <Field label="Nombre" htmlFor="t-name" error={errors.name?.[0]}>
          <Input id="t-name" name="name" required autoFocus defaultValue={type?.name} placeholder="Ej: Antirrábica" aria-invalid={!!errors.name} />
        </Field>
        <Field label="Categoría" htmlFor="t-cat" error={errors.category?.[0]}>
          <Select id="t-cat" name="category" defaultValue={type?.category ?? "VACCINE"}>
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{EVENT_CATEGORY_LABEL[c as EventCategory]}</option>)}
          </Select>
        </Field>

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Especies a las que aplica</legend>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="allSpecies" checked={allSpecies} onChange={(e) => setAllSpecies(e.target.checked)} className="size-4" />
            Todas las especies
          </label>
          {!allSpecies && (
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {SPECIES.map((s) => (
                <label key={s} className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" name="species" value={s} defaultChecked={selected.has(s)} className="size-4" />
                  {SPECIES_LABEL[s]}
                </label>
              ))}
            </div>
          )}
          {errors.species?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.species[0]}</p>}
        </fieldset>

        <fieldset className="rounded-card border border-line bg-paper/60 p-4">
          <legend className="px-1.5 text-[13px] font-medium text-ink-2">Repetición</legend>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" name="repeats" checked={repeats} onChange={(e) => setRepeats(e.target.checked)} className="mt-0.5 size-4" />
            <span>
              <span className="font-medium">Se repite</span>
              <span className="block text-[13px] text-ink-3">Al registrarlo, se agenda solo el próximo recordatorio.</span>
            </span>
          </label>
          {repeats && (
            <div className="mt-4">
              <Field label="Cada cuántos días" htmlFor="t-days" error={errors.repeatEveryDays?.[0]}>
                <Input id="t-days" name="repeatEveryDays" type="number" inputMode="numeric" min={1} max={3650} value={days} onChange={(e) => setDays(e.target.value)} className="w-32" aria-invalid={!!errors.repeatEveryDays} />
              </Field>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_DAYS.map((d) => (
                  <Button key={d} size="sm" variant={days === String(d) ? "soft" : "secondary"} onClick={() => setDays(String(d))}>
                    {repeatLabel(d)}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </fieldset>

        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="active" defaultChecked={type?.active ?? true} className="mt-0.5 size-4" />
          <span>
            <span className="font-medium">Activo</span>
            <span className="block text-[13px] text-ink-3">Si lo desactivás deja de aparecer al registrar eventos, pero el historial se conserva.</span>
          </span>
        </label>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>{type ? "Guardar cambios" : "Agregar al plan"}</Button>
      </DialogFooter>
    </form>
  );
}

export function EventTypesManager({ types }: { types: EventTypeRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<EventTypeRow | "new" | null>(null);
  const [removing, setRemoving] = React.useState<EventTypeRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <div className="space-y-3">
      <div className="glass-accent flex gap-3.5 rounded-card p-5 text-[14px] leading-relaxed text-ink-2 sm:p-6">
        <Info className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden strokeWidth={1.75} />
        <div>
          <p className="font-semibold text-ink">¿Qué significa “se repite”?</p>
          <p className="mt-1">
            Es lo que hace que los recordatorios se generen solos. Si la <strong>Antirrábica se repite cada 365 días</strong>, cuando registrás una vacuna Huella agenda el próximo aviso para un año después y cierra el anterior. Los tipos que <strong>no se repiten</strong> (una consulta, una cirugía) quedan en el historial sin generar aviso.
          </p>
        </div>
      </div>

      <Section
        className="glass rounded-card p-5 sm:p-6"
        title="Plan sanitario"
        description={`${types.length} tipos de evento. Es la lista que ves al registrar algo en la ficha de una mascota.`}
        action={<Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo tipo</Button>}
      >
        {types.length === 0 ? (
          <EmptyState icon={<ShieldPlus strokeWidth={1.75} />} title="Todavía no hay plan sanitario" description="Agregá las vacunas y controles que ofrece tu clínica y cada cuánto se repiten." action={<Button onClick={() => setEditing("new")}>Agregar el primero</Button>} />
        ) : (
          <div className="space-y-8">
            {EVENT_CATEGORIES.map((cat) => {
              const items = types.filter((t) => t.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{EVENT_CATEGORY_LABEL[cat as EventCategory] ?? cat}</h3>
                  <ul className="-mx-3 divide-y divide-line">
                    {items.map((t) => (
                      <li key={t.id} className="flex items-center gap-3 rounded-control px-3 py-3 transition-colors [@media(hover:hover)]:hover:bg-sunken">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <p className={`font-medium leading-snug ${t.active ? "" : "text-ink-3"}`}>{t.name}</p>
                            {!t.active && <Badge tone="warn">Desactivado</Badge>}
                          </div>
                          <p className="mt-0.5 text-[13px] text-ink-3">{speciesLabel(t.species)}</p>
                        </div>
                        <Badge tone={t.repeatEveryDays != null ? "brand" : "neutral"} className="shrink-0">
                          <Repeat className="size-3" aria-hidden strokeWidth={1.75} />{repeatLabel(t.repeatEveryDays)}
                        </Badge>
                        <DropdownMenu>
                          <DropdownTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Acciones para ${t.name}`}><MoreHorizontal className="size-[18px]" strokeWidth={1.75} /></Button>
                          </DropdownTrigger>
                          <DropdownContent>
                            <DropdownItem onSelect={() => setEditing(t)}><Pencil strokeWidth={1.75} /> Editar</DropdownItem>
                            <DropdownItem danger onSelect={() => setRemoving(t)}><Trash2 strokeWidth={1.75} /> Eliminar</DropdownItem>
                          </DropdownContent>
                        </DropdownMenu>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent side="right" title={editing === "new" ? "Nuevo tipo de evento" : "Editar tipo de evento"} description="Parte del plan sanitario de tu clínica.">
          {editing !== null && <TypeForm key={editing === "new" ? "new" : editing.id} type={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`¿Eliminar “${removing?.name ?? ""}”?`}
        description={
          removing && removing.eventCount > 0
            ? `Ya se registró ${removing.eventCount} ${removing.eventCount === 1 ? "vez" : "veces"}, así que no se puede eliminar. Para que deje de aparecer, editalo y desactivalo.`
            : "Se elimina del plan sanitario. No afecta a ningún historial porque nunca se usó."
        }
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!removing) return;
            const res = await deleteEventTypeAction(removing.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success(`“${removing.name}” eliminado`);
            setRemoving(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}
