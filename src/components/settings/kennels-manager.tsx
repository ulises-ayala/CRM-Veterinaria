"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, BedDouble, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { createKennelAction, deleteKennelAction, moveKennelAction, updateKennelAction } from "@/server/actions/kennels";
import { KENNEL_AREAS, KENNEL_AREA_LABEL, KENNEL_SIZES, KENNEL_SIZE_LABEL, type KennelArea, type KennelSize } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";
import { cn } from "@/lib/format";

export interface KennelRow {
  id: string;
  name: string;
  area: string;
  size: string;
  active: boolean;
  usage: number;
}

function KennelForm({ kennel, onDone }: { kennel?: KennelRow; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = kennel ? await updateKennelAction(kennel.id, fd) : await createKennelAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(kennel ? "Jaula actualizada" : `“${res.name}” quedó cargada`);
      onDone();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
        <Field label="Nombre" htmlFor="kn-name" error={errors.name?.[0]}>
          <Input id="kn-name" name="name" required autoFocus defaultValue={kennel?.name} maxLength={40} placeholder="Ej: Jaula 3, Box 1" aria-invalid={!!errors.name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Área" htmlFor="kn-area">
            <Select id="kn-area" name="area" defaultValue={kennel?.area ?? "HOSPITAL"}>
              {KENNEL_AREAS.map((a) => <option key={a} value={a}>{KENNEL_AREA_LABEL[a as KennelArea]}</option>)}
            </Select>
          </Field>
          <Field label="Tamaño" htmlFor="kn-size">
            <Select id="kn-size" name="size" defaultValue={kennel?.size ?? "M"}>
              {KENNEL_SIZES.map((s) => <option key={s} value={s}>{KENNEL_SIZE_LABEL[s as KennelSize]}</option>)}
            </Select>
          </Field>
        </div>
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="active" defaultChecked={kennel?.active ?? true} className="mt-0.5 size-4" />
          <span>
            <span className="font-medium">Disponible</span>
            <span className="block text-[13px] text-ink-3">Si la desactivás (por limpieza o reparación) deja de ofrecerse al ingresar a alguien.</span>
          </span>
        </label>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>{kennel ? "Guardar cambios" : "Agregar jaula"}</Button>
      </DialogFooter>
    </form>
  );
}

/** Jaulas y boxes de internación, aislamiento y guardería. Solo ADMIN. */
export function KennelsManager({ kennels }: { kennels: KennelRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<KennelRow | "new" | null>(null);
  const [removing, setRemoving] = React.useState<KennelRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  function move(k: KennelRow, dir: "up" | "down") {
    startTransition(async () => {
      const res = await moveKennelAction(k.id, dir);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
    });
  }

  return (
    <Section
      className="glass rounded-card p-5 sm:p-6"
      title="Jaulas y boxes"
      description={`${kennels.length} ${kennels.length === 1 ? "jaula" : "jaulas"}. Se ofrecen al internar o ingresar a la guardería y arman el mapa del tablero.`}
      action={<Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nueva jaula</Button>}
    >
      {kennels.length === 0 ? (
        <EmptyState icon={<BedDouble strokeWidth={1.75} />} title="Todavía no hay jaulas" description="Cargá las jaulas y boxes de tu clínica para saber qué lugares están libres." action={<Button onClick={() => setEditing("new")}>Agregar la primera</Button>} />
      ) : (
        <ul className="-mx-3 divide-y divide-line">
          {kennels.map((k, i) => (
            <li key={k.id} className="flex items-center gap-3 rounded-control px-3 py-3 transition-colors [@media(hover:hover)]:hover:bg-sunken">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <p className={cn("font-semibold leading-snug", !k.active && "text-ink-3")}>{k.name}</p>
                  {!k.active && <Badge tone="warn">No disponible</Badge>}
                </div>
                <p className="mt-0.5 text-[13px] text-ink-3">{KENNEL_AREA_LABEL[k.area as KennelArea] ?? k.area} · {KENNEL_SIZE_LABEL[k.size as KennelSize] ?? k.size}{k.usage > 0 ? ` · usada en ${k.usage} ${k.usage === 1 ? "estadía" : "estadías"}` : ""}</p>
              </div>
              <div className="flex shrink-0 items-center">
                <Button variant="ghost" size="icon" aria-label={`Subir ${k.name}`} disabled={i === 0 || pending} onClick={() => move(k, "up")}><ArrowUp className="size-4" strokeWidth={1.75} /></Button>
                <Button variant="ghost" size="icon" aria-label={`Bajar ${k.name}`} disabled={i === kennels.length - 1 || pending} onClick={() => move(k, "down")}><ArrowDown className="size-4" strokeWidth={1.75} /></Button>
                <DropdownMenu>
                  <DropdownTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Acciones para ${k.name}`}><MoreHorizontal className="size-[18px]" strokeWidth={1.75} /></Button>
                  </DropdownTrigger>
                  <DropdownContent>
                    <DropdownItem onSelect={() => setEditing(k)}><Pencil strokeWidth={1.75} /> Editar</DropdownItem>
                    <DropdownItem danger onSelect={() => setRemoving(k)}><Trash2 strokeWidth={1.75} /> Eliminar</DropdownItem>
                  </DropdownContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent side="right" title={editing === "new" ? "Nueva jaula" : "Editar jaula"} description="Un lugar físico donde queda un paciente o una mascota de la guardería.">
          {editing !== null && <KennelForm key={editing === "new" ? "new" : editing.id} kennel={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`¿Eliminar “${removing?.name ?? ""}”?`}
        description={removing && removing.usage > 0 ? "Ya tiene estadías en su historia, así que no se puede eliminar. Para que deje de ofrecerse, editala y marcala como no disponible." : "Se elimina de la lista. No afecta a ninguna estadía porque nunca se usó."}
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!removing) return;
            const res = await deleteKennelAction(removing.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success(`“${removing.name}” eliminada`);
            setRemoving(null);
            router.refresh();
          })
        }
      />
    </Section>
  );
}
