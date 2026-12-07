import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Truck } from "lucide-react";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listPurchases, purchaseStats } from "@/server/services/purchases";
import { listSuppliers } from "@/server/services/suppliers";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { PurchaseFilters } from "@/components/inventory/purchase-filters";
import { Panel, Stat, StatStrip } from "@/components/charts/panel-kit";
import { formatARS } from "@/lib/money";
import { isPeriodPreset, resolvePeriod, type PeriodPreset } from "@/lib/periods";
import { formatDate, todayDate, toDateInput } from "@/lib/dates";
import { formatSaleNumber } from "@/lib/sales-math";

export const metadata: Metadata = { title: "Compras" };

type SP = { periodo?: string; desde?: string; hasta?: string; q?: string; proveedor?: string; deuda?: string };

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<SP> }) {
  let ctx;
  try {
    ctx = await requirePermission("inventory");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  const { clinicId, clinic } = ctx;
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const preset: PeriodPreset = isPeriodPreset(sp.periodo) ? sp.periodo : "month";
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const range = { from: period.from, to: period.to };
  const q = (sp.q ?? "").trim().slice(0, 60);
  const suppliers = await listSuppliers(db, clinicId, { includeInactive: true });
  const supplierId = suppliers.some((s) => s.id === sp.proveedor) ? sp.proveedor! : "";
  const debt = sp.deuda === "1";
  const filtered = !!(q || supplierId || debt);

  const [result, stats] = await Promise.all([
    listPurchases(db, clinicId, { range, q, supplierId: supplierId || undefined, withDebt: debt, timeZone: tz }),
    purchaseStats(db, clinicId, range, tz),
  ]);

  return (
    <>
      <PageHeader
        title="Compras"
        description={stats.count === 0 ? "Cargá las facturas de tus proveedores y el stock, el costo y los precios se actualizan solos." : `${stats.count === 1 ? "1 compra" : `${stats.count} compras`} por ${formatARS(stats.totalCents)} en el período.`}
        actions={<Link href="/panel/inventario/compras/nueva" className={buttonClass("primary", "md")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nueva compra</Link>}
      />
      <InventoryTabs canManage />
      {stats.count > 0 && (
        <StatStrip>
          <Stat label="Comprado" value={formatARS(stats.totalCents)} />
          <Stat label="Pagado" value={formatARS(stats.paidCents)} />
          <Stat label="Deuda" value={formatARS(stats.balanceCents)} tone={stats.balanceCents > 0 ? "warn" : undefined} />
          <Stat label="Bonificado" value={formatARS(Math.max(stats.bonusCents, 0))} />
        </StatStrip>
      )}
      {stats.count > 0 && (stats.bySupplier.length > 0 || stats.topProducts.length > 0) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          <RankList title="Por proveedor" rows={stats.bySupplier.slice(0, 5).map((s) => ({ key: s.supplierId, label: s.name, value: s.totalCents }))} />
          <RankList title="Lo que más se compró" rows={stats.topProducts.map((p) => ({ key: p.productId, label: p.name, value: p.totalCents }))} />
        </div>
      )}
      <PurchaseFilters preset={period.preset} from={toDateInput(period.from)} to={toDateInput(period.to)} today={toDateInput(today)} supplierId={supplierId} debt={debt} suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} />
      {result.items.length === 0 ? (
        <EmptyState
          icon={<Truck strokeWidth={1.75} />}
          title={filtered ? "No encontramos compras con esos filtros" : "Todavía no hay compras en este período"}
          description={filtered ? "Probá con otro período o sacá algún filtro." : "Cuando cargues la primera factura, la ves acá con lo que debés y lo que pagaste."}
          action={!filtered ? <Link href="/panel/inventario/compras/nueva" className={buttonClass("primary", "md")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nueva compra</Link> : undefined}
          className="glass rounded-card py-16"
        />
      ) : (
        <ul className="glass divide-y divide-line rounded-card px-2 py-1.5 sm:px-3">
          {result.items.map((p) => (
            <li key={p.id}>
              <Link href={`/panel/inventario/compras/${p.id}`} className="flex items-center gap-4 rounded-control px-3 py-3.5 transition-colors hover:bg-sunken focus-visible:outline-2">
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-2 text-[15px] font-medium">
                    <span className="truncate">{p.supplier.name}</span>
                    {p.balanceCents > 0 && <Badge tone="warn">Debés {formatARS(p.balanceCents)}</Badge>}
                  </p>
                  <p className="tnum truncate text-[13px] text-ink-3">
                    {formatDate(p.invoiceDate)} · {p.invoiceNumber ? `Factura ${p.invoiceNumber}` : `Compra ${formatSaleNumber(p.number)}`} · {p.items.map((i) => i.product.name).join(", ")}{p._count.items > p.items.length ? ` y ${p._count.items - p.items.length} más` : ""}
                  </p>
                </div>
                <span className="tnum shrink-0 text-[16px] font-medium">{formatARS(p.totalCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function RankList({ title, rows }: { title: string; rows: { key: string; label: string; value: number }[] }) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <Panel aria-label={title} title={title}>
      <ul className="space-y-3.5">
        {rows.map((r) => (
          <li key={r.key} className="text-[14px]">
            <div className="flex justify-between gap-3"><span className="truncate">{r.label}</span><span className="tnum shrink-0 font-medium">{formatARS(r.value)}</span></div>
            <div className="mt-1.5 h-1.5 rounded-full bg-sunken" aria-hidden><div className="h-1.5 rounded-full bg-night" style={{ width: `${Math.max((r.value / max) * 100, 3)}%` }} /></div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
