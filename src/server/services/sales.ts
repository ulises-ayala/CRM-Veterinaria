import { Prisma, type PrismaClient, type Sale } from "@prisma/client";
import { MAX_PRICE_CENTS, MAX_QTY_MILLI, PAYMENT_METHODS, SALE_SOURCES } from "@/lib/constants";
import { dayRange } from "@/lib/dates";
import { type DateRange } from "@/lib/periods";
import {
  allocateByWeights,
  computeTotals,
  formatSaleNumber,
  lineTotal,
  manualDiscountPct,
  planPaymentRows,
  promoPrice,
  type GlobalDiscount,
} from "@/lib/sales-math";
import { DomainError } from "./events";
import { moveStock } from "./stock";

type Tx = Prisma.TransactionClient;

export interface SaleLineInput {
  productId: string;
  qtyMilli: number;
  /** Solo se usa si el ítem es de precio abierto; en los demás manda el precio del catálogo (nunca el del cliente). */
  unitPriceCents?: number | null;
  discountPct?: number;
  /** Descripción escrita al vender (servicios de descripción abierta). */
  description?: string | null;
}

export interface PaymentLineInput {
  method: string;
  amountCents: number;
}

export interface SaleInput {
  clinicId: string;
  /** Comanda o preventa abierta que se está cobrando. */
  saleId?: string | null;
  source?: string;
  ownerId?: string | null;
  petId?: string | null;
  sellerId?: string | null;
  createdById?: string | null;
  eventId?: string | null;
  lines: SaleLineInput[];
  discount?: GlobalDiscount;
  payments?: PaymentLineInput[];
  note?: string | null;
  /** Descuento manual máximo (renglones + global) que permite el rol de quien vende. */
  maxDiscountPct: number;
  at?: Date;
}

interface ResolvedLine {
  productId: string;
  kind: string;
  code: string;
  description: string;
  qtyMilli: number;
  unitLabel: string;
  listPriceCents: number;
  unitPriceCents: number;
  discountPct: number;
  costCents: number;
  paymentCategory: string;
  trackStock: boolean;
}

const pad = (n: number) => formatSaleNumber(n);

// ───────────────────────── Validación y armado ─────────────────────────

async function resolveLines(tx: Tx, clinicId: string, lines: SaleLineInput[]): Promise<ResolvedLine[]> {
  if (lines.length === 0) throw new DomainError("Agregá al menos un producto o servicio.");
  if (lines.length > 200) throw new DomainError("Demasiados renglones en un solo comprobante.");
  const ids = [...new Set(lines.map((l) => l.productId))];
  const products = await tx.product.findMany({ where: { clinicId, id: { in: ids } } });
  const byId = new Map(products.map((p) => [p.id, p]));
  return lines.map((l) => {
    const p = byId.get(l.productId);
    if (!p) throw new DomainError("Uno de los productos no existe.");
    if (!p.active) throw new DomainError(`“${p.name}” está desactivado. Sacalo del carrito.`);
    if (!Number.isSafeInteger(l.qtyMilli) || l.qtyMilli <= 0 || l.qtyMilli > MAX_QTY_MILLI) throw new DomainError(`La cantidad de “${p.name}” no es válida.`);
    if (p.unitMode === "UNIT" && l.qtyMilli % 1000 !== 0) throw new DomainError(`“${p.name}” se vende por unidad entera.`);
    const discountPct = l.discountPct ?? 0;
    if (!Number.isInteger(discountPct) || discountPct < 0 || discountPct > 100) throw new DomainError("El descuento va de 0 a 100%.");
    let listPriceCents = p.priceCents;
    let unitPriceCents = promoPrice(p.priceCents, p.promoDiscountPct);
    if (p.priceMode === "OPEN") {
      const open = l.unitPriceCents ?? 0;
      if (!Number.isSafeInteger(open) || open <= 0 || open > MAX_PRICE_CENTS) throw new DomainError(`Ingresá el precio de “${p.name}”.`);
      listPriceCents = open;
      unitPriceCents = open;
    }
    const typed = l.description?.trim();
    if (typed && typed.length > 200) throw new DomainError("La descripción es muy larga (máximo 200 caracteres).");
    return {
      productId: p.id,
      kind: p.kind,
      code: p.code,
      description: p.descriptionMode === "OPEN" && typed ? typed : p.name,
      qtyMilli: l.qtyMilli,
      unitLabel: p.unitLabel,
      listPriceCents,
      unitPriceCents,
      discountPct,
      costCents: p.costCents,
      paymentCategory: p.paymentCategory,
      trackStock: p.kind === "PRODUCT" && p.trackStock,
    };
  });
}

