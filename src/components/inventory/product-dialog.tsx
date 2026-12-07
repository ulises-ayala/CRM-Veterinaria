"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogFooter, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { ChoiceChips } from "@/components/finance/choice-chips";
import { CATEGORY_ICON } from "@/components/finance/payment-meta";
import { createProductAction, deleteProductAction, updateProductAction } from "@/server/actions/catalog";
import { DEFAULT_PAYMENT_CATEGORY, PAYMENT_CATEGORIES, PAYMENT_CATEGORY_LABEL, UNIT_LABELS, type PaymentCategory, type ProductKind } from "@/lib/constants";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";
import { marginPct, priceFromMargin, promoPrice, qtyToInput } from "@/lib/sales-math";
import type { FieldErrors } from "@/lib/schemas";

/** Producto o servicio tal como lo necesitan las pantallas de inventario (serializable). */
export interface ProductRow {
  id: string;
  kind: string;
  code: string;
  barcode: string | null;
  name: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  priceCents: number;
  costCents: number;
  promoDiscountPct: number;
  priceMode: string;
  descriptionMode: string;
  unitMode: string;
  unitLabel: string;
  trackStock: boolean;
  stockMilli: number;
  minStockMilli: number;
  maxStockMilli: number | null;
  paymentCategory: string;
  active: boolean;
}

export interface Option {
  id: string;
  name: string;
}

interface FormProps {
  product?: ProductRow | null;
  categories: Option[];
  suppliers: Option[];
  onOpenChange: (open: boolean) => void;
  /** Con kind inicial para "Nuevo servicio". */
  defaultKind?: ProductKind;
  /** Callback después de guardar (ej: ir a la ficha del producto creado). */
  onSaved?: (id: string) => void;
}

