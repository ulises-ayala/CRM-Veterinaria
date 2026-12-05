/* Datos de demo de caja y cuentas corrientes (Fase 12). Idempotente: cada bloque se saltea si ya existe.
 * - Egresos de los últimos ~6 meses (alquiler, sueldos, servicios, impuestos, insumos, mantenimiento, publicidad).
 * - Egresos de las compras ya pagadas (repara las de la Fase 11) y un pago parcial a un proveedor.
 * - Dueños con deuda de distintas antigüedades (ventas a cuenta con los servicios reales de la app).
 * - Cierres de caja de los últimos días, con y sin diferencia.
 * Se arma con los mismos servicios que usa la app. Lo usa el seed y sirve para actualizar una base ya sembrada. */
import type { PrismaClient } from "@prisma/client";
import { zonedInstant } from "../src/lib/dates";
import { completeSale } from "../src/server/services/sales";
import { backfillPurchaseExpenses, payOwnerAccount, paySupplierAccount, supplierDebts } from "../src/server/services/accounts";
import { movementsByMethod } from "../src/server/services/cash";
import { closeCash } from "../src/server/services/cash";
import { expectedCash } from "../src/lib/account-math";

const DEMO_NOTE = "Demo cuenta corriente";

/** PRNG propio y determinístico: no toca el del resto del seed. */
function prng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return s / 4_294_967_296;
  };
}

const pesos = (n: number) => Math.round(n) * 100;