async function resolveParties(tx: Tx, clinicId: string, input: Pick<SaleInput, "ownerId" | "petId" | "eventId" | "sellerId" | "createdById" | "saleId">) {
  let ownerId = input.ownerId || null;
  let petId = input.petId || null;
  // Al cobrar una comanda de una atención clínica, el vínculo con la atención se conserva.
  const linked = input.saleId && !input.eventId ? await tx.sale.findFirst({ where: { id: input.saleId, clinicId }, select: { eventId: true } }) : null;
  const eventId = input.eventId || linked?.eventId || null;
  if (eventId) {
    const ev = await tx.event.findFirst({ where: { id: eventId, clinicId }, select: { petId: true } });
    if (!ev) throw new DomainError("La atención no existe.");
    if (petId && petId !== ev.petId) throw new DomainError("La mascota no coincide con la de la atención.");
    petId = ev.petId;
  }
  if (ownerId && !(await tx.owner.findFirst({ where: { id: ownerId, clinicId }, select: { id: true } }))) throw new DomainError("El cliente no existe.");
  if (petId) {
    const pet = await tx.pet.findFirst({
      where: { id: petId, clinicId },
      select: { owners: { select: { ownerId: true }, orderBy: { isPrimary: "desc" } } },
    });
    if (!pet) throw new DomainError("La mascota no existe.");
    if (ownerId && !pet.owners.some((o) => o.ownerId === ownerId)) throw new DomainError("Esa mascota no pertenece a ese cliente.");
    if (!ownerId) ownerId = pet.owners[0]?.ownerId ?? null;
  }
  const sellerId = input.sellerId || input.createdById || null;
  if (sellerId && !(await tx.staffUser.findFirst({ where: { id: sellerId, clinicId }, select: { id: true } }))) throw new DomainError("El vendedor no existe.");
  return { ownerId, petId, eventId, sellerId };
}

function assertDiscountAllowed(baseCents: number, totalCents: number, maxPct: number) {
  // Comparación entera (sin flotantes): descuento > tope  ⇔  (base − total) × 100 > base × tope
  if ((baseCents - totalCents) * 100 > baseCents * maxPct) {
    const pct = Math.round(manualDiscountPct(baseCents, totalCents) * 10) / 10;
    throw new DomainError(`El descuento total es ${String(pct).replace(".", ",")}% y tu rol permite hasta ${maxPct}%. Pedile a administración que lo autorice.`);
  }
}

function validatePayments(payments: PaymentLineInput[] | undefined, totalCents: number) {
  const lines = (payments ?? []).filter((p) => p.amountCents !== 0);
  for (const p of lines) {
    if (!(PAYMENT_METHODS as readonly string[]).includes(p.method)) throw new DomainError("Elegí un medio de pago válido.");
    if (!Number.isSafeInteger(p.amountCents) || p.amountCents <= 0) throw new DomainError("Los montos cobrados tienen que ser mayores a cero.");
  }
  const paid = lines.reduce((n, p) => n + p.amountCents, 0);
  if (paid > totalCents) throw new DomainError("Lo cobrado supera el total de la venta.");
  return { lines, paid };
}

async function nextNumber(tx: Tx, clinicId: string): Promise<number> {
  const last = await tx.sale.findFirst({ where: { clinicId }, orderBy: { number: "desc" }, select: { number: true } });
  return (last?.number ?? 0) + 1;
}

