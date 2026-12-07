import type { PrismaClient } from "@prisma/client";
import { fullName, whatsappLink } from "@/lib/format";
import { toDateInput, toLocalDateInput } from "@/lib/dates";
import { reminderMessage } from "@/lib/messages";
import { formatARSWhole } from "@/lib/money";
import type { ReportColumn, ReportParams, ReportRow, ReportTable } from "@/lib/reports";
import { dateFromAge, daysOverdue, inactivityCutoff, isInactive, ratio } from "@/lib/stats";
import { debtors } from "./accounts";
import { categoryLabel, loadSaleLines, NO_RUBRO, primaryOwnerOf } from "./stats";
import { PRODUCT_KIND_LABEL, type ProductKind } from "@/lib/constants";

/** Tope de filas por reporte: protege la pantalla y el CSV. Si hay más se avisa y se pide acotar. */
export const REPORT_ROW_LIMIT = 2000;

const ownerHref = (id: string | null | undefined) => (id ? `/panel/duenos/${id}` : null);
const petHref = (id: string) => `/panel/mascotas/${id}`;
const excerpt = (s: string | null, n = 90) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t || null;
};

export interface ReportOptions {
  eventTypes: { id: string; name: string; category: string }[];
  professionals: { id: string; name: string }[];
}

/** Opciones de los filtros (tipos de atención y profesionales), siempre de la clínica de la sesión. */
export async function reportOptions(db: PrismaClient, clinicId: string): Promise<ReportOptions> {
  const [eventTypes, staff] = await Promise.all([
    db.eventType.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true, category: true } }),
    db.staffUser.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return { eventTypes, professionals: staff };
}

// ───────────────────────── Bitácora de visitas ─────────────────────────

export async function visitLogReport(db: PrismaClient, clinicId: string, p: ReportParams): Promise<ReportTable> {
  const where = {
    clinicId,
    date: { gte: p.range.from, lte: p.range.to },
    ...(p.tipo ? { eventTypeId: p.tipo } : {}),
    ...(p.categoria ? { eventType: { category: p.categoria } } : {}),
    ...(p.profesional ? { staffUserId: p.profesional } : {}),
  };
  const [total, events] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: REPORT_ROW_LIMIT,
      select: {
        date: true,
        notes: true,
        petId: true,
        pet: { select: { name: true, species: true, owners: { select: { isPrimary: true, owner: { select: { id: true, firstName: true, lastName: true } } } } } },
        eventType: { select: { name: true, category: true } },
        staffUser: { select: { name: true } },
      },
    }),
  ]);
  const rows: ReportRow[] = events.map((e) => {
    const o = primaryOwnerOf(e.pet.owners)?.owner;
    return {
      date: toDateInput(e.date),
      pet: e.pet.name,
      petHref: petHref(e.petId),
      owner: o ? fullName(o) : null,
      ownerHref: ownerHref(o?.id),
      type: e.eventType.name,
      category: categoryLabel(e.eventType.category),
      professional: e.staffUser?.name ?? null,
      notes: excerpt(e.notes),
    };
  });
  const columns: ReportColumn[] = [
    { key: "date", label: "Fecha", kind: "date" },
    { key: "pet", label: "Paciente", kind: "text", linkKey: "petHref" },
    { key: "owner", label: "Dueño", kind: "text", linkKey: "ownerHref" },
    { key: "type", label: "Atención", kind: "text" },
    { key: "category", label: "Categoría", kind: "text" },
    { key: "professional", label: "Profesional", kind: "text" },
    { key: "notes", label: "Notas", kind: "text" },
  ];
  return {
    columns,
    rows,
    totals: null,
    truncated: total > rows.length,
    totalRows: total,
    summary: total === 0 ? "No hay atenciones con estos filtros." : `${total === 1 ? "1 atención" : `${total.toLocaleString("es-AR")} atenciones`} en el período.`,
    defaultSort: { key: "date", dir: "desc" },
  };
}

// ───────────────────────── Clientes sin actividad ─────────────────────────

const ACTIVITY_LABEL = { event: "Atención", sale: "Compra", appointment: "Turno" } as const;

