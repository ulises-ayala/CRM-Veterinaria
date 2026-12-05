"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { maxDiscountPct } from "@/server/auth/permissions";
import { orderLinesSchema, purchaseSchema, saleCartSchema, voidSchema } from "@/lib/catalog-schemas";
import { parseDateInput } from "@/lib/dates";
import { createPurchase } from "@/server/services/purchases";
import { cancelOpenSale, completeSale, getEventOrder, paySaleBalance, saveOpenSale, upsertEventOrder, voidSale } from "@/server/services/sales";
import { DomainError } from "@/server/services/events";
import { z } from "zod";
import { run } from "./util";

/**
 * Ventas: todos los roles (el POS es del mostrador). El clinicId, el vendedor por defecto y el tope de descuento
 * salen de la sesión; del cliente solo llegan ids de producto/cliente/mascota, cantidades y los medios de pago.
 */

function cartInput(raw: unknown) {
  const c = saleCartSchema.parse(raw);
  return {
    saleId: c.saleId ?? null,
    source: c.source,
    ownerId: c.ownerId ?? null,
    petId: c.petId ?? null,
    sellerId: c.sellerId ?? null,
    eventId: c.eventId ?? null,
    lines: c.lines.map((l) => ({ ...l, unitPriceCents: l.unitPriceCents ?? null, description: l.description ?? null })),
    discount: c.discount ?? null,
    payments: c.payments,
    note: c.note ?? null,
  };
}

export async function completeSaleAction(raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const sale = await completeSale(db, { clinicId, createdById: user.id, maxDiscountPct: maxDiscountPct(user.role), ...cartInput(raw) });
    return { id: sale.id, number: sale.number, totalCents: sale.totalCents, balanceCents: sale.balanceCents };
  });
}

export async function savePresaleAction(raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const input = cartInput(raw);
    const sale = await saveOpenSale(db, { clinicId, createdById: user.id, maxDiscountPct: maxDiscountPct(user.role), ...input, payments: [], source: input.source ?? "PRESALE" });
    return { id: sale.id, number: sale.number, totalCents: sale.totalCents };
  });
}

export async function cancelOpenSaleAction(id: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await cancelOpenSale(db, clinicId, id);
    return {};
  });
}

/** Comanda de una atención clínica: crea o reemplaza la comanda abierta (sin renglones, la descarta). */
export async function saveEventOrderAction(raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const v = orderLinesSchema.parse(raw);
    const res = await upsertEventOrder(db, {
      clinicId,
      eventId: v.eventId,
      createdById: user.id,
      sellerId: user.id,
      maxDiscountPct: maxDiscountPct(user.role),
      lines: v.lines.map((l) => ({ ...l, unitPriceCents: l.unitPriceCents ?? null, description: l.description ?? null })),
    });
    return { saleId: res.sale?.id ?? null, number: res.sale?.number ?? null, totalCents: res.sale?.totalCents ?? 0, cleared: res.sale === null };
  });
}

/** Comanda actual de una atención (para reabrirla desde la historia clínica). */
export async function getEventOrderAction(eventId: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    z.string().min(1).parse(eventId);
    const sale = await getEventOrder(db, clinicId, eventId);
    if (!sale) return { sale: null };
    return {
      sale: {
        id: sale.id,
        number: sale.number,
        status: sale.status,
        totalCents: sale.totalCents,
        lines: sale.items.filter((i) => i.productId).map((i) => ({ productId: i.productId as string, qtyMilli: i.qtyMilli, unitPriceCents: i.unitPriceCents, discountPct: i.discountPct, description: i.description })),
      },
    };
  });
}

export async function voidSaleAction(id: string, raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("void_sale");
    const v = voidSchema.parse(raw ?? {});
    const sale = await voidSale(db, { clinicId, saleId: id, voidedById: user.id, reason: v.reason });
    return { number: sale.number };
  });
}

export async function paySaleBalanceAction(id: string, raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const payments = saleCartSchema.shape.payments.parse(raw);
    const sale = await paySaleBalance(db, { clinicId, saleId: id, payments, createdById: user.id });
    return { balanceCents: sale.balanceCents };
  });
}

export async function createPurchaseAction(raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("inventory");
    const v = purchaseSchema.parse(raw);
    const invoiceDate = parseDateInput(v.invoiceDate);
    if (!invoiceDate) throw new DomainError("La fecha de la factura no es válida.");
    const p = await createPurchase(db, {
      clinicId,
      supplierId: v.supplierId,
      invoiceNumber: v.invoiceNumber ?? null,
      invoiceDate,
      items: v.items.map((i) => ({ ...i, newPriceCents: i.newPriceCents ?? null })),
      totalCents: v.totalCents ?? null,
      applyBonus: v.applyBonus,
      paidCents: v.paidCents,
      paymentMethod: v.paymentMethod ?? null,
      note: v.note ?? null,
      createdById: user.id,
    });
    z.string().parse(p.id);
    return { id: p.id, number: p.number, totalCents: p.totalCents, balanceCents: p.balanceCents };
  });
}