/** Reintenta si dos ventas simultáneas eligieron el mismo número (índice único por clínica). */
export async function withNumberRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt < 4 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
}

function itemData(l: ResolvedLine) {
  return {
    productId: l.productId,
    kind: l.kind,
    code: l.code,
    description: l.description,
    qtyMilli: l.qtyMilli,
    unitLabel: l.unitLabel,
    listPriceCents: l.listPriceCents,
    unitPriceCents: l.unitPriceCents,
    discountPct: l.discountPct,
    lineTotalCents: lineTotal(l.unitPriceCents, l.qtyMilli, l.discountPct),
    costCents: l.costCents,
    paymentCategory: l.paymentCategory,
  };
}

/** Guarda el comprobante (nuevo, o el OPEN que se está completando/editando) con sus renglones. */
async function writeSale(
  tx: Tx,
  input: SaleInput,
  status: "OPEN" | "COMPLETED",
  lines: ResolvedLine[],
  parties: Awaited<ReturnType<typeof resolveParties>>,
  totals: ReturnType<typeof computeTotals>,
  paidCents: number,
): Promise<Sale> {
  const at = input.at ?? new Date();
  const discountPct = input.discount?.mode === "PCT" ? Math.round(input.discount.value) : null;
  const data = {
    source: input.source && (SALE_SOURCES as readonly string[]).includes(input.source) ? input.source : "COUNTER",
    ownerId: parties.ownerId,
    petId: parties.petId,
    sellerId: parties.sellerId,
    eventId: parties.eventId,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    discountPct,
    totalCents: totals.totalCents,
    paidCents,
    balanceCents: totals.totalCents - paidCents,
    note: input.note?.trim() || null,
    status,
    completedAt: status === "COMPLETED" ? at : null,
  };
  let sale: Sale;
  if (input.saleId) {
    const existing = await tx.sale.findFirst({ where: { id: input.saleId, clinicId: input.clinicId } });
    if (!existing) throw new DomainError("La venta no existe.");
    if (existing.status !== "OPEN") throw new DomainError("Esa venta ya no está pendiente de cobro.");
    await tx.saleItem.deleteMany({ where: { saleId: existing.id } });
    // En una comanda/preventa que se cobra se conserva su origen (ORDER / PRESALE) si no se pide otro explícito.
    sale = await tx.sale.update({ where: { id: existing.id }, data: { ...data, source: input.source ? data.source : existing.source } });
  } else {
    const number = await nextNumber(tx, input.clinicId);
    sale = await tx.sale.create({ data: { clinicId: input.clinicId, number, createdById: input.createdById ?? null, createdAt: at, ...data } });
  }
  for (let i = 0; i < lines.length; i++) await tx.saleItem.create({ data: { saleId: sale.id, createdAt: at, ...itemData(lines[i]) } });
  return sale;
}

// ───────────────────────── Comandas y preventas (ventas abiertas) ─────────────────────────

/** Guarda una comanda o preventa por cobrar. No toca el stock ni genera cobros. */
export async function saveOpenSale(db: PrismaClient, input: SaleInput): Promise<Sale> {
  return withNumberRetry(() =>
    db.$transaction(async (tx) => {
      const parties = await resolveParties(tx, input.clinicId, input);
      const lines = await resolveLines(tx, input.clinicId, input.lines);
      const totals = computeTotals(lines, input.discount);
      assertDiscountAllowed(totals.baseCents, totals.totalCents, input.maxDiscountPct);
      return writeSale(tx, { ...input, source: input.source ?? "PRESALE" }, "OPEN", lines, parties, totals, 0);
    }),
  );
}

/**
 * Comanda de una atención clínica: crea o reemplaza la comanda abierta de ese evento.
 * Sin renglones, descarta la comanda abierta. Si la atención ya se cobró no se puede tocar.
 */
