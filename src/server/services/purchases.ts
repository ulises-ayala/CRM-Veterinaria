import { Prisma, type PrismaClient, type Purchase } from "@prisma/client";
import { MAX_PRICE_CENTS, MAX_QTY_MILLI, PAYMENT_METHODS } from "@/lib/constants";
import { dayRange } from "@/lib/dates";
import type { DateRange } from "@/lib/periods";
import { lineAmount } from "@/lib/sales-math";
import { DomainError } from "./events";
import { moveStock } from "./stock";

export interface PurchaseItemInput {
  productId: string;
  qtyMilli: number;
  /** Costo unitario según la factura. */
  unitCostCents: number;
  /** Si viene, actualiza el precio de venta del producto (ignorado en precio abierto). */
  newPriceCents?: number | null;
}

export interface PurchaseInput {
  clinicId: string;
  supplierId: string;
  invoiceNumber?: string | null;
  invoiceDate: Date;
  items: PurchaseItemInput[];
  /** Total de la factura. Si no viene, es la suma de los renglones. La diferencia son bonificaciones (o recargos). */
  totalCents?: number | null;
  /** Prorratea la bonificación en el costo de cada renglón (el costo que queda en el producto es el neto). */
  applyBonus?: boolean;
  paidCents?: number;
  paymentMethod?: string | null;
  note?: string | null;
  createdById?: string | null;
  at?: Date;
}

/** Costo neto de un renglón al prorratear la diferencia entre la factura y la suma de renglones. */
export function effectiveUnitCost(unitCostCents: number, itemsTotalCents: number, invoiceTotalCents: number, applyBonus: boolean): number {
  if (!applyBonus || itemsTotalCents <= 0 || invoiceTotalCents <= 0 || invoiceTotalCents === itemsTotalCents) return unitCostCents;
  return Math.round((unitCostCents * invoiceTotalCents) / itemsTotalCents);
}

/** Texto del egreso que nace de una compra ("Compra N° 12 · Factura A-0001-123"). */
export function purchaseExpenseDescription(number: number, invoiceNumber: string | null): string {
  return `Compra N° ${number}${invoiceNumber ? ` · Factura ${invoiceNumber}` : ""}`;
}

async function nextNumber(tx: Prisma.TransactionClient, clinicId: string): Promise<number> {
  const last = await tx.purchase.findFirst({ where: { clinicId }, orderBy: { number: "desc" }, select: { number: true } });
  return (last?.number ?? 0) + 1;
}

/**
 * Registra una compra a un proveedor y, en una sola transacción: suma el stock (kardex PURCHASE), actualiza el costo
 * (último costo) y opcionalmente el precio de venta de cada producto, y deja lo no pagado como deuda con el proveedor
 * (`balanceCents`, base de su cuenta corriente en la Fase 12).
 */
