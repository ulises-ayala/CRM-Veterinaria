import type { Prisma, PrismaClient, Stay } from "@prisma/client";
import {
  APPETITE_VALUES,
  HYDRATION_VALUES,
  MUCOUS_VALUES,
  ORDER_ROUTES,
  ORDER_ROUTE_LABEL,
  STAY_ENTRY_KINDS,
  STAY_EVENT_TYPE_NAME,
  STAY_KINDS,
  type OrderRoute,
  type StayKind,
} from "@/lib/constants";
import { formatDate, formatTime, toDateOnly } from "@/lib/dates";
import { lineTotal, promoPrice } from "@/lib/sales-math";
import { chargeableNights, dischargeEventNotes, intervalsOverlap, isScheduledTime } from "@/lib/stays";
import { applyEvent, DomainError } from "./events";
import { cancelOpenSale, completeSaleTx, saveOpenSale, withNumberRetry, type PaymentLineInput, type SaleLineInput } from "./sales";

type Tx = Prisma.TransactionClient;

const HOUR = 3_600_000;
const text = (v: string | null | undefined, max: number, label: string) => {
  const t = v?.trim();
  if (!t) return null;
  if (t.length > max) throw new DomainError(`${label} es muy largo (máximo ${max} caracteres).`);
  return t;
};

// ───────────────────────── Ingreso y reservas ─────────────────────────

export interface AdmitInput {
  clinicId: string;
  petId: string;
  kind: string;
  /** true = reserva futura (solo guardería). */
  reserve?: boolean;
  kennelId?: string | null;
  admittedAt?: Date | null;
  expectedDischargeAt?: Date | null;
  reason?: string | null;
  diagnosis?: string | null;
  responsibleId?: string | null;
  dailyRateProductId?: string | null;
  foodPlan?: string | null;
  belongings?: string | null;
  emergencyContact?: string | null;
  notes?: string | null;
  createdById?: string | null;
  now?: Date;
}

/**
 * Jaulas: una estadía en curso por jaula. Las reservas no pueden pisarse en fechas con otra reserva ni con una
 * estadía en curso. Una estadía que ingresa ahora solo choca con otra en curso (las reservas se resuelven en el check-in).
 */
async function assertKennelFree(tx: Tx, p: { clinicId: string; kennelId: string; status: "ACTIVE" | "RESERVED"; start: Date; end: Date | null; excludeStayId?: string }) {
  const kennel = await tx.kennel.findFirst({ where: { id: p.kennelId, clinicId: p.clinicId } });
  if (!kennel) throw new DomainError("La jaula no existe.");
  if (!kennel.active) throw new DomainError(`La jaula ${kennel.name} está desactivada.`);
  const others = await tx.stay.findMany({
    where: { clinicId: p.clinicId, kennelId: p.kennelId, status: { in: ["ACTIVE", "RESERVED"] }, ...(p.excludeStayId ? { NOT: { id: p.excludeStayId } } : {}) },
    include: { pet: { select: { name: true } } },
  });
  for (const o of others) {
    let clash: boolean;
    if (p.status === "ACTIVE") clash = o.status === "ACTIVE";
    else clash = intervalsOverlap(p.start, p.end, o.admittedAt, o.expectedDischargeAt);
    if (clash) throw new DomainError(`La jaula ${kennel.name} ya está ${o.status === "ACTIVE" ? "ocupada" : "reservada en esas fechas"} por ${o.pet.name}.`);
  }
  return kennel;
}

async function resolveStaff(tx: Tx, clinicId: string, id: string | null | undefined) {
  if (!id) return null;
  const s = await tx.staffUser.findFirst({ where: { id, clinicId, role: { in: ["ADMIN", "VET"] } }, select: { id: true } });
  if (!s) throw new DomainError("El profesional responsable no existe.");
  return s.id;
}

async function resolveRate(tx: Tx, clinicId: string, id: string | null | undefined) {
  if (!id) return null;
  const p = await tx.product.findFirst({ where: { id, clinicId, kind: "SERVICE", active: true } });
  if (!p) throw new DomainError("El servicio de la tarifa diaria no existe.");
  if (p.priceMode === "OPEN") throw new DomainError("La tarifa diaria tiene que ser un servicio de precio fijo.");
  return p.id;
}

/**
 * Da ingreso (o reserva) a un paciente. Reglas:
 *  - una sola estadía EN CURSO por mascota;
 *  - una jaula = una estadía en curso (las reservas no pueden pisarse en fechas);
 *  - la internación es siempre inmediata; solo la guardería se puede reservar para más adelante.
 */