export async function upsertEventOrder(db: PrismaClient, input: Omit<SaleInput, "saleId" | "source"> & { eventId: string }): Promise<{ sale: Sale | null }> {
  const existing = await db.sale.findFirst({ where: { clinicId: input.clinicId, eventId: input.eventId, status: { in: ["OPEN", "COMPLETED"] } }, orderBy: { createdAt: "desc" } });
  if (existing?.status === "COMPLETED") throw new DomainError("Esta atención ya se cobró: no se puede cambiar su comanda.");
  if (input.lines.length === 0) {
    if (existing) await cancelOpenSale(db, input.clinicId, existing.id);
    return { sale: null };
  }
  const sale = await saveOpenSale(db, { ...input, saleId: existing?.id ?? null, source: "ORDER" });
  return { sale };
}

export async function cancelOpenSale(db: PrismaClient, clinicId: string, id: string) {
  const s = await db.sale.findFirst({ where: { id, clinicId } });
  if (!s) throw new DomainError("La venta no existe.");
  if (s.status !== "OPEN") throw new DomainError("Solo se pueden descartar ventas pendientes de cobro.");
  return db.sale.update({ where: { id }, data: { status: "CANCELLED" } });
}

// ───────────────────────── Cobro ─────────────────────────

/**
 * Cierra una venta: arma los renglones con los precios del catálogo, aplica descuentos (con el tope del rol),
 * descuenta el stock (kardex) y crea los Payment — uno por medio y categoría — para que Cobros → Movimientos y
 * Análisis sigan siendo verdad. Todo en UNA transacción. Lo no cobrado queda como saldo (`balanceCents`) y exige cliente.
 * Si viene `saleId`, completa esa comanda/preventa abierta (reemplazando sus renglones por los enviados).
 */
export async function completeSale(db: PrismaClient, input: SaleInput): Promise<Sale> {
  return withNumberRetry(() => db.$transaction((tx) => completeSaleTx(tx, input)));
}

/** Cuerpo de `completeSale` dentro de una transacción ya abierta (el alta de una internación completa la venta y cierra la estadía juntas). */
export async function completeSaleTx(tx: Tx, input: SaleInput): Promise<Sale> {
  const at = input.at ?? new Date();
  const parties = await resolveParties(tx, input.clinicId, input);
  const lines = await resolveLines(tx, input.clinicId, input.lines);
  const totals = computeTotals(lines, input.discount);
  if (totals.totalCents <= 0) throw new DomainError("El total tiene que ser mayor a cero.");
  assertDiscountAllowed(totals.baseCents, totals.totalCents, input.maxDiscountPct);
  const { lines: pays, paid } = validatePayments(input.payments, totals.totalCents);
  if (totals.totalCents - paid > 0 && !parties.ownerId) throw new DomainError("Para dejar saldo a cuenta elegí un cliente: consumidor final paga todo en el momento.");

  const sale = await writeSale(tx, input, "COMPLETED", lines, parties, totals, paid);

  for (const l of lines) {
    if (!l.trackStock) continue;
    await moveStock(tx, { clinicId: input.clinicId, productId: l.productId, type: "SALE", qtyMilli: -l.qtyMilli, unitCostCents: l.costCents, saleId: sale.id, note: pad(sale.number), createdById: input.createdById, at });
  }
  await createSalePayments(tx, sale, pays, totals.byCategory, input.createdById ?? null, at);
  return sale;
}

async function createSalePayments(
  tx: Tx,
  sale: Sale,
  payments: PaymentLineInput[],
  capacityByCategory: Record<string, number>,
  createdById: string | null,
  paidAt: Date,
) {
  const rows = planPaymentRows(payments, capacityByCategory);
  for (const r of rows) {
    await tx.payment.create({
      data: {
        clinicId: sale.clinicId,
        amountCents: r.amountCents,
        category: r.category,
        method: r.method,
        description: `Venta ${pad(sale.number)}`,
        paidAt,
        ownerId: sale.ownerId,
        petId: sale.petId,
        createdById,
        saleId: sale.id,
      },
    });
  }
}