export async function inactiveClientsReport(db: PrismaClient, clinicId: string, p: ReportParams, tz: string, today: Date): Promise<ReportTable> {
  const cutoff = inactivityCutoff(today, p.meses);
  const owners = await db.owner.findMany({
    where: { clinicId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      createdAt: true,
      pets: { select: { petId: true, pet: { select: { name: true, deceased: true } } } },
    },
  });
  const [eventMax, apptMax, saleMax] = await Promise.all([
    db.event.groupBy({ by: ["petId"], where: { clinicId }, _max: { date: true } }),
    db.appointment.groupBy({ by: ["petId"], where: { clinicId, status: { notIn: ["CANCELLED", "NO_SHOW"] } }, _max: { startsAt: true } }),
    db.sale.groupBy({ by: ["ownerId"], where: { clinicId, status: "COMPLETED", ownerId: { not: null } }, _max: { completedAt: true } }),
  ]);
  const eventByPet = new Map(eventMax.map((r) => [r.petId, r._max.date]));
  const apptByPet = new Map(apptMax.map((r) => [r.petId, r._max.startsAt]));
  const saleByOwner = new Map(saleMax.map((r) => [r.ownerId!, r._max.completedAt]));

  const rows: ReportRow[] = [];
  for (const o of owners) {
    // Sin mascotas vivas no hay a quién recordarle nada.
    if (o.pets.length > 0 && o.pets.every((x) => x.pet.deceased)) continue;
    let last: { at: Date; kind: keyof typeof ACTIVITY_LABEL } | null = null;
    const consider = (at: Date | null | undefined, kind: keyof typeof ACTIVITY_LABEL) => {
      if (at && (!last || at.getTime() > last.at.getTime())) last = { at, kind };
    };
    for (const x of o.pets) {
      consider(eventByPet.get(x.petId), "event");
      const appt = apptByPet.get(x.petId);
      consider(appt ? toDateOnlyLocal(appt, tz) : null, "appointment");
    }
    const sold = saleByOwner.get(o.id);
    consider(sold ? toDateOnlyLocal(sold, tz) : null, "sale");
    const found = last as { at: Date; kind: keyof typeof ACTIVITY_LABEL } | null;
    if (!isInactive(found?.at ?? null, toDateOnlyLocal(o.createdAt, tz), cutoff)) continue;
    const since = found?.at ?? toDateOnlyLocal(o.createdAt, tz);
    rows.push({
      owner: fullName(o),
      ownerHref: ownerHref(o.id),
      lastActivity: found ? toDateInput(found.at) : null,
      activityKind: found ? ACTIVITY_LABEL[found.kind] : "Sin actividad",
      days: Math.max(Math.round((today.getTime() - since.getTime()) / 86_400_000), 0),
      pets: o.pets.filter((x) => !x.pet.deceased).map((x) => x.pet.name).join(", ") || null,
      phone: o.phone,
      email: o.email,
    });
  }
  const columns: ReportColumn[] = [
    { key: "owner", label: "Cliente", kind: "text", linkKey: "ownerHref" },
    { key: "lastActivity", label: "Última actividad", kind: "date" },
    { key: "activityKind", label: "Qué fue", kind: "text" },
    { key: "days", label: "Sin venir hace", kind: "days" },
    { key: "pets", label: "Mascotas", kind: "text" },
    { key: "phone", label: "Teléfono", kind: "text" },
    { key: "email", label: "Email", kind: "text" },
  ];
  return {
    columns,
    rows,
    totals: null,
    truncated: false,
    totalRows: rows.length,
    note: `Cuenta atenciones de sus mascotas, compras y turnos (que no se hayan cancelado ni faltado). Corte: ${p.meses} meses.`,
    summary: rows.length === 0 ? `Nadie lleva más de ${p.meses} meses sin actividad.` : `${rows.length === 1 ? "1 cliente" : `${rows.length.toLocaleString("es-AR")} clientes`} sin actividad hace más de ${p.meses} meses.`,
    defaultSort: { key: "days", dir: "desc" },
  };
}

function toDateOnlyLocal(d: Date, tz: string): Date {
  const [y, m, day] = toLocalDateInput(d, tz).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day, 12));
}

// ───────────────────────── Deuda de clientes ─────────────────────────