export async function admitStay(db: PrismaClient, input: AdmitInput): Promise<Stay> {
  const now = input.now ?? new Date();
  if (!(STAY_KINDS as readonly string[]).includes(input.kind)) throw new DomainError("Elegí internación o guardería.");
  const kind = input.kind as StayKind;
  const reserve = !!input.reserve;
  if (reserve && kind !== "BOARDING") throw new DomainError("Solo la guardería se puede reservar. La internación empieza al ingresar.");
  const admittedAt = reserve ? input.admittedAt : (input.admittedAt ?? now);
  if (!admittedAt) throw new DomainError("Elegí la fecha de ingreso de la reserva.");
  if (reserve && admittedAt.getTime() <= now.getTime()) throw new DomainError("La reserva tiene que ser para más adelante. Para ingresar ahora, usá “Ingresar”.");
  if (!reserve && admittedAt.getTime() > now.getTime() + 5 * 60_000) throw new DomainError("La fecha de ingreso no puede ser futura. Si es para más adelante, hacé una reserva.");
  const expected = input.expectedDischargeAt ?? null;
  if (expected && expected.getTime() <= admittedAt.getTime()) throw new DomainError("La salida prevista tiene que ser posterior al ingreso.");
  const reason = text(input.reason, 300, "El motivo");
  if (kind === "HOSPITALIZATION" && !reason) throw new DomainError("Escribí el motivo de la internación.");

  return db.$transaction(async (tx) => {
    const pet = await tx.pet.findFirst({ where: { id: input.petId, clinicId: input.clinicId }, include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } } });
    if (!pet) throw new DomainError("La mascota no existe.");
    if (pet.deceased) throw new DomainError(`${pet.name} figura en el recuerdo.`);
    const status = reserve ? "RESERVED" : "ACTIVE";
    const same = await tx.stay.findMany({ where: { clinicId: input.clinicId, petId: pet.id, status: { in: ["ACTIVE", "RESERVED"] } } });
    for (const s of same) {
      if (!reserve && s.status === "ACTIVE") throw new DomainError(`${pet.name} ya está ${s.kind === "HOSPITALIZATION" ? "internada" : "en la guardería"}.`);
      if (reserve && s.status === "ACTIVE") throw new DomainError(`${pet.name} está en la clínica ahora: no se puede reservar mientras tanto.`);
      if (reserve && s.status === "RESERVED" && intervalsOverlap(admittedAt, expected, s.admittedAt, s.expectedDischargeAt)) throw new DomainError(`${pet.name} ya tiene una reserva en esas fechas.`);
    }
    if (input.kennelId) await assertKennelFree(tx, { clinicId: input.clinicId, kennelId: input.kennelId, status, start: admittedAt, end: expected });
    // Responsable: el elegido (tiene que ser profesional) o, por defecto, quien ingresa si es profesional (recepción ingresa guardería sin responsable).
    const responsibleId = input.responsibleId ? await resolveStaff(tx, input.clinicId, input.responsibleId) : await resolveStaff(tx, input.clinicId, input.createdById).catch(() => null);
    const dailyRateProductId = await resolveRate(tx, input.clinicId, input.dailyRateProductId);
    return tx.stay.create({
      data: {
        clinicId: input.clinicId,
        petId: pet.id,
        ownerId: pet.owners[0]?.ownerId ?? null,
        kind,
        status,
        kennelId: input.kennelId || null,
        admittedAt,
        expectedDischargeAt: expected,
        reason,
        diagnosis: text(input.diagnosis, 300, "El diagnóstico"),
        responsibleId,
        createdById: input.createdById ?? null,
        dailyRateProductId,
        foodPlan: text(input.foodPlan, 400, "El plan de comida"),
        belongings: text(input.belongings, 400, "Las pertenencias"),
        emergencyContact: text(input.emergencyContact, 200, "El contacto de emergencia"),
        notes: text(input.notes, 600, "Las notas"),
      },
    });
  });
}

/** Convierte una reserva en estadía en curso (el paciente llegó). */
export async function checkInReservation(db: PrismaClient, input: { clinicId: string; stayId: string; kennelId?: string | null; now?: Date }): Promise<Stay> {
  const now = input.now ?? new Date();
  return db.$transaction(async (tx) => {
    const stay = await tx.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId }, include: { pet: { select: { name: true } } } });
    if (!stay) throw new DomainError("La estadía no existe.");
    if (stay.status !== "RESERVED") throw new DomainError("Solo se puede ingresar una reserva.");
    const active = await tx.stay.findFirst({ where: { clinicId: input.clinicId, petId: stay.petId, status: "ACTIVE" } });
    if (active) throw new DomainError(`${stay.pet.name} ya está en la clínica.`);
    const kennelId = input.kennelId === undefined ? stay.kennelId : input.kennelId;
    if (kennelId) await assertKennelFree(tx, { clinicId: input.clinicId, kennelId, status: "ACTIVE", start: now, end: stay.expectedDischargeAt, excludeStayId: stay.id });
    const res = await tx.stay.updateMany({ where: { id: stay.id, status: "RESERVED" }, data: { status: "ACTIVE", admittedAt: now, kennelId } });
    if (res.count !== 1) throw new DomainError("Alguien más ya cambió esta reserva. Actualizá la pantalla.");
    return tx.stay.findUniqueOrThrow({ where: { id: stay.id } });
  });
}