function ProductForm({ product, categories, suppliers, onOpenChange, defaultKind = "PRODUCT" }: FormProps) {
  const router = useRouter();
  const editing = !!product;
  const [pending, startTransition] = React.useTransition();
  const [deleting, startDelete] = React.useTransition();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [kind, setKind] = React.useState<ProductKind>((product?.kind as ProductKind) ?? defaultKind);
  const [name, setName] = React.useState(product?.name ?? "");
  const [code, setCode] = React.useState(product?.code ?? "");
  const [barcode, setBarcode] = React.useState(product?.barcode ?? "");
  const [description, setDescription] = React.useState(product?.description ?? "");
  const [categoryId, setCategoryId] = React.useState(product?.categoryId ?? "");
  const [supplierId, setSupplierId] = React.useState(product?.supplierId ?? "");
  const [priceMode, setPriceMode] = React.useState(product?.priceMode ?? "FIXED");
  const [descMode, setDescMode] = React.useState(product?.descriptionMode ?? "FIXED");
  const [price, setPrice] = React.useState(product && product.priceCents ? centsToInput(product.priceCents) : "");
  const [cost, setCost] = React.useState(product && product.costCents ? centsToInput(product.costCents) : "");
  const [promo, setPromo] = React.useState(product && product.promoDiscountPct ? String(product.promoDiscountPct) : "");
  const [unitMode, setUnitMode] = React.useState(product?.unitMode ?? "UNIT");
  const [unitLabel, setUnitLabel] = React.useState(product && product.unitLabel !== "u" ? product.unitLabel : "kg");
  const [trackStock, setTrackStock] = React.useState(product?.trackStock ?? true);
  const [minStock, setMinStock] = React.useState(product && product.minStockMilli ? qtyToInput(product.minStockMilli) : "");
  const [maxStock, setMaxStock] = React.useState(product?.maxStockMilli ? qtyToInput(product.maxStockMilli) : "");
  const [initial, setInitial] = React.useState("");
  const [paymentCategory, setPaymentCategory] = React.useState<PaymentCategory>((product?.paymentCategory as PaymentCategory) ?? DEFAULT_PAYMENT_CATEGORY[kind]);
  const [active, setActive] = React.useState(product?.active ?? true);

  const isService = kind === "SERVICE";
  const priceCents = parseAmountToCents(price) ?? 0;
  const costCents = parseAmountToCents(cost) ?? 0;
  const margin = costCents > 0 && priceCents > 0 ? marginPct(costCents, priceCents) : null;
  const promoN = Number(promo || 0);
  const finalPrice = priceMode === "FIXED" && priceCents > 0 && promoN > 0 && promoN <= 100 ? promoPrice(priceCents, promoN) : null;

  function changeKind(k: ProductKind) {
    setKind(k);
    // Si la categoría de cobro era la que sugería el tipo anterior, pasa a la del nuevo.
    if (paymentCategory === DEFAULT_PAYMENT_CATEGORY[kind]) setPaymentCategory(DEFAULT_PAYMENT_CATEGORY[k]);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    const set = (k: string, v: string) => fd.set(k, v);
    set("kind", kind);
    set("name", name);
    set("code", code);
    set("barcode", barcode);
    set("description", description);
    set("categoryId", categoryId);
    set("supplierId", supplierId);
    set("price", priceMode === "OPEN" ? "" : price);
    set("cost", cost);
    set("promoPct", priceMode === "OPEN" ? "" : promo);
    set("priceMode", priceMode);
    set("descriptionMode", isService ? descMode : "FIXED");
    set("unitMode", isService ? "UNIT" : unitMode);
    set("unitLabel", !isService && unitMode === "FRACTIONAL" ? unitLabel : "u");
    set("trackStock", String(!isService && trackStock));
    set("minStock", minStock);
    set("maxStock", maxStock);
    set("initialStock", initial);
    set("paymentCategory", paymentCategory);
    set("active", String(active));
    startTransition(async () => {
      const res = editing ? await updateProductAction(product!.id, fd) : await createProductAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(editing ? `${res.name} actualizado` : `${res.name} agregado al catálogo`, { description: `Código ${res.code}` });
      setErrors({});
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <DialogBody className="space-y-7 px-6 pb-6">
          <Segmented<ProductKind>
            label="Tipo"
            value={kind}
            onChange={changeKind}
            options={[{ value: "PRODUCT", label: "Producto" }, { value: "SERVICE", label: "Servicio" }]}
          />

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
            <Field label="Nombre" htmlFor="pr-name" error={errors.name?.[0]}>
              <Input id="pr-name" autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder={isService ? "Ej: Consulta general" : "Ej: Royal Canin Adulto 15 kg"} aria-invalid={!!errors.name || undefined} />
            </Field>
            <Field label="Código" htmlFor="pr-code" hint={editing ? undefined : "Vacío: se genera solo."} error={errors.code?.[0]}>
              <Input id="pr-code" value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} className="tnum" />
            </Field>
          </div>

          {!isService && (
            <Field label="Código de barras" htmlFor="pr-barcode" hint="Con el lector, hacé clic acá y escaneá." error={errors.barcode?.[0]}>
              <Input id="pr-barcode" inputMode="numeric" value={barcode} maxLength={40} onChange={(e) => setBarcode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} className="tnum" />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rubro" htmlFor="pr-cat">
              <Select id="pr-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Sin rubro</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            {!isService && (
              <Field label="Proveedor" htmlFor="pr-sup">
                <Select id="pr-sup" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Sin proveedor</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            )}
          </div>

          <section aria-labelledby="pr-price-h" className="space-y-4 border-t border-line pt-6">
            <h3 id="pr-price-h" className="text-[17px]">Precio</h3>
            <Segmented
              label="Modo de precio"
              value={priceMode}
              onChange={setPriceMode}
              options={[{ value: "FIXED", label: "Precio fijo" }, { value: "OPEN", label: "Precio abierto" }]}
            />
            {priceMode === "OPEN" ? (
              <p className="rounded-control bg-sunken px-3.5 py-3 text-sm text-ink-2">El precio se escribe al vender. Sirve para servicios a medida o artículos varios.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={unitMode === "FRACTIONAL" && !isService ? `Precio por ${unitLabel}` : "Precio de venta"} htmlFor="pr-price" error={errors.price?.[0]}>
                  <Input id="pr-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" className="tnum" aria-invalid={!!errors.price || undefined} />
                </Field>
                {!isService && (
                  <Field label="Costo" htmlFor="pr-cost" error={errors.cost?.[0]}>
                    <Input id="pr-cost" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" className="tnum" />
                  </Field>
                )}
                <Field label="Descuento promo %" htmlFor="pr-promo" hint={finalPrice ? `Se vende a ${formatARS(finalPrice)}` : "Opcional"} error={errors.promoPct?.[0]}>
                  <Input id="pr-promo" inputMode="numeric" value={promo} onChange={(e) => setPromo(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} placeholder="0" className="tnum" />
                </Field>
              </div>
            )}
            {!isService && priceMode === "FIXED" && costCents > 0 && (
              <div className="flex flex-wrap items-end gap-4">
                <Field label="Margen sobre el costo" htmlFor="pr-margin" className="!w-40">
                  <div className="relative">
                    <Input
                      id="pr-margin"
                      inputMode="decimal"
                      value={margin === null ? "" : String(margin).replace(".", ",")}
                      onChange={(e) => {
                        const m = Number(e.target.value.replace(",", "."));
                        if (Number.isFinite(m) && m >= 0 && costCents > 0) setPrice(centsToInput(priceFromMargin(costCents, m)));
                      }}
                      className="tnum pr-8"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-3" aria-hidden>%</span>
                  </div>
                </Field>
                <p className="pb-2.5 text-[13px] text-ink-3">Cambiá el margen y el precio se recalcula (a pesos enteros).</p>
              </div>
            )}
            {isService && (
              <>
                <p className="text-[13px] font-medium text-ink-2">Descripción en el comprobante</p>
                <Segmented
                  label="Descripción"
                  value={descMode}
                  onChange={setDescMode}
                  options={[{ value: "FIXED", label: "Siempre la misma" }, { value: "OPEN", label: "Se escribe al vender" }]}
                />
              </>
            )}
          </section>

          {!isService && (
            <section aria-labelledby="pr-stock-h" className="space-y-4 border-t border-line pt-6">
              <h3 id="pr-stock-h" className="text-[17px]">Stock y unidad</h3>
              <Segmented
                label="Cómo se vende"
                value={unitMode}
                onChange={setUnitMode}
                options={[{ value: "UNIT", label: "Por unidad" }, { value: "FRACTIONAL", label: "Fraccionable (kg, l…)" }]}
              />
              {unitMode === "FRACTIONAL" && (
                <Field label="Unidad" htmlFor="pr-unit" hint="El precio es por esta unidad. Se vende en fracciones (1,5 kg).">
                  <div className="w-40">
                    <Select id="pr-unit" value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)}>
                      {UNIT_LABELS.filter((u) => u !== "u").map((u) => <option key={u} value={u}>{u}</option>)}
                    </Select>
                  </div>
                </Field>
              )}
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand-700)]" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
                <span><span className="font-medium">Llevar control de stock</span><span className="block text-[13px] text-ink-3">Descuenta al vender, suma al comprar y avisa cuando queda poco.</span></span>
              </label>
              {trackStock && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={`Stock mínimo${unitMode === "FRACTIONAL" ? ` (${unitLabel})` : ""}`} htmlFor="pr-min" error={errors.minStock?.[0]} hint="Avisa al llegar acá.">
                    <Input id="pr-min" inputMode="decimal" value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="0" className="tnum" />
                  </Field>
                  <Field label="Stock máximo" htmlFor="pr-max" error={errors.maxStock?.[0]} hint="Opcional.">
                    <Input id="pr-max" inputMode="decimal" value={maxStock} onChange={(e) => setMaxStock(e.target.value)} className="tnum" />
                  </Field>
                  {!editing && (
                    <Field label="Stock actual" htmlFor="pr-init" error={errors.initialStock?.[0]} hint="Lo que hay hoy.">
                      <Input id="pr-init" inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} placeholder="0" className="tnum" />
                    </Field>
                  )}
                </div>
              )}
            </section>
          )}

          <section aria-labelledby="pr-cat-h" className="space-y-3 border-t border-line pt-6">
            <h3 id="pr-cat-h" className="text-[17px]">Categoría de cobro</h3>
            <p className="-mt-1 text-[13px] text-ink-3">Es donde suma en el análisis de Cobros cuando se vende.</p>
            <ChoiceChips
              label="Categoría de cobro"
              value={paymentCategory}
              onChange={setPaymentCategory}
              options={PAYMENT_CATEGORIES.map((c) => ({ value: c, label: PAYMENT_CATEGORY_LABEL[c], icon: CATEGORY_ICON[c] }))}
            />
          </section>

          <div className="space-y-4 border-t border-line pt-6">
            <Field label="Descripción" htmlFor="pr-desc" hint="Opcional. Solo la ven en el panel.">
              <Textarea id="pr-desc" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            {editing && (
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand-700)]" checked={active} onChange={(e) => setActive(e.target.checked)} />
                <span><span className="font-medium">Activo</span><span className="block text-[13px] text-ink-3">Los inactivos no aparecen al vender; el historial se conserva.</span></span>
              </label>
            )}
          </div>
        </DialogBody>
        <DialogFooter>
          {editing && (
            <Button variant="ghost" className="mr-auto text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setConfirmOpen(true)}>
              <Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Eliminar
            </Button>
          )}
          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
          <Button type="submit" loading={pending}>{editing ? "Guardar cambios" : isService ? "Agregar servicio" : "Agregar producto"}</Button>
        </DialogFooter>
      </form>
      {editing && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={`¿Eliminar ${product!.name}?`}
          description="Si ya tiene ventas, compras o movimientos de stock, no se borra: queda desactivado y el historial se conserva."
          confirmLabel="Sí, eliminar"
          danger
          loading={deleting}
          onConfirm={() =>
            startDelete(async () => {
              const res = await deleteProductAction(product!.id);
              if (!res.ok) return void toast.error(res.error);
              toast.success(res.deleted ? "Eliminado del catálogo" : "Tenía historial: quedó desactivado");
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

export function ProductDialog({ open, onOpenChange, product, ...rest }: FormProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent title={product ? "Editar ítem" : rest.defaultKind === "SERVICE" ? "Nuevo servicio" : "Nuevo producto"} description={product ? `${product.name} · ${product.code}` : "Producto del petshop o servicio de la clínica."}>
        <ProductForm key={product?.id ?? `new-${rest.defaultKind ?? "p"}`} product={product} onOpenChange={onOpenChange} {...rest} />
      </SheetContent>
    </Dialog>
  );
}

/** Botón + diálogo. Con `openFromQuery`-style: lo abre el padre con `defaultKind`. */
export function NewProductButton({ categories, suppliers, kind = "PRODUCT", label, variant = "primary", size = "md" }: { categories: Option[]; suppliers: Option[]; kind?: ProductKind; label?: string; variant?: ButtonProps["variant"]; size?: ButtonProps["size"] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden strokeWidth={1.75} /> {label ?? (kind === "SERVICE" ? "Nuevo servicio" : "Nuevo producto")}
      </Button>
      <ProductDialog open={open} onOpenChange={setOpen} categories={categories} suppliers={suppliers} defaultKind={kind} />
    </>
  );
}

export function EditProductButton({ product, categories, suppliers }: { product: ProductRow; categories: Option[]; suppliers: Option[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Pencil className="size-4" aria-hidden strokeWidth={1.75} /> Editar</Button>
      <ProductDialog open={open} onOpenChange={setOpen} product={product} categories={categories} suppliers={suppliers} />
    </>
  );
}
