import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";
import { db } from "@/server/db";
import { posCatalog } from "@/server/services/catalog";
import { listSuppliers } from "@/server/services/suppliers";
import { PageHeader } from "@/components/ui/page-header";
import { PurchaseForm, type PurchaseProductInfo } from "@/components/inventory/purchase-form";
import { todayDate, toDateInput } from "@/lib/dates";

export const metadata: Metadata = { title: "Nueva compra" };

export default async function NewPurchasePage({ searchParams }: { searchParams: Promise<{ proveedor?: string; producto?: string }> }) {
  let ctx;
  try {
    ctx = await requirePermission("inventory");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  const { clinicId, clinic } = ctx;
  const sp = await searchParams;
  const [suppliers, products, meta] = await Promise.all([
    listSuppliers(db, clinicId),
    posCatalog(db, clinicId),
    db.product.findMany({ where: { clinicId, active: true, kind: "PRODUCT" }, select: { id: true, costCents: true, supplierId: true } }),
  ]);
  const info: Record<string, PurchaseProductInfo> = Object.fromEntries(meta.map((m) => [m.id, { costCents: m.costCents, supplierId: m.supplierId }]));
  const initialSupplierId = suppliers.some((s) => s.id === sp.proveedor) ? sp.proveedor : undefined;
  return (
    <>
      <Link href="/panel/inventario/compras" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Compras
      </Link>
      <PageHeader title="Nueva compra" description="Cargá la factura del proveedor. Al registrarla suma stock y actualiza costos y precios." />
      {suppliers.length === 0 ? (
        <p className="glass rounded-card px-5 py-4 text-sm text-ink-2">
          Primero cargá a tu proveedor en <Link href="/panel/inventario/proveedores" className="font-medium text-brand-700 underline-offset-2 hover:underline">Proveedores</Link>.
        </p>
      ) : (
        <PurchaseForm suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} products={products} info={info} today={toDateInput(todayDate(clinic.timezone))} initialSupplierId={initialSupplierId} initialProductId={sp.producto} />
      )}
    </>
  );
}