export interface UpdateStayInput {
  clinicId: string;
  stayId: string;
  kennelId?: string | null;
  expectedDischargeAt?: Date | null;
  reason?: string | null;
  diagnosis?: string | null;
  responsibleId?: string | null;
  dailyRateProductId?: string | null;
  foodPlan?: string | null;
  belongings?: string | null;
  emergencyContact?: string | null;
  notes?: string | null;
}

/** Edita los datos de una estadía abierta (cambiar de jaula incluido). Los campos no enviados no se tocan. */
export async function updateStay(db: PrismaClient, input: UpdateStayInput): Promise<Stay> {
  return db.$transaction(async (tx) => {
    const stay = await tx.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId } });
    if (!stay) throw new DomainError("La estadía no existe.");
    if (stay.status !== "ACTIVE" && stay.status !== "RESERVED") throw new DomainError("Esta estadía ya está cerrada.");
    const data: Prisma.StayUncheckedUpdateInput = {};
    const expected = input.expectedDischargeAt === undefined ? stay.expectedDischargeAt : input.expectedDischargeAt;
    if (input.expectedDischargeAt !== undefined) {
      if (expected && expected.getTime() <= stay.admittedAt.getTime()) throw new DomainError("La salida prevista tiene que ser posterior al ingreso.");
      data.expectedDischargeAt = expected;
    }
    if (input.kennelId !== undefined) {
      if (input.kennelId) await assertKennelFree(tx, { clinicId: input.clinicId, kennelId: input.kennelId, status: stay.status as "ACTIVE" | "RESERVED", start: stay.admittedAt, end: expected, excludeStayId: stay.id });
      data.kennelId = input.kennelId || null;
    }
    if (input.reason !== undefined) {
      const r = text(input.reason, 300, "El motivo");
      if (!r && stay.kind === "HOSPITALIZATION") throw new DomainError("El motivo de la internación no puede quedar vacío.");
      data.reason = r;
    }
    if (input.diagnosis !== undefined) data.diagnosis = text(input.diagnosis, 300, "El diagnóstico");
    if (input.responsibleId !== undefined) data.responsibleId = await resolveStaff(tx, input.clinicId, input.responsibleId);
    if (input.dailyRateProductId !== undefined) data.dailyRateProductId = await resolveRate(tx, input.clinicId, input.dailyRateProductId);
    if (input.foodPlan !== undefined) data.foodPlan = text(input.foodPlan, 400, "El plan de comida");
    if (input.belongings !== undefined) data.belongings = text(input.belongings, 400, "Las pertenencias");
    if (input.emergencyContact !== undefined) data.emergencyContact = text(input.emergencyContact, 200, "El contacto de emergencia");
    if (input.notes !== undefined) data.notes = text(input.notes, 600, "Las notas");
    return tx.stay.update({ where: { id: stay.id }, data });
  });
}

// ───────────────────────── Evolución clínica ─────────────────────────

export interface EntryInput {
  clinicId: string;
  stayId: string;
  authorId: string;
  kind: string;
  at?: Date;
  text?: string | null;
  temperatureC?: number | null;
  heartRate?: number | null;
  respRate?: number | null;
  weightKg?: number | null;
  painScore?: number | null;
  mucous?: string | null;
  hydration?: string | null;
  appetite?: string | null;
  visibleToOwner?: boolean;
  now?: Date;
}

