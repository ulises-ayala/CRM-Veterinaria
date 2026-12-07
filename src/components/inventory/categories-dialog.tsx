"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { createCategoryAction, deleteCategoryAction, renameCategoryAction } from "@/server/actions/catalog";

export interface CategoryOption {
  id: string;
  name: string;
  count: number;
}

/** Administración de rubros (categorías del catálogo): alta, renombrar y borrar. */
export function CategoriesDialog({ categories }: { categories: CategoryOption[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [busy, startTransition] = React.useTransition();

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    startTransition(async () => {
      const res = await createCategoryAction(name);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Rubro "${res.name}" creado`);
      setName("");
      router.refresh();
    });
  }
  function rename(id: string) {
    startTransition(async () => {
      const res = await renameCategoryAction(id, editName);
      if (!res.ok) return void toast.error(res.error);
      setEditing(null);
      toast.success("Rubro renombrado");
      router.refresh();
    });
  }
  function remove(c: CategoryOption) {
    startTransition(async () => {
      const res = await deleteCategoryAction(c.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Rubro "${c.name}" eliminado`, { description: c.count ? "Sus ítems quedaron sin rubro." : undefined });
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary"><Tags className="size-4" aria-hidden strokeWidth={1.75} /> Rubros</Button>
      </DialogTrigger>
      <DialogContent title="Rubros" description="Agrupan los productos y servicios del catálogo.">
        <DialogBody className="space-y-5">
          <form onSubmit={add} className="flex gap-2">
            <Input aria-label="Nombre del rubro nuevo" placeholder="Ej: Alimento balanceado" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" loading={busy && !editing} disabled={!name.trim()}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Agregar</Button>
          </form>
          {categories.length === 0 ? (
            <p className="rounded-control bg-sunken px-4 py-3 text-sm text-ink-2">Todavía no hay rubros. Creá el primero arriba.</p>
          ) : (
            <ul className="divide-y divide-line">
              {categories.map((c) => (
                <li key={c.id} className="flex min-h-12 items-center gap-2 py-1.5">
                  {editing === c.id ? (
                    <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); rename(c.id); }}>
                      <Input aria-label="Nuevo nombre" autoFocus value={editName} maxLength={60} onChange={(e) => setEditName(e.target.value)} />
                      <Button type="submit" size="sm" aria-label="Guardar nombre" loading={busy}><Check className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                      <Button type="button" size="sm" variant="ghost" aria-label="Cancelar" onClick={() => setEditing(null)}><X className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                    </form>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.name}</span>
                      <span className="tnum text-[13px] text-ink-3">{c.count === 1 ? "1 ítem" : `${c.count} ítems`}</span>
                      <Button size="sm" variant="ghost" aria-label={`Renombrar ${c.name}`} onClick={() => { setEditing(c.id); setEditName(c.name); }}><Pencil className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Eliminar ${c.name}`} disabled={busy} onClick={() => remove(c)}><Trash2 className="size-4" aria-hidden strokeWidth={1.75} /></Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DialogBody>
        <DialogFooter><DialogClose asChild><Button variant="ghost">Cerrar</Button></DialogClose></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
