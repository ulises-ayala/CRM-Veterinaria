import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { maxDiscountPct } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { posCatalog } from "@/server/services/catalog";
import { getSale } from "@/server/services/sales";
import { listPaymentClients } from "@/server/services/payments";
import { PageHeader } from "@/components/ui/page-header";
import { PosScreen, type PreloadedSale } from "@/components/sales/pos-screen";
import { toClientOptions } from "@/components/finance/client-options";
import { SALE_SOURCE_LABEL, type SaleSource } from "@/lib/constants";
import { formatSaleNumber } from "@/lib/sales-math";

export const metadata: Metadata = { title: "Nueva venta" };

type SP = { preventa?: string; cobrar?: string; agregar?: string; cliente?: string };

export default async function NewSalePage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, user } = await requireStaff();
  const sp = await searchParams;
  const [products, clients, staff] = await Promise.all([
    posCatalog(db, clinicId),
    listPaymentClients(db, clinicId),
    db.staffUser.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  let preload: PreloadedSale | null = null;
  if (sp.cobrar) {
    const sale = await getSale(db, clinicId, sp.cobrar);
    if (!sale) redirect("/panel/ventas?vista=pendientes");
    if (sale.status !== "OPEN") redirect(`/panel/ventas/${sale.id}`);
    const kind = SALE_SOURCE_LABEL[sale.source as SaleSource] ?? "Venta";
    preload = {
      saleId: sale.id,
      source: sale.source,
      ownerId: sale.ownerId,
      petId: sale.petId,
      sellerId: sale.sellerId,
      eventId: sale.eventId,
      note: sale.note,
      label: `${kind} ${formatSaleNumber(sale.number)}${sale.event ? ` · ${sale.event.eventType.name}` : ""}${sale.pet ? ` de ${sale.pet.name}` : ""}`,
      lines: sale.items.map((i) => ({ productId: i.productId ?? "", qtyMilli: i.qtyMilli, unitPriceCents: i.unitPriceCents, discountPct: i.discountPct, description: i.description })),
    };
  }

  const presale = sp.preventa === "1";
  const title = preload ? "Cobrar" : presale ? "Nueva preventa" : "Nueva venta";
  return (
    <>
      <Link href={presale ? "/panel/ventas?vista=pendientes" : "/panel/ventas"} className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Ventas
      </Link>
      <PageHeader title={title} description={presale ? "Armala por teléfono o en el local y dejala lista: se cobra después en el mostrador." : preload ? undefined : "Escaneá o buscá, elegí cómo paga y listo. El stock se descuenta solo."} />
      <PosScreen
        key={preload?.saleId ?? (presale ? "presale" : "sale")}
        mode={presale && !preload ? "presale" : "sale"}
        products={products}
        clients={toClientOptions(clients)}
        staff={staff}
        currentStaffId={user.id}
        maxDiscountPct={maxDiscountPct(user.role)}
        preload={preload}
        initialClient={sp.cliente ?? null}
        initialProductId={sp.agregar ?? null}
      />
    </>
  );
}
