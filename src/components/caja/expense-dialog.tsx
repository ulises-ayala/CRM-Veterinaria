"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { ChoiceChips } from "@/components/finance/choice-chips";
import { createExpenseAction, deleteExpenseAction, updateExpenseAction } from "@/server/actions/cash";
import { EXPENSE_CATEGORY_LABEL, PAYMENT_METHODS, PAYMENT_METHOD_LABEL, type ExpenseCategory, type PaymentMethod } from "@/lib/constants";
import { formatARS, parseAmountToCents } from "@/lib/money";
import type { FieldErrors } from "@/lib/schemas";
import { EXPENSE_ICON, type ExpenseRowData } from "./expense-meta";

interface FormProps {
  expense?: ExpenseRowData | null;
  categories: ExpenseCategory[];
  suppliers?: { id: string; name: string }[];
  today: string;
  /** Quien no administra solo carga egresos de hoy. */
  todayOnly?: boolean;
  canDelete?: boolean;
  onOpenChange: (o: boolean) => void;
}

function ExpenseForm({ expense, categories, suppliers, today, todayOnly, canDelete, onOpenChange }: FormProps) {
  const router = useRouter();
  const editing = !!expense;
  const [pending, startTransition] = React.useTransition();
  const [deleting, startDelete] = React.useTransition();
  const [confirm, setConfirm] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [amount, setAmount] = React.useState(expense?.amountInput ?? "");
  const [category, setCategory] = React.useState<ExpenseCategory | "">((expense?.category as ExpenseCategory) ?? "");
  const [method, setMethod] = React.useState<PaymentMethod | "">((expense?.method as PaymentMethod) ?? "CASH");
  const [description, setDescription] = React.useState(expense?.description ?? "");
  const [date, setDate] = React.useState(expense?.dateInput ?? today);
  const [supplierId, setSupplierId] = React.useState(expense?.supplierId ?? "");
  const cents = parseAmountToCents(amount);
  const preview = cents && cents > 0 ? formatARS(cents) : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("amount", amount.trim());
    fd.set("category", category);
    fd.set("method", method);
    fd.set("description", description);
    fd.set("date", date);
    fd.set("supplierId", supplierId);
    startTransition(async () => {
      const res = editing ? await updateExpenseAction(expense!.id, fd) : await createExpenseAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(`${editing ? "Egreso actualizado" : "Egreso registrado"} · ${res.amountLabel}`);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <DialogBody className="space-y-5">
          <Field label="Monto" htmlFor="exp-amount" error={errors.amount?.[0]} hint={preview ? undefined : "En pesos. Ej: 25000 o 25.000,50"}>
            <div className="flex items-center gap-2 rounded-control border border-line-strong bg-field px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25" aria-invalid={!!errors.amount || undefined}>
              <span className="display-num text-[28px] text-ink-3" aria-hidden>$</span>
              <input id="exp-amount" autoFocus inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="display-num h-16 min-w-0 flex-1 bg-transparent text-[36px] outline-none! placeholder:text-line-strong" />
            </div>
            {preview && <p aria-live="polite" className="tnum mt-1.5 text-[13px] text-ink-3">Se registra <span className="font-semibold text-ink-2">{preview}</span></p>}
          </Field>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Concepto</p>
            <ChoiceChips label="Concepto" value={category} onChange={setCategory} invalid={!!errors.category} options={categories.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c], icon: EXPENSE_ICON[c] }))} />
            {errors.category?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.category[0]}</p>}
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Medio de pago</p>
            <ChoiceChips label="Medio de pago" value={method} onChange={setMethod} invalid={!!errors.method} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))} />
          </div>
          {suppliers && suppliers.length > 0 && (
            <Field label="Proveedor" htmlFor="exp-supplier" hint="Opcional. Para asociar el gasto a un proveedor.">
              <Select id="exp-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Sin proveedor</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
            <Field label="Descripción" htmlFor="exp-desc" hint="Opcional" error={errors.description?.[0]}>
              <Input id="exp-desc" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: Alquiler de diciembre, gasas y guantes" />
            </Field>
            <Field label="Fecha" htmlFor="exp-date" error={errors.date?.[0]}>
              <Input id="exp-date" type="date" required value={date} max={today} min={todayOnly ? today : undefined} disabled={todayOnly} onChange={(e) => setDate(e.target.value)} className="tnum" />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          {editing && canDelete && (
            <Button variant="ghost" className="mr-auto text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setConfirm(true)}>
              <Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Eliminar
            </Button>
          )}
          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
          <Button type="submit" loading={pending}>{editing ? "Guardar cambios" : "Registrar egreso"}</Button>
        </DialogFooter>
      </form>
      {editing && (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="¿Eliminar este egreso?"
          description={`Se borra el egreso de ${expense!.amountLabel} y deja de restar en los totales. No se puede deshacer.`}
          confirmLabel="Sí, eliminar"
          danger
          loading={deleting}
          onConfirm={() =>
            startDelete(async () => {
              const res = await deleteExpenseAction(expense!.id);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Egreso eliminado");
              setConfirm(false);
              onOpenChange(false);
              router.refresh();
            })
          }
        />
      )}
    </>
  );
}

export function ExpenseDialog({ open, onOpenChange, expense, ...rest }: Omit<FormProps, "expense"> & { open: boolean; expense?: ExpenseRowData | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={expense ? "Editar egreso" : "Registrar egreso"} description={expense ? "Corregí lo que haga falta." : "Alquiler, sueldos, insumos o lo que sea: resta de la caja."}>
        <ExpenseForm key={expense?.id ?? "new"} expense={expense} onOpenChange={onOpenChange} {...rest} />
      </DialogContent>
    </Dialog>
  );
}

/** Botón "Registrar egreso" + diálogo. Con `openFromQuery` se abre solo con ?nuevo=1 (menú "+ Nuevo"). */
export function NewExpenseButton({
  categories,
  suppliers,
  today,
  todayOnly,
  label = "Registrar egreso",
  variant = "primary",
  openFromQuery,
}: {
  categories: ExpenseCategory[];
  suppliers?: { id: string; name: string }[];
  today: string;
  todayOnly?: boolean;
  label?: string;
  variant?: ButtonProps["variant"];
  openFromQuery?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fromQuery = !!openFromQuery && params.get("nuevo") === "1";
  const [open, setOpen] = React.useState(fromQuery);
  React.useEffect(() => {
    if (fromQuery) setOpen(true);
  }, [fromQuery]);
  function onOpenChange(o: boolean) {
    setOpen(o);
    if (!o && openFromQuery && params.get("nuevo")) {
      const next = new URLSearchParams(params.toString());
      next.delete("nuevo");
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    }
  }
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden strokeWidth={1.75} /> {label}
      </Button>
      <ExpenseDialog open={open} onOpenChange={onOpenChange} categories={categories} suppliers={suppliers} today={today} todayOnly={todayOnly} />
    </>
  );
}