export async function clientDebtReport(db: PrismaClient, clinicId: string, tz: string, today: Date): Promise<ReportTable> {
  const d = await debtors(db, clinicId, tz, new Date(today.getTime()));
  const rows: ReportRow[] = d.rows.map((r) => ({
    owner: r.name,
    ownerHref: `/panel/caja/cuentas/clientes/${r.ownerId}`,
    phone: r.phone,
    oldest: toDateInput(dateFromAge(today, r.oldestDays)),
    sales: r.salesCount,
    b0: r.aging["0-30"],
    b31: r.aging["31-60"],
    b61: r.aging["61-90"],
    b90: r.aging["90+"],
    total: r.balanceCents,
  }));
  const columns: ReportColumn[] = [
    { key: "owner", label: "Cliente", kind: "text", linkKey: "ownerHref" },
    { key: "phone", label: "Teléfono", kind: "text" },
    { key: "oldest", label: "Deuda más vieja desde", kind: "date" },
    { key: "sales", label: "Ventas a cuenta", kind: "int" },
    { key: "b0", label: "0 a 30 días", kind: "money" },
    { key: "b31", label: "31 a 60 días", kind: "money" },
    { key: "b61", label: "61 a 90 días", kind: "money" },
    { key: "b90", label: "Más de 90 días", kind: "money" },
    { key: "total", label: "Debe", kind: "money" },
  ];
  const sum = (k: string) => rows.reduce((n, r) => n + Number(r[k] ?? 0), 0);
  return {
    columns,
    rows,
    totals: rows.length ? { sales: sum("sales"), b0: d.aging["0-30"], b31: d.aging["31-60"], b61: d.aging["61-90"], b90: d.aging["90+"], total: d.totalCents } : null,
    truncated: false,
    totalRows: rows.length,
    note: "La antigüedad se cuenta desde el día de cada venta a cuenta.",
    summary: rows.length === 0 ? "Nadie debe nada." : `${rows.length === 1 ? "1 cliente debe" : `${rows.length} clientes deben`} ${formatARSWhole(d.totalCents)} en total.`,
    defaultSort: { key: "total", dir: "desc" },
  };
}

// ───────────────────────── Ventas por rubro ─────────────────────────

export async function salesByRubroReport(db: PrismaClient, clinicId: string, p: ReportParams, tz: string): Promise<ReportTable> {
  const lines = await loadSaleLines(db, clinicId, p.range, tz);
  interface G { rubro: string; kind: string; lines: number; qty: number; revenue: number; costedRevenue: number; cost: number }
  const groups = new Map<string, G>();
  for (const l of lines) {
    const rubro = p.agrupar === "tipo" ? "" : l.rubro;
    const kind = p.agrupar === "rubro" ? "" : l.kind;
    const key = `${rubro}\u0000${kind}`;
    const g = groups.get(key) ?? { rubro, kind, lines: 0, qty: 0, revenue: 0, costedRevenue: 0, cost: 0 };
    g.lines += 1;
    g.qty += l.qtyMilli;
    g.revenue += l.netCents;
    if (l.costCents > 0) {
      g.costedRevenue += l.netCents;
      g.cost += l.costCents;
    }
    groups.set(key, g);
  }
  const total = lines.reduce((n, l) => n + l.netCents, 0);
  const rows: ReportRow[] = [...groups.values()].map((g) => ({
    rubro: g.rubro || null,
    kind: g.kind ? (PRODUCT_KIND_LABEL[g.kind as ProductKind] ?? g.kind) : null,
    lines: g.lines,
    qty: Math.round(g.qty) / 1000,
    revenue: g.revenue,
    cost: g.costedRevenue > 0 ? g.cost : null,
    margin: g.costedRevenue > 0 ? g.costedRevenue - g.cost : null,
    marginPct: g.costedRevenue > 0 ? (g.costedRevenue - g.cost) / g.costedRevenue : null,
    share: ratio(g.revenue, total),
  }));
  const columns: ReportColumn[] = [];
  if (p.agrupar !== "tipo") columns.push({ key: "rubro", label: "Rubro", kind: "text" });
  if (p.agrupar !== "rubro") columns.push({ key: "kind", label: "Tipo", kind: "text" });
  columns.push(
    { key: "lines", label: "Renglones", kind: "int" },
    { key: "qty", label: "Cantidad", kind: "decimal" },
    { key: "revenue", label: "Ingresos", kind: "money" },
    { key: "cost", label: "Costo", kind: "money" },
    { key: "margin", label: "Margen", kind: "money" },
    { key: "marginPct", label: "Margen %", kind: "percent" },
    { key: "share", label: "% del total", kind: "percent" },
  );
  const costedRev = [...groups.values()].reduce((n, g) => n + g.costedRevenue, 0);
  const costTotal = [...groups.values()].reduce((n, g) => n + g.cost, 0);
  return {
    columns,
    rows,
    totals: rows.length
      ? {
          lines: lines.length,
          qty: Math.round(lines.reduce((n, l) => n + l.qtyMilli, 0)) / 1000,
          revenue: total,
          cost: costedRev > 0 ? costTotal : null,
          margin: costedRev > 0 ? costedRev - costTotal : null,
          marginPct: costedRev > 0 ? (costedRev - costTotal) / costedRev : null,
          share: 1,
        }
      : null,
    truncated: false,
    totalRows: rows.length,
    note: `El margen se calcula solo sobre los renglones con costo cargado. Los servicios sin costo no entran. Los renglones sin rubro figuran como "${NO_RUBRO}". La cantidad suma unidades de distinta medida (u, kg, l).`,
    summary: rows.length === 0 ? "No hay ventas en el período." : `${formatARSWhole(total)} vendidos en ${lines.length.toLocaleString("es-AR")} renglones.`,
    defaultSort: { key: "revenue", dir: "desc" },
  };
}

