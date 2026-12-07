"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { createPaymentAction, deletePaymentAction, updatePaymentAction } from "@/server/actions/payments";
import {
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABEL,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  type PaymentCategory,
  type PaymentMethod,
} from "@/lib/constants";
import { formatARS, parseAmountToCents } from "@/lib/money";
import type { FieldErrors } from "@/lib/schemas";
import { ChoiceChips } from "./choice-chips";
import { ClientPicker } from "./client-picker";
import { CATEGORY_ICON, type ClientOption, type PaymentDefaults, type PaymentRowData } from "./payment-meta";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Con `payment` el diálogo edita; sin él, registra. */
  payment?: PaymentRowData | null;
  defaults?: PaymentDefaults;
  /** Sin opciones, el cliente viene fijo (`defaults.client`). */
  options?: ClientOption[];
  today: string;
  canDelete?: boolean;
}

function clientFromRow(p: PaymentRowData): ClientOption | null {
  if (p.petId) {
    return { key: `p:${p.petId}`, kind: "pet", petId: p.petId, ownerId: p.ownerId, label: p.petName ?? "Mascota", hint: p.ownerName ?? undefined, species: p.species ?? "OTHER", photoUrl: p.photoUrl };
  }
  if (p.ownerId) return { key: `o:${p.ownerId}`, kind: "owner", petId: null, ownerId: p.ownerId, label: p.ownerName ?? "Dueño" };
  return null;
}

function PaymentForm({ onOpenChange, payment, defaults, options, today, canDelete }: Omit<DialogProps, "open">) {
  const router = useRouter();
  const editing = !!payment;
  const [pending, startTransition] = React.useTransition();
  const [deleting, startDelete] = React.useTransition();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [amount, setAmount] = React.useState(payment?.amountInput ?? "");
  const [category, setCategory] = React.useState<PaymentCategory | "">((payment?.category as PaymentCategory) ?? (defaults?.category as PaymentCategory) ?? "CONSULTATION");
  const [method, setMethod] = React.useState<PaymentMethod | "">((payment?.method as PaymentMethod) ?? "CASH");
  const [client, setClient] = React.useState<ClientOption | null>(() => {
    if (payment) {
      const fromRow = clientFromRow(payment);
      return options?.find((o) => o.key === fromRow?.key) ?? fromRow;
    }
    return defaults?.client ?? null;
  });
  const [description, setDescription] = React.useState(payment?.description ?? "");
  const [date, setDate] = React.useState(payment?.dateInput ?? today);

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
    fd.set("ownerId", client?.ownerId ?? "");
    fd.set("petId", client?.petId ?? "");
    startTransition(async () => {
      const res = editing ? await updatePaymentAction(payment!.id, fd) : await createPaymentAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(`${editing ? "Cobro actualizado" : "Cobro registrado"} · ${res.amountLabel}`);
      setErrors({});
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <DialogBody className="space-y-5">
          <Field label="Monto" htmlFor="pay-amount" error={errors.amount?.[0]} hint={preview ? undefined : "En pesos. Ej: 25000 o 25.000,50"}>
            <div className="flex items-center gap-2 rounded-control border border-line-strong bg-field px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25 aria-[invalid=true]:border-danger" aria-invalid={!!errors.amount || undefined}>
              <span className="display-num text-[28px] text-ink-3" aria-hidden>$</span>
              <input
                id="pay-amount"
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                aria-invalid={!!errors.amount || undefined}
                className="display-num h-16 min-w-0 flex-1 bg-transparent text-[36px] outline-none! placeholder:text-line-strong"
              />
            </div>
            {preview && (
              <p aria-live="polite" className="tnum mt-1.5 text-[13px] text-ink-3">
                Se registra <span className="font-semibold text-ink-2">{preview}</span>
              </p>
            )}
          </Field>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Categoría</p>
            <ChoiceChips
              label="Categoría"
              value={category}
              onChange={setCategory}
              invalid={!!errors.category}
              options={PAYMENT_CATEGORIES.map((c) => ({ value: c, label: PAYMENT_CATEGORY_LABEL[c], icon: CATEGORY_ICON[c] }))}
            />
            {errors.category?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.category[0]}</p>}
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Medio de pago</p>
            <ChoiceChips
              label="Medio de pago"
              value={method}
              onChange={setMethod}
              invalid={!!errors.method}
              options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))}
            />
            {errors.method?.[0] && <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">{errors.method[0]}</p>}
          </div>

          {(options || client) && (
            <Field label="Cliente" htmlFor="pay-client" hint={client ? undefined : "Opcional. Dejalo vacío para ventas de mostrador."} error={errors.petId?.[0] ?? errors.ownerId?.[0]}>
              <ClientPicker id="pay-client" options={options} value={client} onChange={setClient} />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
            <Field label="Descripción" htmlFor="pay-desc" hint="Opcional" error={errors.description?.[0]}>
              <Input id="pay-desc" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: Consulta + vacuna, alimento 3 kg" />
            </Field>
            <Field label="Fecha" htmlFor="pay-date" error={errors.date?.[0]}>
              <Input id="pay-date" type="date" required value={date} max={today} onChange={(e) => setDate(e.target.value)} className="tnum" />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          {editing && canDelete && (
            <Button variant="ghost" className="mr-auto text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setConfirmOpen(true)}>
              <Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Eliminar
            </Button>
          )}
          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
          <Button type="submit" loading={pending}>{editing ? "Guardar cambios" : "Registrar cobro"}</Button>
        </DialogFooter>
      </form>
      {editing && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="¿Eliminar este cobro?"
          description={`Se borra el cobro de ${payment!.amountLabel} y deja de sumar en los totales. No se puede deshacer.`}
          confirmLabel="Sí, eliminar"
          danger
          loading={deleting}
          onConfirm={() =>
            startDelete(async () => {
              const res = await deletePaymentAction(payment!.id);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Cobro eliminado");
              setConfirmOpen(false);
              onOpenChange(false);
              router.refresh();
            })
          }
        />
      )}
    </>
  );
}

export function PaymentDialog({ open, onOpenChange, payment, ...rest }: DialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={payment ? "Editar cobro" : "Registrar cobro"}
        description={payment ? "Corregí lo que haga falta." : "Atención, petshop o lo que sea: queda en Movimientos."}
      >
        <PaymentForm key={payment?.id ?? "new"} payment={payment} onOpenChange={onOpenChange} {...rest} />
      </DialogContent>
    </Dialog>
  );
}

/** Botón "Registrar cobro" + diálogo. Con `openFromQuery` se abre solo con ?nuevo=1 (menú "+ Nuevo"). */
export function NewPaymentButton({
  options,
  defaults,
  today,
  label = "Registrar cobro",
  variant = "primary",
  size = "md",
  openFromQuery,
  className,
}: {
  options?: ClientOption[];
  defaults?: PaymentDefaults;
  today: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  openFromQuery?: boolean;
  className?: string;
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
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden strokeWidth={1.75} /> {label}
      </Button>
      <PaymentDialog open={open} onOpenChange={onOpenChange} options={options} defaults={defaults} today={today} />
    </>
  );
}