/** Total por categoría de cobro de una venta ya guardada: reparte el descuento global igual que `computeTotals`. */
function netByCategory(items: { lineTotalCents: number; paymentCategory: string }[], discountCents: number) {
  const shares = allocateByWeights(discountCents, items.map((i) => i.lineTotalCents));
  const out: Record<string, number> = {};
  items.forEach((i, idx) => {
    out[i.paymentCategory] = (out[i.paymentCategory] ?? 0) + i.lineTotalCents - shares[idx];
  });
  return out;
}

/**
 * Cobra (parte de) el saldo de una venta que quedó a cuenta. Genera más Payment con el mismo saleId,
 * repartidos entre las categorías que todavía no se cobraron completas. Es la base de la cuenta corriente (Fase 12).
 */
export async function paySaleBalance(
  db: PrismaClient,
  input: { clinicId: string; saleId: string; payments: PaymentLineInput[]; createdById?: string | null; at?: Date },
): Promise<Sale> {
  return db.$transaction((tx) => paySaleBalanceTx(tx, input));
}

/** Cuerpo de `paySaleBalance` dentro de una transacción ya abierta (lo reutiliza el pago a cuenta del cliente, que reparte entre varias ventas). */
export async function paySaleBalanceTx(
  tx: Tx,
  input: { clinicId: string; saleId: string; payments: PaymentLineInput[]; createdById?: string | null; at?: Date },
): Promise<Sale> {
  const sale = await tx.sale.findFirst({ where: { id: input.saleId, clinicId: input.clinicId }, include: { items: true } });
  if (!sale) throw new DomainError("La venta no existe.");
  if (sale.status !== "COMPLETED") throw new DomainError("Solo se cobra el saldo de ventas vigentes.");
  if (sale.balanceCents <= 0) throw new DomainError("Esta venta no tiene saldo pendiente.");
  const { lines, paid } = validatePayments(input.payments, sale.balanceCents);
  if (paid <= 0) throw new DomainError("Ingresá cuánto se cobra.");
  const already = await tx.payment.groupBy({ by: ["category"], where: { saleId: sale.id }, _sum: { amountCents: true } });
  const paidBy = new Map(already.map((a) => [a.category, a._sum.amountCents ?? 0]));
  const remaining: Record<string, number> = {};
  for (const [cat, total] of Object.entries(netByCategory(sale.items, sale.discountCents))) remaining[cat] = Math.max(total - (paidBy.get(cat) ?? 0), 0);
  await createSalePayments(tx, sale, lines, remaining, input.createdById ?? null, input.at ?? new Date());
  return tx.sale.update({ where: { id: sale.id }, data: { paidCents: { increment: paid }, balanceCents: { decrement: paid } } });
}

// ───────────────────────── Anular ─────────────────────────

/**
 * Anula una venta cobrada: devuelve el stock (movimiento VOID) y elimina sus Payment, de modo que Movimientos y Análisis
 * no cuenten plata que se devolvió. La auditoría queda en la venta: quién, cuándo, por qué y el detalle de lo devuelto
 * (`voidedPayments`). El comprobante no se borra ni se renumera.
 */