function inRange(v: number | null | undefined, min: number, max: number, label: string, int = false) {
  if (v == null) return null;
  if (!Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new DomainError(`${label}: ingresá un valor entre ${min} y ${max}.`);
  return v;
}
function oneOf<T extends string>(v: string | null | undefined, list: readonly T[], label: string): T | null {
  if (!v) return null;
  if (!(list as readonly string[]).includes(v)) throw new DomainError(`${label} no es válido.`);
  return v as T;
}

/**
 * Agrega una entrada a la evolución. Una entrada con peso crea también el pesaje en la ficha de la mascota.
 * Los signos vitales se aceptan en cualquier tipo de entrada (se pueden anotar junto con una nota).
 */
export async function addStayEntry(db: PrismaClient, input: EntryInput) {
  const now = input.now ?? new Date();
  if (!(STAY_ENTRY_KINDS as readonly string[]).includes(input.kind)) throw new DomainError("El tipo de anotación no es válido.");
  const at = input.at ?? now;
  if (at.getTime() > now.getTime() + 5 * 60_000) throw new DomainError("La hora no puede ser futura.");
  const body = text(input.text, 2000, "El texto");
  const data = {
    temperatureC: inRange(input.temperatureC, 30, 45, "Temperatura"),
    heartRate: inRange(input.heartRate, 10, 400, "Frecuencia cardíaca", true),
    respRate: inRange(input.respRate, 2, 200, "Frecuencia respiratoria", true),
    weightKg: inRange(input.weightKg, 0.01, 300, "Peso"),
    painScore: inRange(input.painScore, 0, 4, "Dolor", true),
    mucous: oneOf(input.mucous, MUCOUS_VALUES, "El color de mucosas"),
    hydration: oneOf(input.hydration, HYDRATION_VALUES, "La hidratación"),
    appetite: oneOf(input.appetite, APPETITE_VALUES, "El apetito"),
  };
  const hasVital = Object.values(data).some((v) => v != null);
  if (!body && !hasVital) throw new DomainError("Escribí una nota o cargá algún signo vital.");
  return db.$transaction(async (tx) => {
    const stay = await tx.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId }, include: { clinic: { select: { timezone: true } } } });
    if (!stay) throw new DomainError("La estadía no existe.");
    if (stay.status !== "ACTIVE") throw new DomainError("Solo se puede anotar en estadías en curso.");
    if (at.getTime() < stay.admittedAt.getTime() - 60_000) throw new DomainError("La anotación es anterior al ingreso.");
    const author = await tx.staffUser.findFirst({ where: { id: input.authorId, clinicId: input.clinicId }, select: { id: true } });
    if (!author) throw new DomainError("El usuario no existe.");
    const entry = await tx.stayEntry.create({ data: { stayId: stay.id, at, authorId: author.id, kind: input.kind, text: body, visibleToOwner: !!input.visibleToOwner, ...data } });
    if (data.weightKg != null) {
      await tx.weightRecord.create({ data: { petId: stay.petId, weightKg: data.weightKg, date: toDateOnly(at, stay.clinic.timezone), note: stay.kind === "HOSPITALIZATION" ? "Registrado en la internación" : "Registrado en la guardería" } });
    }
    return entry;
  });
}

export async function deleteStayEntry(db: PrismaClient, clinicId: string, entryId: string) {
  const e = await db.stayEntry.findFirst({ where: { id: entryId, stay: { clinicId } }, include: { stay: { select: { status: true } } } });
  if (!e) throw new DomainError("La anotación no existe.");
  if (e.stay.status !== "ACTIVE") throw new DomainError("La estadía ya está cerrada.");
  await db.stayEntry.delete({ where: { id: entryId } });
}

// ───────────────────────── Indicaciones y dosis ─────────────────────────

export interface OrderInput {
  clinicId: string;
  stayId: string;
  drug: string;
  dose: string;
  route: string;
  everyHours: number;
  startsAt?: Date;
  endsAt?: Date | null;
  productId?: string | null;
  notes?: string | null;
  createdById?: string | null;
  now?: Date;
}

export async function addStayOrder(db: PrismaClient, input: OrderInput) {
  const now = input.now ?? new Date();
  const drug = text(input.drug, 120, "El fármaco");
  const dose = text(input.dose, 120, "La dosis");
  if (!drug) throw new DomainError("Ingresá el fármaco o la indicación.");
  if (!dose) throw new DomainError("Ingresá la dosis.");
  if (!(ORDER_ROUTES as readonly string[]).includes(input.route)) throw new DomainError("Elegí la vía de administración.");
  if (!Number.isInteger(input.everyHours) || input.everyHours < 1 || input.everyHours > 168) throw new DomainError("La frecuencia va de 1 a 168 horas.");
  const startsAt = input.startsAt ?? now;
  if (input.endsAt && input.endsAt.getTime() <= startsAt.getTime()) throw new DomainError("El fin del tratamiento tiene que ser posterior al inicio.");
  const stay = await db.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId } });
  if (!stay) throw new DomainError("La estadía no existe.");
  if (stay.status !== "ACTIVE") throw new DomainError("Solo se puede indicar tratamiento en estadías en curso.");
  if (input.productId && !(await db.product.findFirst({ where: { id: input.productId, clinicId: input.clinicId }, select: { id: true } }))) throw new DomainError("El producto no existe.");
  return db.stayOrder.create({
    data: { stayId: stay.id, productId: input.productId || null, drug, dose, route: input.route, everyHours: input.everyHours, startsAt, endsAt: input.endsAt ?? null, notes: text(input.notes, 300, "Las notas"), createdById: input.createdById ?? null },
  });
}

