"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CalendarClock, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { serviceDot } from "@/components/agenda/service-colors";
import {
  createServiceTypeAction,
  deleteServiceTypeAction,
  moveServiceTypeAction,
  updateServiceTypeAction,
} from "@/server/actions/settings";
import { SERVICE_AREAS, SERVICE_AREA_LABEL, SERVICE_COLORS, SERVICE_COLOR_LABEL, type ServiceArea, type ServiceColor } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";

export interface ServiceTypeRow {
  id: string;
  name: string;
  area: string;
  defaultDurationMin: number;
  color: string;
  productId: string | null;
  productName: string | null;
  priceCents: number | null;
  active: boolean;
  usage: number;
}

export interface ServiceProductOption {
  id: string;
  name: string;
  priceCents: number;
}

function durationLabel(n: number) {
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function TypeForm({ type, products, onDone }: { type?: ServiceTypeRow; products: ServiceProductOption[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [color, setColor] = React.useState<string>(type?.color ?? "brand");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = type ? await updateServiceTypeAction(type.id, fd) : await createServiceTypeAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(type ? "Servicio actualizado" : `“${res.name}” se sumó a la agenda`);
      onDone();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
        <Field label="Nombre" htmlFor="st-name" error={errors.name?.[0]}>
          <Input id="st-name" name="name" required autoFocus defaultValue={type?.name} placeholder="Ej: Baño medicado" aria-invalid={!!errors.name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Área" htmlFor="st-area" error={errors.area?.[0]} hint="Define la cola de la sala de espera y el filtro de la agenda.">
            <Select id="st-area" name="area" defaultValue={type?.area ?? "CONSULT"}>
              {SERVICE_AREAS.map((a) => <option key={a} value={a}>{SERVICE_AREA_LABEL[a as ServiceArea]}</option>)}
            </Select>
          </Field>
          <Field label="Duración habitual (min)" htmlFor="st-dur" error={errors.defaultDurationMin?.[0]} hint="Se completa sola al agendar.">
            <Input id="st-dur" name="defaultDurationMin" type="number" inputMode="numeric" min={5} max={480} step={5} required defaultValue={type?.defaultDurationMin ?? 30} className="tnum w-28" aria-invalid={!!errors.defaultDurationMin} />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Color en la agenda</legend>
          <input type="hidden" name="color" value={color} />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color en la agenda">
            {SERVICE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                onClick={() => setColor(c)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.96]",
                  color === c ? "border-night bg-night text-night-fg" : "border-line-strong bg-field text-ink-2 hover:bg-white",
                )}
              >
                <span className={cn("size-3 rounded-full", serviceDot(c))} aria-hidden />
                {SERVICE_COLOR_LABEL[c as ServiceColor]}
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Servicio del catálogo (opcional)" htmlFor="st-prod" error={errors.productId?.[0]} hint="Si lo vinculás, el precio sale del catálogo al cobrar.">
          <Select id="st-prod" name="productId" defaultValue={type?.productId ?? ""}>
            <option value="">Sin vincular</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatARS(p.priceCents)}</option>)}
          </Select>
        </Field>

        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="active" defaultChecked={type?.active ?? true} className="mt-0.5 size-4" />
          <span>
            <span className="font-medium">Activo</span>
            <span className="block text-[13px] text-ink-3">Si lo desactivás deja de aparecer al agendar, pero los turnos que ya lo usan se conservan.</span>
          </span>
        </label>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>{type ? "Guardar cambios" : "Agregar servicio"}</Button>
      </DialogFooter>
    </form>
  );
}

export function ServiceTypesManager({ types, products }: { types: ServiceTypeRow[]; products: ServiceProductOption[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<ServiceTypeRow | "new" | null>(null);
  const [removing, setRemoving] = React.useState<ServiceTypeRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  function move(t: ServiceTypeRow, dir: "up" | "down") {
    startTransition(async () => {
      const res = await moveServiceTypeAction(t.id, dir);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
    });
  }

  return (
    <Section
      className="glass rounded-card p-5 sm:p-6"
      title="Tipos de servicio"
      description={`${types.length} ${types.length === 1 ? "tipo" : "tipos"}. Es la lista que ves al agendar un turno; el orden es el de esta lista.`}
      action={<Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo servicio</Button>}
    >
      {types.length === 0 ? (
        <EmptyState icon={<CalendarClock strokeWidth={1.75} />} title="Todavía no hay tipos de servicio" description="Cargá lo que ofrece tu clínica (consulta, baño, radiografía…) para agendar más rápido y armar las colas de la sala." action={<Button onClick={() => setEditing("new")}>Agregar el primero</Button>} />
      ) : (
        <ul className="-mx-3 divide-y divide-line">
          {types.map((t, i) => (
            <li key={t.id} className="flex items-center gap-3 rounded-control px-3 py-3 transition-colors [@media(hover:hover)]:hover:bg-sunken">
              <span className={cn("size-3 shrink-0 rounded-full", serviceDot(t.color))} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <p className={cn("font-semibold leading-snug", !t.active && "text-ink-3")}>{t.name}</p>
                  {!t.active && <Badge tone="warn">Desactivado</Badge>}
                </div>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {SERVICE_AREA_LABEL[t.area as ServiceArea] ?? t.area} · <span className="tnum">{durationLabel(t.defaultDurationMin)}</span>
                  {t.productName && <> · {t.productName}{t.priceCents != null && <> ({formatARS(t.priceCents)})</>}</>}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <Button variant="ghost" size="icon" aria-label={`Subir ${t.name}`} disabled={i === 0 || pending} onClick={() => move(t, "up")}><ArrowUp className="size-4" strokeWidth={1.75} /></Button>
                <Button variant="ghost" size="icon" aria-label={`Bajar ${t.name}`} disabled={i === types.length - 1 || pending} onClick={() => move(t, "down")}><ArrowDown className="size-4" strokeWidth={1.75} /></Button>
                <DropdownMenu>
                  <DropdownTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Acciones para ${t.name}`}><MoreHorizontal className="size-[18px]" strokeWidth={1.75} /></Button>
                  </DropdownTrigger>
                  <DropdownContent>
                    <DropdownItem onSelect={() => setEditing(t)}><Pencil strokeWidth={1.75} /> Editar</DropdownItem>
                    <DropdownItem danger onSelect={() => setRemoving(t)}><Trash2 strokeWidth={1.75} /> Eliminar</DropdownItem>
                  </DropdownContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent side="right" title={editing === "new" ? "Nuevo tipo de servicio" : "Editar tipo de servicio"} description="Aparece al agendar turnos y organiza la sala de espera.">
          {editing !== null && <TypeForm key={editing === "new" ? "new" : editing.id} type={editing === "new" ? undefined : editing} products={products} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`¿Eliminar “${removing?.name ?? ""}”?`}
        description={
          removing && removing.usage > 0
            ? `Ya se usó en ${removing.usage} ${removing.usage === 1 ? "turno" : "turnos"}, así que no se puede eliminar. Para que deje de aparecer, editalo y desactivalo.`
            : "Se elimina de la lista. No afecta a ningún turno porque nunca se usó."
        }
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!removing) return;
            const res = await deleteServiceTypeAction(removing.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success(`“${removing.name}” eliminado`);
            setRemoving(null);
            router.refresh();
          })
        }
      />
    </Section>
  );
}