export async function voidSale(db: PrismaClient, input: { clinicId: string; saleId: string; voidedById?: string | null; reason?: string | null; at?: Date }): Promise<Sale> {
  return db.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({ where: { id: input.saleId, clinicId: input.clinicId }, include: { items: true } });
    if (!sale) throw new DomainError("La venta no existe.");
    if (sale.status === "VOIDED") throw new DomainError("Esta venta ya está anulada.");
    if (sale.status !== "COMPLETED") throw new DomainError("Solo se anulan ventas cobradas. Las pendientes se descartan.");
    const at = input.at ?? new Date();
    const reason = input.reason?.trim() || null;
    if (reason && reason.length > 300) throw new DomainError("El motivo es muy largo (máximo 300 caracteres).");
    for (const it of sale.items) {
      if (!it.productId || it.kind !== "PRODUCT") continue;
      const product = await tx.product.findUnique({ where: { id: it.productId }, select: { trackStock: true } });
      if (!product?.trackStock) continue;
      await moveStock(tx, { clinicId: input.clinicId, productId: it.productId, type: "VOID", qtyMilli: it.qtyMilli, unitCostCents: it.costCents, saleId: sale.id, note: `Anulación ${pad(sale.number)}`, createdById: input.voidedById, at });
    }
    const payments = await tx.payment.findMany({ where: { saleId: sale.id }, select: { method: true, category: true, amountCents: true } });
    await tx.payment.deleteMany({ where: { saleId: sale.id } });
    return tx.sale.update({
      where: { id: sale.id },
      data: { status: "VOIDED", voidedAt: at, voidedById: input.voidedById ?? null, voidReason: reason, voidedPayments: JSON.stringify(payments), balanceCents: 0 },
    });
  });
}

// ───────────────────────── Consultas ─────────────────────────

export interface SaleFilters {
  range?: DateRange;
  /** "COMPLETED" | "VOIDED"; sin valor, ambas. */
  status?: string;
  source?: string;
  sellerId?: string;
  onlyWithBalance?: boolean;
  q?: string;
  limit?: number;
  timeZone?: string;
}

export async function listSales(db: PrismaClient, clinicId: string, f: SaleFilters = {}) {
  const tz = f.timeZone ?? "America/Argentina/Buenos_Aires";
  const where: Prisma.SaleWhereInput = { clinicId, status: f.status === "VOIDED" || f.status === "COMPLETED" ? f.status : { in: ["COMPLETED", "VOIDED"] } };
  if (f.range) where.completedAt = { gte: dayRange(f.range.from, tz).start, lt: dayRange(f.range.to, tz).end };
  if (f.source && (SALE_SOURCES as readonly string[]).includes(f.source)) where.source = f.source;
  if (f.sellerId) where.sellerId = f.sellerId;
  if (f.onlyWithBalance) where.balanceCents = { gt: 0 };
  const q = f.q?.trim();
  if (q) {
    const num = Number(q.replace(/^n?°?\s*/i, ""));
    const terms = q.split(/\s+/).filter(Boolean).slice(0, 4);
    where.AND = [
      {
        OR: [
          ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
          ...terms.map((t) => ({ owner: { OR: [{ firstName: { contains: t, mode: "insensitive" as const } }, { lastName: { contains: t, mode: "insensitive" as const } }] } })),
          ...terms.map((t) => ({ pet: { name: { contains: t, mode: "insensitive" as const } } })),
          ...terms.map((t) => ({ items: { some: { description: { contains: t, mode: "insensitive" as const } } } })),
        ],
      },
    ];
  }
  const take = Math.min(Math.max(f.limit ?? 300, 1), 1000);
  const [items, agg] = await Promise.all([
    db.sale.findMany({
      where,
      orderBy: [{ completedAt: "desc" }, { number: "desc" }],
      take,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        pet: { select: { id: true, name: true, species: true, photoUrl: true } },
        seller: { select: { id: true, name: true } },
        items: { select: { description: true, qtyMilli: true, unitLabel: true }, take: 3 },
        _count: { select: { items: true } },
        payments: { select: { method: true } },
      },
    }),
    db.sale.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { totalCents: true, balanceCents: true }, _count: true }),
  ]);
  return { items, totalCents: agg._sum.totalCents ?? 0, balanceCents: agg._sum.balanceCents ?? 0, count: agg._count, truncated: agg._count > items.filter((s) => s.status === "COMPLETED").length && items.length >= take };
}

export async function getSale(db: PrismaClient, clinicId: string, id: string) {
  return db.sale.findFirst({
    where: { id, clinicId },
    include: {
      items: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      owner: { select: { id: true, firstName: true, lastName: true, dni: true, phone: true } },
      pet: { select: { id: true, name: true, species: true, photoUrl: true } },
      seller: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      voidedBy: { select: { id: true, name: true } },
      event: { select: { id: true, eventType: { select: { name: true } } } },
    },
  });
}