export async function stopStayOrder(db: PrismaClient, clinicId: string, orderId: string) {
  const o = await db.stayOrder.findFirst({ where: { id: orderId, stay: { clinicId } } });
  if (!o) throw new DomainError("La indicación no existe.");
  return db.stayOrder.update({ where: { id: orderId }, data: { active: false } });
}

export interface DoseInput {
  clinicId: string;
  stayId: string;
  orderId: string;
  scheduledFor: Date;
  actorId: string;
  /** Si viene, la dosis se omite (con motivo) en lugar de darse. */
  skippedReason?: string | null;
  /** Agrega el producto vinculado a la indicación a los cargos de la estadía. */
  charge?: boolean;
  maxDiscountPct?: number;
  now?: Date;
}

/** Marca una dosis como administrada (quién y cuándo) u omitida con motivo. Deja una entrada de medicación en la evolución. */
export async function resolveDose(db: PrismaClient, input: DoseInput) {
  const now = input.now ?? new Date();
  const order = await db.stayOrder.findFirst({ where: { id: input.orderId, stayId: input.stayId, stay: { clinicId: input.clinicId } }, include: { stay: { include: { clinic: { select: { timezone: true } } } } } });
  if (!order) throw new DomainError("La indicación no existe.");
  if (order.stay.status !== "ACTIVE") throw new DomainError("La estadía ya no está en curso.");
  if (!order.active) throw new DomainError("Esa indicación ya está suspendida.");
  if (!isScheduledTime({ startsAt: order.startsAt, everyHours: order.everyHours, endsAt: order.endsAt, at: input.scheduledFor })) throw new DomainError("Ese horario no corresponde a la indicación.");
  if (input.scheduledFor.getTime() > now.getTime() + 6 * HOUR) throw new DomainError("Todavía falta mucho para esa dosis.");
  const skipped = input.skippedReason !== undefined && input.skippedReason !== null;
  const reason = skipped ? text(input.skippedReason, 200, "El motivo") : null;
  if (skipped && !reason) throw new DomainError("Contá por qué se omite la dosis.");
  const dup = await db.stayAdministration.findUnique({ where: { orderId_scheduledFor: { orderId: order.id, scheduledFor: input.scheduledFor } } });
  if (dup) throw new DomainError("Esa dosis ya está registrada.");
  const actor = await db.staffUser.findFirst({ where: { id: input.actorId, clinicId: input.clinicId }, select: { id: true } });
  if (!actor) throw new DomainError("El usuario no existe.");

  let charged = false;
  if (!skipped && input.charge && order.productId) {
    await addStayCharge(db, { clinicId: input.clinicId, stayId: order.stayId, productId: order.productId, qtyMilli: 1000, actorId: actor.id, maxDiscountPct: input.maxDiscountPct ?? 0 });
    charged = true;
  }
  const tz = order.stay.clinic.timezone;
  const label = `${order.drug} ${order.dose} (${ORDER_ROUTE_LABEL[order.route as OrderRoute] ?? order.route})`;
  return db.$transaction(async (tx) => {
    const adm = await tx.stayAdministration.create({
      data: { orderId: order.id, stayId: order.stayId, scheduledFor: input.scheduledFor, givenAt: skipped ? null : now, givenById: skipped ? null : actor.id, skippedReason: reason, charged },
    });
    await tx.stayEntry.create({
      data: {
        stayId: order.stayId,
        at: now,
        authorId: actor.id,
        kind: "MEDICATION",
        text: skipped ? `Se omitió ${label} de las ${formatTime(input.scheduledFor, tz)} hs. Motivo: ${reason}` : `Se administró ${label} (dosis de las ${formatTime(input.scheduledFor, tz)} hs).`,
      },
    });
    return adm;
  });
}

// ───────────────────────── Cargos a la cuenta ─────────────────────────

async function loadStay(db: PrismaClient, clinicId: string, stayId: string) {
  const stay = await db.stay.findFirst({ where: { id: stayId, clinicId }, include: { pet: { select: { name: true } } } });
  if (!stay) throw new DomainError("La estadía no existe.");
  return stay;
}

/** Comanda abierta vigente de la estadía (si alguien la descartó desde otro lado, se arma una nueva). */
async function openSaleOf(db: PrismaClient, clinicId: string, saleId: string | null) {
  if (!saleId) return null;
  const sale = await db.sale.findFirst({ where: { id: saleId, clinicId }, include: { items: { orderBy: { createdAt: "asc" } } } });
  return sale && sale.status === "OPEN" ? sale : null;
}

