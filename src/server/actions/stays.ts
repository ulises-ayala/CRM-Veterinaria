"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { ForbiddenError, requireStaff } from "@/server/auth/staff";
import { maxDiscountPct } from "@/server/auth/permissions";
import { getEmailChannel } from "@/server/notifications";
import { localToInstant } from "@/lib/dates";
import { canStay, type StayAction } from "@/lib/stays";
import type { StayEntryKind, StayKind } from "@/lib/constants";
import { admitSchema, dischargeSchema, doseSchema, entrySchema, orderSchema, stayChargesSchema, updateStaySchema } from "@/lib/stay-schemas";
import {
  addStayEntry,
  addStayOrder,
  admitStay,
  cancelStay,
  checkInReservation,
  deleteStayEntry,
  dischargePreview,
  dischargeStay,
  resolveDose,
  saveStayCharges,
  stopStayOrder,
  suggestDischargeSummary,
  updateStay,
} from "@/server/services/stays";
import { sendStayReport } from "@/server/services/stay-report";
import { DomainError } from "@/server/services/events";
import { changeTicketStatus } from "@/server/services/waiting";
import { run } from "./util";

/**
 * Internación y guardería. Todo sale de la sesión (clinicId, usuario, rol) y los permisos se chequean acá con `canStay`:
 * ADMIN/VET todo; RECEPTION solo guardería (ingreso, alta, cargos) y anotaciones de alimentación.
 */

async function stayKind(clinicId: string, stayId: string): Promise<StayKind> {
  z.string().min(1).parse(stayId);
  const s = await db.stay.findFirst({ where: { id: stayId, clinicId }, select: { kind: true } });
  if (!s) throw new DomainError("La estadía no existe.");
  return s.kind as StayKind;
}

function assertCan(role: string, kind: StayKind, action: StayAction, entryKind?: StayEntryKind) {
  if (!canStay(role, kind, action, entryKind)) throw new ForbiddenError();
}

const instant = (date: string | null, time: string | null, tz: string): Date | null => {
  if (!date) return null;
  const d = localToInstant(date, time || "12:00", tz);
  if (!d) throw new DomainError("La fecha u hora no es válida.");
  return d;
};

export async function admitStayAction(raw: unknown) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const v = admitSchema.parse(raw);
    assertCan(user.role, v.kind, "admit");
    const tz = clinic.timezone;
    const stay = await admitStay(db, {
      clinicId,
      petId: v.petId,
      kind: v.kind,
      reserve: v.reserve,
      kennelId: v.kennelId,
      admittedAt: v.admittedDate ? instant(v.admittedDate, v.admittedTime, tz) : null,
      expectedDischargeAt: v.expectedDate ? instant(v.expectedDate, v.expectedTime ?? "12:00", tz) : null,
      reason: v.reason,
      diagnosis: v.diagnosis,
      responsibleId: v.responsibleId,
      dailyRateProductId: v.dailyRateProductId,
      foodPlan: v.foodPlan,
      belongings: v.belongings,
      emergencyContact: v.emergencyContact,
      notes: v.notes,
      createdById: user.id,
    });
    // Si venía de la sala de espera, el turno de la sala se da por terminado (si su estado lo permite).
    if (v.ticketId) {
      const t = await db.waitingTicket.findFirst({ where: { id: v.ticketId, clinicId }, select: { status: true } });
      if (t?.status === "IN_PROGRESS") await changeTicketStatus(db, { clinicId, id: v.ticketId, to: "DONE", actorId: user.id, actorRole: user.role }).catch(() => undefined);
    }
    const pet = await db.pet.findUniqueOrThrow({ where: { id: stay.petId }, select: { name: true } });
    return { id: stay.id, petName: pet.name, reserved: stay.status === "RESERVED" };
  });
}

export async function checkInReservationAction(stayId: string, kennelId?: string | null) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "admit");
    const s = await checkInReservation(db, { clinicId, stayId, kennelId: kennelId === undefined ? undefined : kennelId || null });
    const pet = await db.pet.findUniqueOrThrow({ where: { id: s.petId }, select: { name: true } });
    return { id: s.id, petName: pet.name };
  });
}

export async function updateStayAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "charges");
    const v = updateStaySchema.parse(raw);
    await updateStay(db, {
      clinicId,
      stayId,
      kennelId: v.kennelId,
      expectedDischargeAt: v.expectedDate === undefined ? undefined : instant(v.expectedDate, v.expectedTime ?? "12:00", clinic.timezone),
      reason: v.reason,
      diagnosis: v.diagnosis,
      responsibleId: v.responsibleId,
      dailyRateProductId: v.dailyRateProductId,
      foodPlan: v.foodPlan,
      belongings: v.belongings,
      emergencyContact: v.emergencyContact,
      notes: v.notes,
    });
    return {};
  });
}

