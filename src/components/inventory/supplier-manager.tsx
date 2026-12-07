"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogFooter, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { deleteSupplierAction, saveSupplierAction } from "@/server/actions/catalog";
import { formatARS } from "@/lib/money";
import type { FieldErrors } from "@/lib/schemas";

export interface SupplierRow {
  id: string;
  name: string;
  taxId: string | null;
  contact: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  active: boolean;
  products: number;
  purchases: number;
  debtCents: number;
}

function SupplierForm({ supplier, onClose }: { supplier: SupplierRow | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [deleting, startDelete] = React.useTransition();
  const [confirm, setConfirm] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [active, setActive] = React.useState(supplier?.active ?? true);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("active", String(active));
    startTransition(async () => {
      const res = await saveSupplierAction(supplier?.id ?? null, fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(supplier ? "Proveedor actualizado" : `${res.name} agregado`);
      onClose();
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="space-y-5 px-6 pb-6">
          <Field label="Nombre" htmlFor="sp-name" error={errors.name?.[0]}>
            <Input id="sp-name" name="name" autoFocus defaultValue={supplier?.name} maxLength={100} placeholder="Ej: Distribuidora Sur" aria-invalid={!!errors.name || undefined} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CUIT" htmlFor="sp-tax" error={errors.taxId?.[0]}><Input id="sp-tax" name="taxId" defaultValue={supplier?.taxId ?? ""} maxLength={20} className="tnum" /></Field>
            <Field label="Persona de contacto" htmlFor="sp-contact"><Input id="sp-contact" name="contact" defaultValue={supplier?.contact ?? ""} maxLength={80} /></Field>
            <Field label="Teléfono" htmlFor="sp-phone"><Input id="sp-phone" name="phone" type="tel" defaultValue={supplier?.phone ?? ""} maxLength={40} className="tnum" /></Field>
            <Field label="Email" htmlFor="sp-email"><Input id="sp-email" name="email" type="email" defaultValue={supplier?.email ?? ""} maxLength={120} /></Field>
          </div>
          <Field label="Dirección" htmlFor="sp-addr"><Input id="sp-addr" name="address" defaultValue={supplier?.address ?? ""} maxLength={150} /></Field>
          <Field label="Notas" htmlFor="sp-notes" hint="Días de reparto, condiciones de pago…"><Textarea id="sp-notes" name="notes" rows={2} defaultValue={supplier?.notes ?? ""} maxLength={500} /></Field>
          {supplier && (
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand-700)]" checked={active} onChange={(e) => setActive(e.target.checked)} />
              <span><span className="font-medium">Activo</span><span className="block text-[13px] text-ink-3">Los inactivos no aparecen al cargar compras.</span></span>
            </label>
          )}
        </DialogBody>
        <DialogFooter>
          {supplier && (
            <Button variant="ghost" className="mr-auto text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setConfirm(true)}><Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Eliminar</Button>
          )}
          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
          <Button type="submit" loading={pending}>{supplier ? "Guardar cambios" : "Agregar proveedor"}</Button>
        </DialogFooter>
      </form>
      {supplier && (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={`¿Eliminar ${supplier.name}?`}
          description="Si tiene compras registradas, no se borra: queda inactivo y el historial se conserva."
          confirmLabel="Sí, eliminar"
          danger
          loading={deleting}
          onConfirm={() =>
            startDelete(async () => {
              const res = await deleteSupplierAction(supplier.id);
              if (!res.ok) return void toast.error(res.error);
              toast.success(res.deleted ? "Proveedor eliminado" : "Tenía compras: quedó inactivo");
              setConfirm(false);
              onClose();
              router.refresh();
            })
          }
        />
      )}
    </>
  );
}

export function SupplierManager({ suppliers }: { suppliers: SupplierRow[] }) {
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SupplierRow | null>(null);
  function show(s: SupplierRow | null) {
    setEditing(s);
    setOpen(true);
  }
  return (
    <>
      <div className="mb-5 flex justify-end">
        <Button onClick={() => show(null)}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo proveedor</Button>
      </div>
      {suppliers.length > 0 && (
        <ul className="glass divide-y divide-line rounded-card px-2 py-1.5 sm:px-3">
          {suppliers.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-control px-3 py-3.5 transition-colors hover:bg-sunken">
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-2 text-[15px] font-medium"><span className="truncate">{s.name}</span>{!s.active && <Badge>Inactivo</Badge>}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-ink-3">
                  {s.contact && <span>{s.contact}</span>}
                  {s.phone && <span className="tnum inline-flex items-center gap-1"><Phone className="size-3" aria-hidden strokeWidth={1.75} />{s.phone}</span>}
                  {s.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" aria-hidden strokeWidth={1.75} />{s.email}</span>}
                  <span>{s.products === 1 ? "1 producto" : `${s.products} productos`}</span>
                </p>
              </div>
              <div className="shrink-0 text-right">
                {s.debtCents > 0 ? (
                  <Link href={`/panel/inventario/compras?proveedor=${s.id}&deuda=1`} className="tnum block text-[15px] font-medium text-warn-ink underline-offset-2 hover:underline">Debés {formatARS(s.debtCents)}</Link>
                ) : (
                  <span className="text-[13px] text-ink-3">{s.purchases === 1 ? "1 compra" : `${s.purchases} compras`}</span>
                )}
              </div>
              <Button size="icon" variant="ghost" aria-label={`Editar ${s.name}`} onClick={() => show(s)}><Pencil className="size-4" aria-hidden strokeWidth={1.75} /></Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <SheetContent title={editing ? "Editar proveedor" : "Nuevo proveedor"} description={editing ? editing.name : "A quién le comprás mercadería."}>
          <SupplierForm key={editing?.id ?? "new"} supplier={editing} onClose={() => setOpen(false)} />
        </SheetContent>
      </Dialog>
    </>
  );
}