/**
 * Reemplaza los cargos de la estadía (productos y servicios aplicados) por los renglones enviados, igual que una comanda:
 * viven en una venta ABIERTA (origen "Internación") que no mueve stock ni genera cobros hasta el alta.
 * Sin renglones, descarta esa venta.
 */
export async function saveStayCharges(db: PrismaClient, input: { clinicId: string; stayId: string; lines: SaleLineInput[]; actorId: string; maxDiscountPct: number }) {
  const stay = await loadStay(db, input.clinicId, input.stayId);
  if (stay.status !== "ACTIVE") throw new DomainError("Solo se cargan productos en estadías en curso.");
  const existing = await openSaleOf(db, input.clinicId, stay.saleId);
  if (input.lines.length === 0) {
    if (existing) await cancelOpenSale(db, input.clinicId, existing.id);
    if (stay.saleId) await db.stay.update({ where: { id: stay.id }, data: { saleId: null } });
    return null;
  }
  const sale = await saveOpenSale(db, {
    clinicId: input.clinicId,
    saleId: existing?.id ?? null,
    source: "STAY",
    ownerId: stay.ownerId,
    petId: stay.petId,
    sellerId: input.actorId,
    createdById: input.actorId,
    lines: input.lines,
    maxDiscountPct: input.maxDiscountPct,
    note: `${stay.kind === "HOSPITALIZATION" ? "Internación" : "Guardería"} de ${stay.pet.name}`,
  });
  if (stay.saleId !== sale.id) await db.stay.update({ where: { id: stay.id }, data: { saleId: sale.id } });
  return sale;
}

/** Suma un producto a los cargos (junta cantidades si ya está). */
export async function addStayCharge(db: PrismaClient, input: { clinicId: string; stayId: string; productId: string; qtyMilli: number; actorId: string; maxDiscountPct: number }) {
  const stay = await loadStay(db, input.clinicId, input.stayId);
  const sale = await openSaleOf(db, input.clinicId, stay.saleId);
  const lines: SaleLineInput[] = (sale?.items ?? []).filter((i) => i.productId).map((i) => ({ productId: i.productId as string, qtyMilli: i.qtyMilli, unitPriceCents: i.unitPriceCents, discountPct: i.discountPct, description: i.description }));
  const product = await db.product.findFirst({ where: { id: input.productId, clinicId: input.clinicId } });
  if (!product) throw new DomainError("El producto no existe.");
  if (product.priceMode === "OPEN" || product.descriptionMode === "OPEN") throw new DomainError("Ese producto tiene precio o descripción abiertos: cargalo desde “Productos y servicios”.");
  const at = lines.findIndex((l) => l.productId === input.productId && !l.discountPct);
  if (at >= 0) lines[at] = { ...lines[at], qtyMilli: lines[at].qtyMilli + input.qtyMilli };
  else lines.push({ productId: input.productId, qtyMilli: input.qtyMilli });
  return saveStayCharges(db, { clinicId: input.clinicId, stayId: input.stayId, lines, actorId: input.actorId, maxDiscountPct: input.maxDiscountPct });
}

export interface DischargePreview {
  nights: number;
  rate: { productId: string; name: string; unitPriceCents: number; totalCents: number } | null;
  items: { description: string; qtyMilli: number; unitLabel: string; lineTotalCents: number }[];
  chargesCents: number;
  totalCents: number;
}

/**
 * Lo que se va a cobrar al dar el alta: los cargos acumulados + la tarifa diaria × noches.
 * REGLA DE LA TARIFA: noches calendario entre el día de ingreso y el del alta, mínimo 1 (ver `chargeableNights`).
 */
export async function dischargePreview(db: PrismaClient | Tx, clinicId: string, stayId: string, at: Date): Promise<DischargePreview> {
  const stay = await db.stay.findFirst({ where: { id: stayId, clinicId }, include: { clinic: { select: { timezone: true } }, sale: { include: { items: { orderBy: { createdAt: "asc" } } } } } });
  if (!stay) throw new DomainError("La estadía no existe.");
  const nights = chargeableNights(stay.admittedAt, at, stay.clinic.timezone);
  const items = stay.sale && stay.sale.status === "OPEN" ? stay.sale.items.map((i) => ({ description: i.description, qtyMilli: i.qtyMilli, unitLabel: i.unitLabel, lineTotalCents: i.lineTotalCents })) : [];
  const chargesCents = items.reduce((n, i) => n + i.lineTotalCents, 0);
  let rate: DischargePreview["rate"] = null;
  if (stay.dailyRateProductId) {
    const p = await db.product.findFirst({ where: { id: stay.dailyRateProductId, clinicId } });
    if (p) {
      const unit = promoPrice(p.priceCents, p.promoDiscountPct);
      rate = { productId: p.id, name: p.name, unitPriceCents: unit, totalCents: lineTotal(unit, nights * 1000, 0) };
    }
  }
  return { nights, rate, items, chargesCents, totalCents: chargesCents + (rate?.totalCents ?? 0) };
}

