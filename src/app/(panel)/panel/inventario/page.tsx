import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, ShoppingCart } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { listCategories, listProducts } from "@/server/services/catalog";
import { listSuppliers } from "@/server/services/suppliers";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { CatalogFilters } from "@/components/inventory/catalog-filters";
import { CatalogList } from "@/components/inventory/catalog-list";
import { CategoriesDialog } from "@/components/inventory/categories-dialog";
import { NewProductButton } from "@/components/inventory/product-dialog";
import { toProductRow } from "@/components/inventory/product-row";

export const metadata: Metadata = { title: "Inventario" };

type SP = { q?: string; tipo?: string; rubro?: string; estado?: string; filtro?: string };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, user } = await requireStaff();
  const sp = await searchParams;
  const canManage = can(user.role, "inventory");
  const kind = sp.tipo === "PRODUCT" || sp.tipo === "SERVICE" ? sp.tipo : "";
  const status = sp.estado === "inactive" || sp.estado === "all" ? sp.estado : "";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const low = sp.filtro === "bajo";

  const [categories, suppliers, products, totalActive] = await Promise.all([
    listCategories(db, clinicId),
    listSuppliers(db, clinicId),
    listProducts(db, clinicId, { q, kind, categoryId: sp.rubro || undefined, status, lowStock: low }),
    db.product.count({ where: { clinicId, active: true } }),
  ]);
  const catOpts = categories.map((c) => ({ id: c.id, name: c.name }));
  const supOpts = suppliers.map((s) => ({ id: s.id, name: s.name }));
  const filtered = !!(q || kind || sp.rubro || status || low);

  return (
    <>
      <PageHeader
        title="Inventario"
        description={totalActive === 0 ? "Cargá tus productos y servicios una vez: después se venden, se compran y se controlan desde acá." : `${totalActive === 1 ? "1 ítem activo" : `${totalActive} ítems activos`} en el catálogo${products.length !== totalActive || filtered ? ` · ${products.length} en esta vista` : ""}.`}
        actions={
          canManage ? (
            <>
              <CategoriesDialog categories={categories.map((c) => ({ id: c.id, name: c.name, count: c._count.products }))} />
              <NewProductButton categories={catOpts} suppliers={supOpts} kind="SERVICE" variant="secondary" />
              <NewProductButton categories={catOpts} suppliers={supOpts} />
            </>
          ) : (
            <Link href="/panel/ventas/nueva" className={buttonClass("secondary", "md")}><ShoppingCart className="size-4" aria-hidden strokeWidth={1.75} /> Nueva venta</Link>
          )
        }
      />
      <InventoryTabs canManage={canManage} />
      <CatalogFilters kind={kind} categoryId={sp.rubro ?? ""} status={status} low={low} categories={catOpts} />
      {products.length === 0 ? (
        <EmptyState
          icon={<Boxes strokeWidth={1.75} />}
          title={filtered ? "No encontramos ítems con esos filtros" : "Todavía no cargaste nada al catálogo"}
          description={filtered ? "Probá con otra búsqueda o sacá algún filtro." : "Agregá tu primer producto o servicio. Con eso ya podés venderlo desde el mostrador."}
          action={!filtered && canManage ? <NewProductButton categories={catOpts} suppliers={supOpts} /> : undefined}
          className="glass rounded-card py-16"
        />
      ) : (
        <CatalogList rows={products.map(toProductRow)} categories={catOpts} suppliers={supOpts} canManage={canManage} showCost={canManage} />
      )}
    </>
  );
}