/** Comandas y preventas por cobrar, la más antigua primero. */
export async function listPendingSales(db: PrismaClient, clinicId: string) {
  return db.sale.findMany({
    where: { clinicId, status: "OPEN", source: { not: "STAY" } },
    orderBy: { createdAt: "asc" },
    include: {
      owner: { select: { id: true, firstName: true, lastName: true } },
      pet: { select: { id: true, name: true, species: true, photoUrl: true } },
      seller: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      event: { select: { id: true, eventType: { select: { name: true } } } },
      items: { select: { description: true, qtyMilli: true, unitLabel: true }, orderBy: { createdAt: "asc" } },
    },
  });
}

export async function pendingSalesCount(db: PrismaClient, clinicId: string) {
  return db.sale.count({ where: { clinicId, status: "OPEN", source: { not: "STAY" } } });
}

/** Comanda abierta (o cobrada) de una atención, con sus renglones, para el diálogo de la historia clínica. */
export async function getEventOrder(db: PrismaClient, clinicId: string, eventId: string) {
  return db.sale.findFirst({
    where: { clinicId, eventId, status: { in: ["OPEN", "COMPLETED"] } },
    orderBy: { createdAt: "desc" },
    include: { items: { orderBy: { createdAt: "asc" } } },
  });
}

/** Resumen del período para la cabecera de Comprobantes + info para liquidar comisiones por vendedor. */
export async function salesSummary(db: PrismaClient, clinicId: string, range: DateRange, timeZone: string) {
  const completedAt = { gte: dayRange(range.from, timeZone).start, lt: dayRange(range.to, timeZone).end };
  const where = { clinicId, status: "COMPLETED", completedAt };
  const [agg, bySeller] = await Promise.all([
    db.sale.aggregate({ where, _sum: { totalCents: true, paidCents: true, balanceCents: true, discountCents: true }, _count: true }),
    db.sale.groupBy({ by: ["sellerId"], where, _sum: { totalCents: true }, _count: true }),
  ]);
  const staff = await db.staffUser.findMany({ where: { clinicId, id: { in: bySeller.map((s) => s.sellerId).filter((x): x is string => !!x) } }, select: { id: true, name: true } });
  const nameOf = new Map(staff.map((s) => [s.id, s.name]));
  return {
    count: agg._count,
    totalCents: agg._sum.totalCents ?? 0,
    paidCents: agg._sum.paidCents ?? 0,
    balanceCents: agg._sum.balanceCents ?? 0,
    sellers: bySeller
      .map((s) => ({ sellerId: s.sellerId, name: s.sellerId ? (nameOf.get(s.sellerId) ?? "Vendedor") : "Sin vendedor", count: s._count, totalCents: s._sum.totalCents ?? 0 }))
      .sort((a, b) => b.totalCents - a.totalCents),
  };
}

const LINK_SELECT = {
  id: true,
  number: true,
  status: true,
  source: true,
  totalCents: true,
  balanceCents: true,
  completedAt: true,
  createdAt: true,
  items: { select: { description: true }, take: 2 },
  _count: { select: { items: true } },
} satisfies Prisma.SaleSelect;

/** Ventas de un cliente / una mascota (para sus fichas). Incluye lo pendiente de cobro. */
export async function ownerSales(db: PrismaClient, clinicId: string, ownerId: string, limit = 6) {
  return db.sale.findMany({ where: { clinicId, ownerId, status: { in: ["OPEN", "COMPLETED", "VOIDED"] } }, orderBy: { createdAt: "desc" }, take: limit, select: LINK_SELECT });
}
export async function petSales(db: PrismaClient, clinicId: string, petId: string, limit = 6) {
  return db.sale.findMany({ where: { clinicId, petId, status: { in: ["OPEN", "COMPLETED", "VOIDED"] } }, orderBy: { createdAt: "desc" }, take: limit, select: LINK_SELECT });
}