// ───────────────────────── Alta y cancelación ─────────────────────────

export interface DischargeInput {
  clinicId: string;
  stayId: string;
  actorId: string;
  maxDiscountPct: number;
  dischargedAt?: Date;
  diagnosis?: string | null;
  treatment?: string | null;
  evolution?: string | null;
  homeInstructions?: string | null;
  followUpDate?: Date | null;
  /** Cobros del momento del alta. Lo que no se cobra queda a cuenta del cliente. */
  payments?: PaymentLineInput[];
  now?: Date;
}

async function ensureStayEventType(tx: Tx, clinicId: string, kind: StayKind) {
  const name = STAY_EVENT_TYPE_NAME[kind];
  const found = await tx.eventType.findFirst({ where: { clinicId, name } });
  if (found) return found;
  return tx.eventType.create({ data: { clinicId, name, category: "HOSPITALIZATION", repeatEveryDays: null } });
}

/**
 * Da el alta, todo en UNA transacción:
 *  1. cierra la estadía (y suspende sus indicaciones);
 *  2. completa la venta con los cargos + la tarifa diaria: descuenta stock, registra los cobros y deja el resto a cuenta del cliente;
 *  3. crea el evento de la historia clínica ("Internación"/"Guardería") con el resumen;
 *  4. si hay fecha de control, crea el recordatorio.
 */
export async function dischargeStay(db: PrismaClient, input: DischargeInput) {
  const now = input.now ?? new Date();
  // La hora del formulario llega al minuto: un alta a los pocos segundos del ingreso no puede quedar antes.
  let at = input.dischargedAt ?? now;
  const payments = input.payments ?? [];
  return withNumberRetry(() =>
    db.$transaction(async (tx) => {
      const stay = await tx.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId }, include: { pet: { select: { name: true } }, clinic: { select: { timezone: true } } } });
      if (!stay) throw new DomainError("La estadía no existe.");
      if (stay.status !== "ACTIVE") throw new DomainError("Solo se puede dar el alta a una estadía en curso.");
      const tz = stay.clinic.timezone;
      if (at.getTime() < stay.admittedAt.getTime() && stay.admittedAt.getTime() - at.getTime() < 2 * 60_000) at = stay.admittedAt;
      if (at.getTime() < stay.admittedAt.getTime()) throw new DomainError("El alta no puede ser anterior al ingreso.");
      if (at.getTime() > now.getTime() + 5 * 60_000) throw new DomainError("La fecha del alta no puede ser futura.");
      const diagnosis = text(input.diagnosis, 600, "El diagnóstico");
      const treatment = text(input.treatment, 2000, "El tratamiento");
      const evolution = text(input.evolution, 3000, "La evolución");
      const home = text(input.homeInstructions, 2000, "Las indicaciones en casa");
      if (stay.kind === "HOSPITALIZATION" && !diagnosis && !treatment && !evolution) throw new DomainError("Completá al menos el diagnóstico, el tratamiento o la evolución para el informe de alta.");
      if (input.followUpDate && input.followUpDate.getTime() < toDateOnly(at, tz).getTime()) throw new DomainError("La fecha de control no puede ser anterior al alta.");

      // 1) Cerrar la estadía (reclamo atómico: si otro la cerró primero, falla)
      const claim = await tx.stay.updateMany({ where: { id: stay.id, status: "ACTIVE" }, data: { status: "DISCHARGED", dischargedAt: at } });
      if (claim.count !== 1) throw new DomainError("Alguien más ya dio el alta. Actualizá la pantalla.");
      await tx.stayOrder.updateMany({ where: { stayId: stay.id, active: true }, data: { active: false } });

      // 2) Venta: cargos acumulados + tarifa diaria
      const preview = await dischargePreview(tx, input.clinicId, stay.id, at);
      const open = stay.saleId ? await tx.sale.findFirst({ where: { id: stay.saleId, clinicId: input.clinicId, status: "OPEN" }, include: { items: { orderBy: { createdAt: "asc" } } } }) : null;
      const lines: SaleLineInput[] = (open?.items ?? []).filter((i) => i.productId).map((i) => ({ productId: i.productId as string, qtyMilli: i.qtyMilli, unitPriceCents: i.unitPriceCents, discountPct: i.discountPct, description: i.description }));
      if (preview.rate) lines.push({ productId: preview.rate.productId, qtyMilli: preview.nights * 1000 });
      let saleId: string | null = null;
      if (lines.length > 0 && preview.totalCents > 0) {
        const sale = await completeSaleTx(tx, {
          clinicId: input.clinicId,
          saleId: open?.id ?? null,
          source: "STAY",
          ownerId: stay.ownerId,
          petId: stay.petId,
          sellerId: input.actorId,
          createdById: input.actorId,
          lines,
          payments,
          maxDiscountPct: input.maxDiscountPct,
          note: `${stay.kind === "HOSPITALIZATION" ? "Internación" : "Guardería"} de ${stay.pet.name}: ${preview.nights} ${preview.nights === 1 ? "noche" : "noches"}`,
          at,
        });
        saleId = sale.id;
      } else {
        if (payments.length > 0) throw new DomainError("No hay nada para cobrar: la estadía no tiene cargos.");
        if (open) await tx.sale.update({ where: { id: open.id }, data: { status: "CANCELLED" } });
      }

      // 3) Historia clínica
      const eventType = await ensureStayEventType(tx, input.clinicId, stay.kind as StayKind);
      const days = `${preview.nights} ${preview.nights === 1 ? "noche" : "noches"} (del ${formatDate(toDateOnly(stay.admittedAt, tz))} al ${formatDate(toDateOnly(at, tz))})`;
      const { event } = await applyEvent(tx, {
        clinicId: input.clinicId,
        petId: stay.petId,
        eventTypeId: eventType.id,
        date: toDateOnly(at, tz),
        staffUserId: stay.responsibleId ?? input.actorId,
        notes: dischargeEventNotes({ kind: stay.kind as StayKind, reason: stay.reason, diagnosis, treatment, evolution, homeInstructions: home, followUp: input.followUpDate ? formatDate(input.followUpDate) : null, days }),
      });
      if (saleId) await tx.sale.update({ where: { id: saleId }, data: { eventId: event.id } });

      // 4) Control posterior
      if (input.followUpDate) {
        await tx.reminder.create({
          data: { clinicId: input.clinicId, petId: stay.petId, title: `Control luego de ${stay.kind === "HOSPITALIZATION" ? "la internación" : "la guardería"}`, dueDate: input.followUpDate, status: "PENDING", sourceEventId: event.id },
        });
      }

      const updated = await tx.stay.update({
        where: { id: stay.id },
        data: { dischargeDiagnosis: diagnosis, dischargeTreatment: treatment, dischargeEvolution: evolution, homeInstructions: home, followUpDate: input.followUpDate ?? null, dischargedById: input.actorId, dischargeEventId: event.id, chargedNights: preview.nights, saleId },
      });
      return { stay: updated, saleId, preview };
    }),
  );
}

