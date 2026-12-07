import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Truck } from "lucide-react";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listSuppliers } from "@/server/services/suppliers";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { SupplierManager } from "@/components/inventory/supplier-manager";
import { formatARS } from "@/lib/money";

export const metadata: Metadata = { title: "Proveedores" };

export default async function SuppliersPage() {
  let clinicId: string;
  try {
    clinicId = (await requirePermission("inventory")).clinicId;
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  const suppliers = await listSuppliers(db, clinicId, { includeInactive: true });
  const debt = suppliers.reduce((n, s) => n + s.debtCents, 0);
  return (
    <>
      <PageHeader
        title="Proveedores"
        description={suppliers.length === 0 ? "Registrá a quién le comprás para cargar facturas y llevar la deuda." : debt > 0 ? `Les debés ${formatARS(debt)} en total.` : `${suppliers.length === 1 ? "1 proveedor" : `${suppliers.length} proveedores`}, sin deudas pendientes.`}
      />
      <InventoryTabs canManage />
      <SupplierManager
        suppliers={suppliers.map((s) => ({ id: s.id, name: s.name, taxId: s.taxId, contact: s.contact, phone: s.phone, email: s.email, address: s.address, notes: s.notes, active: s.active, products: s._count.products, purchases: s._count.purchases, debtCents: s.debtCents }))}
      />
      {suppliers.length === 0 && (
        <EmptyState icon={<Truck strokeWidth={1.75} />} title="Todavía no cargaste proveedores" description="Con un proveedor cargado podés registrar facturas de compra y que el stock y los costos se actualicen solos." className="glass rounded-card py-14" />
      )}
    </>
  );
}
