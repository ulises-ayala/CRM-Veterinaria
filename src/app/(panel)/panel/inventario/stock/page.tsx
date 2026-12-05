import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, History } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { listMovements, stockOverview } from "@/server/services/stock";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { StockFilters } from "@/components/inventory/stock-filters";
import { StockLabel } from "@/components/inventory/catalog-list";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { MovementList } from "@/components/inventory/movement-list";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, isLowStock, stockValue } from "@/lib/sales-math";

export const metadata: Metadata = { title: "Stock" };

type SP = { vista?: string; q?: string; filtro?: string; tipo?: string };
const whole = (c: number) => Math.round(c / 100) * 100;
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function StockPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const canManage = can(user.role, "inventory");
  const view = sp.vista === "movimientos" ? "movimientos" : "existencias";
  const filter = sp.filtro === "bajo" || sp.filtro === "sin" ? sp.filtro : "";
  const type = sp.tipo ?? "";
  const q = norm((sp.q ?? "").trim().slice(0, 60));

  const { products, summary } = await stockOverview(db, clinicId);
  const rows = view === "existencias"
    ? products.filter((p) => {
        if (filter === "bajo" && !isLowStock(p.stockMilli, p.minStockMilli)) return false;
        if (filter === "sin" && p.stockMilli > 0) return false;
        if (q && !q.split(/\s+/).every((t) => norm(`${p.name} ${p.code} ${p.barcode ?? ""}`).includes(t))) return false;
        return true;
      })
    : [];
  const movements = view === "movimientos" ? await listMovements(db, clinicId, { type, limit: 150 }) : [];

  return (
    <>
      <PageHeader
        title="Stock"
        description={summary.trackedCount === 0 ? "Los productos con control de stock aparecen acá." : summary.lowCount > 0 ? `${summary.lowCount === 1 ? "1 producto está" : `${summary.lowCount} productos están`} en el mínimo o por debajo. Conviene reponer.` : "Todo está por encima del mínimo."}
      />
      <InventoryTabs canManage={canManage} />
      {summary.trackedCount > 0 && (
        <dl className={cn("mb-7 grid grid-cols-2 gap-x-8 gap-y-4 border-y border-line py-5", canManage ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
          <Stat label="Con control" value={String(summary.trackedCount)} />
          <Stat label="Stock bajo" value={String(summary.lowCount)} tone={summary.lowCount > 0 ? "warn" : undefined} />
          <Stat label="Sin stock" value={String(summary.outCount)} tone={summary.outCount > 0 ? "danger" : undefined} />
          {canManage && <Stat label="Valorizado al costo" value={formatARS(whole(summary.valueAtCostCents))} hint={`${formatARS(whole(summary.valueAtPriceCents))} a precio de venta`} />}
        </dl>
      )}
      <StockFilters view={view} filter={filter} type={type} />
      {view === "existencias" ? (
        rows.length === 0 ? (
          <EmptyState
            icon={<Boxes />}
            title={summary.trackedCount === 0 ? "Todavía no hay productos con stock" : "No hay productos con esos filtros"}
            description={summary.trackedCount === 0 ? "Cargá un producto con control de stock desde el catálogo." : "Sacá algún filtro o buscá con otro nombre."}
            action={summary.trackedCount === 0 ? <Link href="/panel/inventario" className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline">Ir al catálogo</Link> : undefined}
            className="py-16"
          />
        ) : (
          <>
            <div className="hidden items-center gap-4 border-b border-line pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3 md:flex">
              <span className="min-w-0 flex-1">Producto</span>
              <span className="w-36">Stock</span>
              <span className="w-24 text-right">Mín · Máx</span>
              {canManage && <span className="w-28 text-right">Valor al costo</span>}
              {canManage && <span className="w-9" />}
            </div>
            <ul className="divide-y divide-line/70">
              {rows.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 md:gap-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/panel/inventario/productos/${p.id}`} className="block truncate text-[15px] font-medium hover:text-brand-700">{p.name}</Link>
                    <p className="tnum truncate text-[13px] text-ink-3">{p.code}{p.supplier ? ` · ${p.supplier.name}` : ""}</p>
                    <div className="mt-1 md:hidden"><StockLabel p={{ kind: "PRODUCT", trackStock: true, stockMilli: p.stockMilli, minStockMilli: p.minStockMilli, unitLabel: p.unitLabel }} /></div>
                  </div>
                  <div className="hidden w-36 md:block"><StockLabel p={{ kind: "PRODUCT", trackStock: true, stockMilli: p.stockMilli, minStockMilli: p.minStockMilli, unitLabel: p.unitLabel }} /></div>
                  <span className="tnum hidden w-24 text-right text-[13px] text-ink-3 md:block">
                    {p.minStockMilli > 0 ? formatQty(p.minStockMilli, p.unitLabel) : "—"}{p.maxStockMilli ? ` · ${formatQty(p.maxStockMilli, p.unitLabel)}` : ""}
                  </span>
                  {canManage && <span className="tnum hidden w-28 text-right text-[15px] md:block">{formatARS(whole(stockValue(p.stockMilli, p.costCents)))}</span>}
                  {canManage && <AdjustStockDialog product={{ id: p.id, name: p.name, unitLabel: p.unitLabel, stockMilli: p.stockMilli }} variant="ghost" size="sm" iconOnly />}
                </li>
              ))}
            </ul>
          </>
        )
      ) : movements.length === 0 ? (
        <EmptyState icon={<History />} title="Sin movimientos" description="Las ventas, compras y ajustes de stock quedan registrados acá." className="py-16" />
      ) : (
        <MovementList rows={movements} tz={clinic.timezone} showProduct />
      )}
    </>
  );
}

function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: "warn" | "danger"; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{label}</dt>
      <dd className={cn("tnum mt-1 truncate font-display text-[26px] font-semibold leading-none tracking-[-0.02em]", tone === "warn" && "text-warn-ink", tone === "danger" && "text-danger-ink")}>{value}</dd>
      {hint && <p className="tnum mt-1 truncate text-[12px] text-ink-3">{hint}</p>}
    </div>
  );
}