export async function applyCashDemo(db: PrismaClient, clinicId: string, opts: { adminId?: string | null; receptionId?: string | null } = {}) {
  const tz = (await db.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } }))?.timezone ?? "America/Argentina/Buenos_Aires";
  const log = { purchaseExpenses: 0, expenses: 0, debtSales: 0, supplierPayments: 0, closures: 0 };
  const rand = prng(20_261_205);
  const admin = opts.adminId ?? (await db.staffUser.findFirst({ where: { clinicId, role: "ADMIN" }, select: { id: true } }))?.id ?? null;
  const reception = opts.receptionId ?? (await db.staffUser.findFirst({ where: { clinicId, role: "RECEPTION" }, select: { id: true } }))?.id ?? admin;

  // 1) Pagos de compras de la Fase 11 → egresos
  log.purchaseExpenses = await backfillPurchaseExpenses(db, clinicId);

  // 2) Egresos por concepto, últimos ~6 meses
  const hasManual = await db.expense.count({ where: { clinicId, category: { not: "SUPPLIER" } } });
  if (!hasManual) {
    const rows: { day: number; hour: number; category: string; method: string; amount: number; description: string; by: string | null }[] = [];
    for (let m = 0; m < 6; m++) {
      // `m` meses atrás, aprox. 30 días cada uno; el día 0 es hoy.
      const base = -m * 30;
      const at = (d: number) => base - d; // d días antes del "fin de mes" correspondiente
      const infl = 1 + (5 - m) * 0.025; // la inflación argentina: los meses más viejos fueron más baratos
      const q = (v: number) => Math.round((v * infl) / 500) * 500;
      const push = (day: number, hour: number, category: string, method: string, amount: number, description: string, by = admin) => {
        if (day <= 0) rows.push({ day, hour, category, method, amount, description, by });
      };
      push(at(24), 10, "RENT", "TRANSFER", q(520_000), "Alquiler del local");
      push(at(22), 11, "SALARIES", "TRANSFER", q(1_480_000), "Sueldos veterinarios");
      push(at(22), 11, "SALARIES", "TRANSFER", q(760_000), "Sueldo recepción y peluquería");
      push(at(21), 12, "SALARIES", "TRANSFER", q(610_000), "Cargas sociales y aportes");
      push(at(20), 9, "UTILITIES", "TRANSFER", q(82_400), "Luz");
      push(at(19), 9, "UTILITIES", "TRANSFER", q(34_900), "Internet y telefonía");
      push(at(18), 9, "UTILITIES", "DEBIT", q(23_700), "Gas");
      push(at(17), 14, "TAXES", "TRANSFER", q(138_000), "Monotributo / Ingresos Brutos");
      push(at(16), 14, "TAXES", "TRANSFER", q(41_500), "Tasa municipal de comercio");
      push(at(15), 16, "MARKETING", "CREDIT", q(28_000), "Publicidad en Instagram");
      if (m % 2 === 0) push(at(12), 15, "MAINTENANCE", "CASH", q(36_000 + rand() * 40_000), "Service del autoclave y arreglos del local", reception);
      if (m % 3 === 1) push(at(9), 11, "MAINTENANCE", "TRANSFER", q(95_000), "Mantenimiento de equipos (rayos y ecógrafo)");
      for (let w = 0; w < 4; w++) {
        const what = ["Gasas, guantes y barbijos", "Insumos de limpieza", "Papelería y rótulos", "Descartables y jeringas", "Café, agua y artículos de librería"][Math.floor(rand() * 5)];
        push(at(2 + w * 7), 10 + Math.floor(rand() * 6), "SUPPLIES", "CASH", q(14_000 + rand() * 38_000), what, reception);
      }
    }
    for (const r of rows) {
      await db.expense.create({
        data: { clinicId, amountCents: pesos(r.amount), category: r.category, method: r.method, description: r.description, paidAt: zonedInstant(r.day, r.hour, 0, tz), createdById: r.by },
      });
      log.expenses++;
    }
  }

  // 3) Dueños con deuda de distintas antigüedades (ventas a cuenta)
  const demoSales = await db.sale.count({ where: { clinicId, note: DEMO_NOTE } });
  if (!demoSales) {
    const services = await db.product.findMany({ where: { clinicId, kind: "SERVICE", priceMode: "FIXED", active: true, priceCents: { gt: 0 } }, orderBy: { priceCents: "desc" }, take: 6 });
    const owners = await db.owner.findMany({ where: { clinicId, email: { not: "dueno@demo.vet" } }, orderBy: { lastName: "asc" }, take: 7 });
    if (services.length >= 2 && owners.length >= 5) {
      // [dueño, días atrás, servicio, cantidad, % pagado en el momento]
      const plan: [number, number, number, number, number][] = [
        [0, 3, 0, 1, 0],
        [0, 21, 1, 2, 40],
        [1, 12, 0, 2, 50],
        [2, 38, 1, 1, 0],
        [2, 52, 0, 1, 0],
        [3, 74, 0, 3, 30],
        [4, 96, 1, 2, 0],
        [4, 133, 0, 1, 0],
        [5, 7, 1, 3, 0],
      ];
      for (const [oi, daysAgo, si, qty, pct] of plan) {
        const owner = owners[oi];
        const service = services[si % services.length];
        if (!owner) continue;
        const total = service.priceCents * qty;
        const paid = Math.floor((total * pct) / 100 / 100) * 100;
        await completeSale(db, {
          clinicId,
          ownerId: owner.id,
          createdById: reception,
          sellerId: reception,
          maxDiscountPct: 100,
          note: DEMO_NOTE,
          at: zonedInstant(-daysAgo, 11 + (daysAgo % 5), 0, tz),
          lines: [{ productId: service.id, qtyMilli: qty * 1000 }],
          payments: paid > 0 ? [{ method: "CASH", amountCents: paid }] : [],
        });
        log.debtSales++;
      }
      // Un pago parcial a cuenta (FIFO): el dueño 2 abonó una parte hace 15 días
      const o2 = owners[2];
      const debt = await db.sale.aggregate({ where: { clinicId, ownerId: o2.id, status: "COMPLETED" }, _sum: { balanceCents: true } });
      const part = Math.floor(((debt._sum.balanceCents ?? 0) * 0.3) / 100) * 100;
      if (part > 0) await payOwnerAccount(db, { clinicId, ownerId: o2.id, payments: [{ method: "TRANSFER", amountCents: part }], createdById: reception, at: zonedInstant(-15, 17, 0, tz) });
    }
  }

  // 4) Un pago parcial al proveedor con más deuda (FIFO entre sus compras)
  const alreadyPaid = await db.expense.count({ where: { clinicId, category: "SUPPLIER", description: { startsWith: "Pago · " } } });
  if (!alreadyPaid) {
    const { rows } = await supplierDebts(db, clinicId, tz);
    const top = rows[0];
    if (top) {
      const amount = Math.floor((top.balanceCents * 0.4) / 10_000) * 10_000;
      if (amount > 0) {
        await paySupplierAccount(db, { clinicId, supplierId: top.supplierId, payments: [{ method: "TRANSFER", amountCents: amount }], createdById: admin, at: zonedInstant(-4, 12, 0, tz) });
        log.supplierPayments++;
      }
    }
  }

  // 5) Cierres de caja de los últimos días (los esperados salen de los cobros y egresos en efectivo reales)
  if ((await db.cashClosure.count({ where: { clinicId } })) === 0) {
    const diffs: [number, string | null][] = [[0, null], [0, null], [-1_500, "Faltó un vuelto de la venta de alimento"], [0, null], [2_000, "Sobró de un cobro sin ticket"], [0, null], [0, null], [-500, "Redondeo en una venta de mostrador"]];
    for (let i = 0; i < diffs.length; i++) {
      const daysAgo = diffs.length - i; // el último cierre es de ayer
      const at = zonedInstant(-daysAgo, 20, 15, tz);
      const last = await db.cashClosure.findFirst({ where: { clinicId }, orderBy: { closedAt: "desc" } });
      const since = last?.closedAt ?? zonedInstant(-daysAgo, 0, 0, tz);
      const m = await movementsByMethod(db, clinicId, last ? since : new Date(since.getTime() - 1), at);
      const opening = last?.countedCents ?? 50_000_00;
      const expected = expectedCash(opening, m.income.CASH, m.expense.CASH);
      const [delta, note] = diffs[i];
      await closeCash(db, { clinicId, countedCents: Math.max(expected + delta * 100, 0), openingCents: opening, note, closedById: i % 3 === 2 ? admin : reception, timeZone: tz, at });
      log.closures++;
    }
  }
  return log;
}