/** Cancela una estadía (o reserva): descarta la venta abierta (no mueve stock) y suspende las indicaciones. */
export async function cancelStay(db: PrismaClient, input: { clinicId: string; stayId: string; reason?: string | null }) {
  const stay = await db.stay.findFirst({ where: { id: input.stayId, clinicId: input.clinicId } });
  if (!stay) throw new DomainError("La estadía no existe.");
  if (stay.status !== "ACTIVE" && stay.status !== "RESERVED") throw new DomainError("Solo se cancela una estadía en curso o reservada.");
  const reason = text(input.reason, 300, "El motivo");
  return db.$transaction(async (tx) => {
    const claim = await tx.stay.updateMany({ where: { id: stay.id, status: stay.status }, data: { status: "CANCELLED", cancelReason: reason } });
    if (claim.count !== 1) throw new DomainError("Alguien más ya cambió esta estadía. Actualizá la pantalla.");
    await tx.stayOrder.updateMany({ where: { stayId: stay.id, active: true }, data: { active: false } });
    if (stay.saleId) await tx.sale.updateMany({ where: { id: stay.saleId, clinicId: input.clinicId, status: "OPEN" }, data: { status: "CANCELLED" } });
    return tx.stay.findUniqueOrThrow({ where: { id: stay.id } });
  });
}

/** Texto sugerido para el informe de alta, armado con el diagnóstico y las indicaciones de la estadía. */
export async function suggestDischargeSummary(db: PrismaClient, clinicId: string, stayId: string) {
  const stay = await db.stay.findFirst({ where: { id: stayId, clinicId }, include: { orders: { orderBy: { createdAt: "asc" } } } });
  if (!stay) throw new DomainError("La estadía no existe.");
  const treatment = stay.orders.map((o) => `${o.drug} ${o.dose}, vía ${(ORDER_ROUTE_LABEL[o.route as OrderRoute] ?? o.route).toLowerCase()}, cada ${o.everyHours} h`).join("\n");
  return { diagnosis: stay.diagnosis ?? "", treatment };
}
