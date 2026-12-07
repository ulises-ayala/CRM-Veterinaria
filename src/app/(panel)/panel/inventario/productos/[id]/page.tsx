import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, History, ShoppingCart, Stethoscope } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getProduct, listCategories } from "@/server/services/catalog";
import { listSuppliers } from "@/server/services/suppliers";
import { listMovements } from "@/server/services/stock";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { StockLabel } from "@/components/inventory/catalog-list";
import { MovementList } from "@/components/inventory/movement-list";
import { EditProductButton } from "@/components/inventory/product-dialog";
import { toProductRow } from "@/components/inventory/product-row";
import { PAYMENT_CATEGORY_LABEL, type PaymentCategory } from "@/lib/constants";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, marginPct, promoPrice, stockValue } from "@/lib/sales-math";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { clinicId } = await requireStaff();
  const { id } = await params;
  const p = await db.product.findFirst({ where: { id, clinicId }, select: { name: true } });
  return { title: p?.name ?? "Producto" };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const product = await getProduct(db, clinicId, id);
  if (!product) notFound();
  const canManage = can(user.role, "inventory");
  const tracked = product.kind === "PRODUCT" && product.trackStock;
  const [movements, categories, suppliers] = await Promise.all([
    tracked ? listMovements(db, clinicId, { productId: id, limit: 100 }) : Promise.resolve([]),
    canManage ? listCategories(db, clinicId) : Promise.resolve([]),
    canManage ? listSuppliers(db, clinicId) : Promise.resolve([]),
  ]);
  const row = toProductRow(product);
  const open = product.priceMode === "OPEN";
  const final = !open && product.promoDiscountPct > 0 ? promoPrice(product.priceCents, product.promoDiscountPct) : null;
  const margin = canManage && !open && product.costCents > 0 ? marginPct(product.costCents, final ?? product.priceCents) : null;

  const facts: { label: string; value: React.ReactNode; tone?: string }[] = [
    { label: "Precio de venta", value: open ? "Se escribe al vender" : formatARS(final ?? product.priceCents) + (product.unitMode === "FRACTIONAL" ? ` / ${product.unitLabel}` : "") },
    ...(final !== null ? [{ label: "Precio de lista", value: formatARS(product.priceCents) }] : []),
    ...(canManage && product.kind === "PRODUCT" ? [{ label: "Costo", value: product.costCents > 0 ? formatARS(product.costCents) : "Sin cargar" }] : []),
    ...(margin !== null ? [{ label: "Margen", value: `${String(margin).replace(".", ",")} %` }] : []),
    ...(tracked
      ? [
          { label: "Stock", value: <StockLabel p={row} /> },
          { label: "Mínimo", value: product.minStockMilli > 0 ? formatQty(product.minStockMilli, product.unitLabel) : "Sin mínimo" },
          ...(product.maxStockMilli ? [{ label: "Máximo", value: formatQty(product.maxStockMilli, product.unitLabel) }] : []),
          ...(canManage ? [{ label: "Valor en stock", value: formatARS(Math.round(stockValue(product.stockMilli, product.costCents) / 100) * 100) }] : []),
        ]
      : []),
  ];

  return (
    <>
      <Link href="/panel/inventario" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Inventario
      </Link>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="tnum mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
            {product.kind === "SERVICE" ? <><Stethoscope className="size-3.5" aria-hidden strokeWidth={1.75} /> Servicio</> : "Producto"} · {product.code}
            {product.barcode && <span className="normal-case tracking-normal">· {product.barcode}</span>}
          </p>
          <h1 className="text-[36px] leading-[1.05] tracking-[-0.025em] sm:text-[48px]">{product.name}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
            {product.category && <Badge>{product.category.name}</Badge>}
            {product.supplier && <span>Proveedor: {product.supplier.name}</span>}
            <Badge tone="brand">{PAYMENT_CATEGORY_LABEL[product.paymentCategory as PaymentCategory] ?? product.paymentCategory}</Badge>
            {!product.active && <Badge tone="warn">Inactivo</Badge>}
          </p>
          {product.description && <p className="mt-3 max-w-xl text-[15px] text-ink-2">{product.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {product.active && (
            <Link href={`/panel/ventas/nueva?agregar=${product.id}`} className={buttonClass("primary", "md")}><ShoppingCart className="size-4" aria-hidden strokeWidth={1.75} /> Vender</Link>
          )}
          {canManage && tracked && <AdjustStockDialog product={{ id: product.id, name: product.name, unitLabel: product.unitLabel, stockMilli: product.stockMilli }} />}
          {canManage && <EditProductButton product={row} categories={categories.map((c) => ({ id: c.id, name: c.name }))} suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} />}
        </div>
      </header>

      <dl className="glass mb-3 grid grid-cols-2 gap-y-5 rounded-card py-5 sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0 px-5 sm:px-6">
            <dt className="text-[13px] font-medium text-ink-2">{f.label}</dt>
            <dd className={cn("tnum mt-1.5 text-[20px] font-medium leading-tight tracking-[-0.015em]", f.tone)}>{f.value}</dd>
          </div>
        ))}
      </dl>

      {tracked ? (
        <Section className="glass rounded-card px-2 pb-1.5 pt-5 sm:px-3 sm:pt-6 [&>header]:mx-3" title="Kardex" description="Cada entrada y salida de stock, con el saldo que dejó.">
          {movements.length === 0 ? (
            <EmptyState icon={<History strokeWidth={1.75} />} title="Sin movimientos todavía" description="Cuando vendas, compres o ajustes este producto, queda registrado acá." className="py-12" />
          ) : (
            <MovementList rows={movements} tz={clinic.timezone} />
          )}
        </Section>
      ) : (
        <p className="glass rounded-card px-5 py-4 text-sm text-ink-2">
          {product.kind === "SERVICE" ? "Los servicios no llevan stock." : "Este producto no lleva control de stock. Activalo desde Editar si querés que se descuente al vender."}
        </p>
      )}
    </>
  );
}