export async function addEntryAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const v = entrySchema.parse(raw);
    assertCan(user.role, await stayKind(clinicId, stayId), "entry", v.kind);
    // Recepción solo anota texto: los signos vitales son clínicos.
    if (user.role === "RECEPTION" && [v.temperatureC, v.heartRate, v.respRate, v.weightKg, v.painScore, v.mucous, v.hydration, v.appetite].some((x) => x != null)) throw new ForbiddenError();
    let at: Date | undefined;
    if (v.time) {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: clinic.timezone }).format(new Date());
      let d = localToInstant(today, v.time, clinic.timezone);
      if (!d) throw new DomainError("La hora no es válida.");
      // Una hora "de hoy" que quedó en el futuro es de ayer (anotación de la madrugada cargada de noche).
      if (d.getTime() > Date.now() + 5 * 60_000) d = new Date(d.getTime() - 86_400_000);
      at = d;
    }
    await addStayEntry(db, { clinicId, stayId, authorId: user.id, ...v, at });
    return {};
  });
}

export async function deleteEntryAction(entryId: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    if (!canStay(user.role, "HOSPITALIZATION", "orders")) throw new ForbiddenError();
    await deleteStayEntry(db, clinicId, z.string().min(1).parse(entryId));
    return {};
  });
}

export async function addOrderAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "orders");
    const v = orderSchema.parse(raw);
    let startsAt: Date | undefined;
    if (v.firstTime) {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: clinic.timezone }).format(new Date());
      const d = localToInstant(today, v.firstTime, clinic.timezone);
      if (!d) throw new DomainError("La hora de la primera dosis no es válida.");
      startsAt = d;
    }
    await addStayOrder(db, {
      clinicId,
      stayId,
      drug: v.drug,
      dose: v.dose,
      route: v.route,
      everyHours: v.everyHours,
      productId: v.productId,
      notes: v.notes,
      startsAt,
      endsAt: v.endDate ? instant(v.endDate, "23:59", clinic.timezone) : null,
      createdById: user.id,
    });
    return {};
  });
}

export async function stopOrderAction(stayId: string, orderId: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "orders");
    await stopStayOrder(db, clinicId, z.string().min(1).parse(orderId));
    return {};
  });
}

/** Dar u omitir una dosis. La puede marcar quien tenga permiso de indicaciones (ADMIN/VET). */
export async function resolveDoseAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "orders");
    const v = doseSchema.parse(raw);
    const a = await resolveDose(db, {
      clinicId,
      stayId,
      orderId: v.orderId,
      scheduledFor: new Date(v.scheduledFor),
      actorId: user.id,
      skippedReason: v.skippedReason ?? undefined,
      charge: v.charge,
      maxDiscountPct: maxDiscountPct(user.role),
    });
    return { skipped: a.givenAt === null };
  });
}

export async function saveChargesAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "charges");
    const v = stayChargesSchema.parse(raw);
    const sale = await saveStayCharges(db, {
      clinicId,
      stayId,
      actorId: user.id,
      maxDiscountPct: maxDiscountPct(user.role),
      lines: v.lines.map((l) => ({ ...l, unitPriceCents: l.unitPriceCents ?? null, description: l.description ?? null })),
    });
    return { totalCents: sale?.totalCents ?? 0, cleared: sale === null };
  });
}

/** Datos para el diálogo de alta: vista previa de cobro (con la fecha y hora elegidas) y texto sugerido del informe. */
export async function dischargePreviewAction(stayId: string, date?: string | null, time?: string | null) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "discharge");
    const at = date ? (instant(date, time || "12:00", clinic.timezone) ?? new Date()) : new Date();
    const [preview, suggestion] = await Promise.all([dischargePreview(db, clinicId, stayId, at), suggestDischargeSummary(db, clinicId, stayId)]);
    return { preview, suggestion };
  });
}

export async function dischargeAction(stayId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "discharge");
    const v = dischargeSchema.parse(raw);
    const r = await dischargeStay(db, {
      clinicId,
      stayId,
      actorId: user.id,
      maxDiscountPct: maxDiscountPct(user.role),
      dischargedAt: v.dischargedDate ? (instant(v.dischargedDate, v.dischargedTime, clinic.timezone) ?? undefined) : undefined,
      diagnosis: v.diagnosis,
      treatment: v.treatment,
      evolution: v.evolution,
      homeInstructions: v.homeInstructions,
      followUpDate: v.followUpDate,
      payments: v.payments,
    });
    const pet = await db.pet.findUniqueOrThrow({ where: { id: r.stay.petId }, select: { name: true } });
    const sale = r.saleId ? await db.sale.findUnique({ where: { id: r.saleId }, select: { number: true, totalCents: true, balanceCents: true } }) : null;
    return { petName: pet.name, saleId: r.saleId, totalCents: sale?.totalCents ?? 0, balanceCents: sale?.balanceCents ?? 0, reminderCreated: !!v.followUpDate };
  });
}

export async function cancelStayAction(stayId: string, reason?: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "cancel");
    const s = await cancelStay(db, { clinicId, stayId, reason: reason ?? null });
    const pet = await db.pet.findUniqueOrThrow({ where: { id: s.petId }, select: { name: true } });
    return { petName: pet.name };
  });
}

export async function sendStayReportAction(stayId: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    assertCan(user.role, await stayKind(clinicId, stayId), "discharge");
    const r = await sendStayReport(db, getEmailChannel(), { clinicId, stayId });
    return { to: r.to, ownerName: r.ownerName };
  });
}