// ───────────────────────── Vencidos ─────────────────────────

export async function overdueReport(db: PrismaClient, clinicId: string, p: ReportParams, today: Date, clinicName: string): Promise<ReportTable> {
  const catFilter =
    p.categoria === "OTHER"
      ? { OR: [{ eventTypeId: null }, { eventType: { category: { notIn: ["VACCINE", "DEWORMING", "CHECKUP"] } } }] }
      : p.categoria
        ? { eventType: { category: p.categoria } }
        : {};
  const where = { clinicId, status: { in: ["PENDING", "NOTIFIED"] }, dueDate: { lt: today }, pet: { deceased: false }, ...catFilter };
  const [total, reminders] = await Promise.all([
    db.reminder.count({ where }),
    db.reminder.findMany({
      where,
      orderBy: { dueDate: "asc" },
      take: REPORT_ROW_LIMIT,
      select: {
        id: true,
        title: true,
        dueDate: true,
        status: true,
        petId: true,
        eventType: { select: { category: true } },
        pet: { select: { name: true, owners: { select: { isPrimary: true, owner: { select: { id: true, firstName: true, lastName: true, phone: true } } } } } },
      },
    }),
  ]);
  const rows: ReportRow[] = reminders.map((r) => {
    const o = primaryOwnerOf(r.pet.owners)?.owner;
    const msg = reminderMessage({ ownerFirstName: o?.firstName, clinicName, petName: r.pet.name, title: r.title, dueDate: r.dueDate, overdue: true });
    return {
      pet: r.pet.name,
      petHref: petHref(r.petId),
      owner: o ? fullName(o) : null,
      ownerHref: ownerHref(o?.id),
      title: r.title,
      category: r.eventType ? categoryLabel(r.eventType.category) : "Manual",
      due: toDateInput(r.dueDate),
      days: daysOverdue(r.dueDate, today),
      status: r.status === "NOTIFIED" ? "Avisado" : "Sin avisar",
      phone: o?.phone ?? null,
      waHref: whatsappLink(o?.phone, msg),
      wa: whatsappLink(o?.phone, msg) ? "WhatsApp" : null,
    };
  });
  const columns: ReportColumn[] = [
    { key: "pet", label: "Paciente", kind: "text", linkKey: "petHref" },
    { key: "owner", label: "Dueño", kind: "text", linkKey: "ownerHref" },
    { key: "title", label: "Qué vence", kind: "text" },
    { key: "category", label: "Categoría", kind: "text" },
    { key: "due", label: "Vencía el", kind: "date" },
    { key: "days", label: "Atraso", kind: "days" },
    { key: "status", label: "Aviso", kind: "text" },
    { key: "phone", label: "Teléfono", kind: "text" },
    { key: "wa", label: "Avisar", kind: "text", linkKey: "waHref", fixed: true, screenOnly: true },
  ];
  return {
    columns,
    rows,
    totals: null,
    truncated: total > rows.length,
    totalRows: total,
    summary: total === 0 ? "No hay nada vencido. Todo al día." : `${total === 1 ? "1 vencido" : `${total.toLocaleString("es-AR")} vencidos`} para avisar.`,
    defaultSort: { key: "days", dir: "desc" },
  };
}

/** Corre un reporte con parámetros ya validados (`parseReportParams`). El permiso lo chequea quien llama. */
export async function runReport(
  db: PrismaClient,
  clinicId: string,
  ctx: { timeZone: string; today: Date; clinicName: string },
  p: ReportParams,
): Promise<ReportTable> {
  switch (p.key) {
    case "bitacora":
      return visitLogReport(db, clinicId, p);
    case "sin-actividad":
      return inactiveClientsReport(db, clinicId, p, ctx.timeZone, ctx.today);
    case "deuda":
      return clientDebtReport(db, clinicId, ctx.timeZone, ctx.today);
    case "rubros":
      return salesByRubroReport(db, clinicId, p, ctx.timeZone);
    case "vencidos":
      return overdueReport(db, clinicId, p, ctx.today, ctx.clinicName);
  }
}