export async function createPurchase(db: PrismaClient, input: PurchaseInput): Promise<Purchase> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, clinicId: input.clinicId } });
        if (!supplier) throw new DomainError("Elegí un proveedor.");
        if (Number.isNaN(input.invoiceDate.getTime())) throw new DomainError("La fecha de la factura no es válida.");
        if (input.items.length === 0) throw new DomainError("Agregá al menos un producto a la compra.");
        const invoiceNumber = input.invoiceNumber?.trim() || null;
        if (invoiceNumber && invoiceNumber.length > 40) throw new DomainError("El número de factura es muy largo.");

        const products = await tx.product.findMany({ where: { clinicId: input.clinicId, id: { in: [...new Set(input.items.map((i) => i.productId))] } } });
        const byId = new Map(products.map((p) => [p.id, p]));
        const itemsTotalCents = input.items.reduce((n, i) => {
          if (!Number.isSafeInteger(i.unitCostCents) || i.unitCostCents < 0 || i.unitCostCents > MAX_PRICE_CENTS) throw new DomainError("Un costo no es válido.");
          if (!Number.isSafeInteger(i.qtyMilli) || i.qtyMilli <= 0 || i.qtyMilli > MAX_QTY_MILLI) throw new DomainError("Una cantidad no es válida.");
          return n + lineAmount(i.unitCostCents, i.qtyMilli);
        }, 0);
        const totalCents = input.totalCents ?? itemsTotalCents;
        if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new DomainError("El total de la factura no es válido.");
        if (totalCents <= 0 && itemsTotalCents > 0) throw new DomainError("El total de la factura tiene que ser mayor a cero.");
        const paidCents = input.paidCents ?? 0;
        if (!Number.isSafeInteger(paidCents) || paidCents < 0) throw new DomainError("Lo pagado no es válido.");
        if (paidCents > totalCents) throw new DomainError("Lo pagado supera el total de la factura.");
        if (paidCents > 0 && !(PAYMENT_METHODS as readonly string[]).includes(input.paymentMethod ?? "")) throw new DomainError("Elegí con qué medio pagaste.");
        const applyBonus = !!input.applyBonus && totalCents !== itemsTotalCents;
        const at = input.at ?? new Date();

        const number = await nextNumber(tx, input.clinicId);
        const purchase = await tx.purchase.create({
          data: {
            clinicId: input.clinicId,
            number,
            supplierId: supplier.id,
            invoiceNumber,
            invoiceDate: input.invoiceDate,
            itemsTotalCents,
            totalCents,
            bonusCents: itemsTotalCents - totalCents,
            paidCents,
            balanceCents: totalCents - paidCents,
            paymentMethod: paidCents > 0 ? input.paymentMethod! : null,
            appliedBonus: applyBonus,
            note: input.note?.trim() || null,
            createdById: input.createdById ?? null,
            createdAt: at,
          },
        });

        // Lo que se pagó en el acto es un egreso (concepto "proveedores") atado a la compra: la caja y la cuenta del proveedor lo ven.
        if (paidCents > 0) {
          await tx.expense.create({
            data: {
              clinicId: input.clinicId,
              amountCents: paidCents,
              category: "SUPPLIER",
              method: input.paymentMethod!,
              description: purchaseExpenseDescription(number, invoiceNumber),
              paidAt: at,
              supplierId: supplier.id,
              purchaseId: purchase.id,
              createdById: input.createdById ?? null,
            },
          });
        }

        for (const it of input.items) {
          const p = byId.get(it.productId);
          if (!p) throw new DomainError("Uno de los productos no existe.");
          if (p.kind !== "PRODUCT") throw new DomainError(`“${p.name}” es un servicio: no se compra.`);
          if (p.unitMode === "UNIT" && it.qtyMilli % 1000 !== 0) throw new DomainError(`“${p.name}” se compra por unidad entera.`);
          const effective = effectiveUnitCost(it.unitCostCents, itemsTotalCents, totalCents, applyBonus);
          let newPrice: number | null = null;
          if (it.newPriceCents != null && p.priceMode === "FIXED") {
            if (!Number.isSafeInteger(it.newPriceCents) || it.newPriceCents <= 0 || it.newPriceCents > MAX_PRICE_CENTS) throw new DomainError(`El precio nuevo de “${p.name}” no es válido.`);
            newPrice = it.newPriceCents;
          }
          await tx.purchaseItem.create({
            data: {
              purchaseId: purchase.id,
              productId: p.id,
              qtyMilli: it.qtyMilli,
              unitCostCents: it.unitCostCents,
              effectiveCostCents: effective,
              lineTotalCents: lineAmount(it.unitCostCents, it.qtyMilli),
              newPriceCents: newPrice,
            },
          });
          await tx.product.update({
            where: { id: p.id },
            data: { costCents: effective, ...(newPrice != null ? { priceCents: newPrice } : {}), ...(p.supplierId ? {} : { supplierId: supplier.id }) },
          });
          if (p.trackStock) {
            await moveStock(tx, { clinicId: input.clinicId, productId: p.id, type: "PURCHASE", qtyMilli: it.qtyMilli, unitCostCents: effective, purchaseId: purchase.id, note: invoiceNumber ? `Factura ${invoiceNumber}` : `Compra N° ${number}`, createdById: input.createdById, at });
          }
        }
        return purchase;
      });
    } catch (e) {
      if (attempt < 4 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
}

export interface PurchaseFilters {
  range?: DateRange;
  supplierId?: string;
  /** Solo las que se deben. */
  withDebt?: boolean;
  q?: string;
  limit?: number;
  timeZone?: string;
}

function purchaseWhere(clinicId: string, f: PurchaseFilters): Prisma.PurchaseWhereInput {
  const tz = f.timeZone ?? "America/Argentina/Buenos_Aires";
  const where: Prisma.PurchaseWhereInput = { clinicId };
  // La fecha de la factura es un día de calendario (mediodía UTC), como el resto de las fechas de negocio.
  if (f.range) where.invoiceDate = { gte: dayRange(f.range.from, tz).start, lt: dayRange(f.range.to, tz).end };
  if (f.supplierId) where.supplierId = f.supplierId;
  if (f.withDebt) where.balanceCents = { gt: 0 };
  const q = f.q?.trim();
  if (q) {
    where.OR = [{ invoiceNumber: { contains: q, mode: "insensitive" as const } }, { items: { some: { product: { name: { contains: q, mode: "insensitive" as const } } } } }, { supplier: { name: { contains: q, mode: "insensitive" as const } } }];
  }
  return where;
}

export async function listPurchases(db: PrismaClient, clinicId: string, f: PurchaseFilters = {}) {
  const where = purchaseWhere(clinicId, f);
  const take = Math.min(Math.max(f.limit ?? 300, 1), 1000);
  const [items, agg] = await Promise.all([
    db.purchase.findMany({
      where,
      orderBy: [{ invoiceDate: "desc" }, { number: "desc" }],
      take,
      include: { supplier: { select: { id: true, name: true } }, _count: { select: { items: true } }, items: { take: 3, select: { product: { select: { name: true } } } } },
    }),
    db.purchase.aggregate({ where, _sum: { totalCents: true, balanceCents: true, bonusCents: true }, _count: true }),
  ]);
  return { items, count: agg._count, totalCents: agg._sum.totalCents ?? 0, balanceCents: agg._sum.balanceCents ?? 0, bonusCents: agg._sum.bonusCents ?? 0 };
}

export async function getPurchase(db: PrismaClient, clinicId: string, id: string) {
  return db.purchase.findFirst({
    where: { id, clinicId },
    include: {
      supplier: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      items: { include: { product: { select: { id: true, name: true, code: true, unitLabel: true } } }, orderBy: { id: "asc" } },
    },
  });
}

/** Estadísticas de compras del período: total, por proveedor y lo que más se compró. */
export async function purchaseStats(db: PrismaClient, clinicId: string, range: DateRange, timeZone: string) {
  const where = purchaseWhere(clinicId, { range, timeZone });
  const [agg, bySupplier, items] = await Promise.all([
    db.purchase.aggregate({ where, _sum: { totalCents: true, paidCents: true, balanceCents: true, bonusCents: true }, _count: true }),
    db.purchase.groupBy({ by: ["supplierId"], where, _sum: { totalCents: true }, _count: true }),
    db.purchaseItem.groupBy({ by: ["productId"], where: { purchase: where }, _sum: { lineTotalCents: true, qtyMilli: true } }),
  ]);
  const suppliers = await db.supplier.findMany({ where: { clinicId, id: { in: bySupplier.map((s) => s.supplierId) } }, select: { id: true, name: true } });
  const products = await db.product.findMany({ where: { clinicId, id: { in: items.map((i) => i.productId) } }, select: { id: true, name: true, unitLabel: true } });
  const sName = new Map(suppliers.map((s) => [s.id, s.name]));
  const pInfo = new Map(products.map((p) => [p.id, p]));
  return {
    count: agg._count,
    totalCents: agg._sum.totalCents ?? 0,
    paidCents: agg._sum.paidCents ?? 0,
    balanceCents: agg._sum.balanceCents ?? 0,
    bonusCents: agg._sum.bonusCents ?? 0,
    bySupplier: bySupplier
      .map((s) => ({ supplierId: s.supplierId, name: sName.get(s.supplierId) ?? "Proveedor", count: s._count, totalCents: s._sum.totalCents ?? 0 }))
      .sort((a, b) => b.totalCents - a.totalCents),
    topProducts: items
      .map((i) => ({ productId: i.productId, name: pInfo.get(i.productId)?.name ?? "Producto", unitLabel: pInfo.get(i.productId)?.unitLabel ?? "u", qtyMilli: i._sum.qtyMilli ?? 0, totalCents: i._sum.lineTotalCents ?? 0 }))
      .sort((a, b) => b.totalCents - a.totalCents)
      .slice(0, 5),
  };
}
