import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { hashToken } from "./portal-tokens";

export const APPOINTMENT_TOKEN_PURPOSES = ["CONFIRM", "CANCEL"] as const;
export type AppointmentTokenPurpose = (typeof APPOINTMENT_TOKEN_PURPOSES)[number];

/**
 * Emite los dos links del aviso de un turno: uno para confirmar y otro para cancelar.
 * Cada token sirve para UN solo propósito, se usa una vez y vence cuando empieza el turno.
 * En la base queda solo el hash; el token en claro se devuelve acá y va en el email.
 */
export async function issueAppointmentTokens(
  db: PrismaClient,
  appointmentId: string,
  expiresAt: Date,
): Promise<Record<AppointmentTokenPurpose, string>> {
  const out = {} as Record<AppointmentTokenPurpose, string>;
  for (const purpose of APPOINTMENT_TOKEN_PURPOSES) {
    const token = randomBytes(32).toString("base64url");
    await db.appointmentToken.create({ data: { appointmentId, purpose, tokenHash: hashToken(token), expiresAt } });
    out[purpose] = token;
  }
  return out;
}

export type TokenState = "ok" | "used" | "expired" | "invalid";

export interface TokenPreview {
  state: TokenState;
  purpose?: AppointmentTokenPurpose;
  /** Solo lo mínimo para mostrar la página pública: mascota, clínica y horario. */
  petName?: string;
  clinicName?: string;
  startsAt?: Date;
  /** Estado actual del turno (si ya está cerrado, la página lo dice sin ofrecer la acción). */
  appointmentStatus?: string;
}

function validToken(raw: string) {
  return !!raw && raw.length >= 20 && raw.length <= 200;
}

/** Mira un token sin gastarlo (para mostrar la página de confirmación: un prefetch del correo no lo consume). */
export async function peekAppointmentToken(db: PrismaClient, clinicId: string, raw: string, now: Date = new Date()): Promise<TokenPreview> {
  if (!validToken(raw)) return { state: "invalid" };
  const row = await db.appointmentToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { appointment: { include: { pet: { select: { name: true } }, clinic: { select: { name: true } } } } },
  });
  // Un token de otra clínica se trata igual que uno inexistente.
  if (!row || row.appointment.clinicId !== clinicId) return { state: "invalid" };
  const base = {
    purpose: row.purpose as AppointmentTokenPurpose,
    petName: row.appointment.pet.name,
    clinicName: row.appointment.clinic.name,
    startsAt: row.appointment.startsAt,
    appointmentStatus: row.appointment.status,
  };
  if (row.usedAt) return { state: "used", ...base };
  if (row.expiresAt <= now) return { state: "expired", ...base };
  return { state: "ok", ...base };
}

export type RespondResult =
  | { ok: true; outcome: "CONFIRMED" | "CANCELLED"; petName: string; clinicName: string; startsAt: Date }
  | { ok: false; reason: "invalid" | "used" | "expired" | "closed"; petName?: string; clinicName?: string; startsAt?: Date };

/**
 * Canjea el token: confirma o cancela el turno según su propósito.
 * El "marcar usado" es atómico (updateMany con condición), así dos clics simultáneos no pasan los dos,
 * y al usarse uno se invalida el otro link del mismo turno.
 */
export async function respondWithToken(db: PrismaClient, clinicId: string, raw: string, now: Date = new Date()): Promise<RespondResult> {
  if (!validToken(raw)) return { ok: false, reason: "invalid" };
  const row = await db.appointmentToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { appointment: { include: { pet: { select: { name: true } }, clinic: { select: { name: true } } } } },
  });
  if (!row || row.appointment.clinicId !== clinicId) return { ok: false, reason: "invalid" };
  const a = row.appointment;
  const info = { petName: a.pet.name, clinicName: a.clinic.name, startsAt: a.startsAt };
  if (row.usedAt) return { ok: false, reason: "used", ...info };
  if (row.expiresAt <= now) return { ok: false, reason: "expired", ...info };

  const claim = await db.appointmentToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
  if (claim.count !== 1) return { ok: false, reason: "used", ...info };
  await db.appointmentToken.updateMany({ where: { appointmentId: a.id, usedAt: null }, data: { usedAt: now } });

  const open = a.status === "SCHEDULED" || a.status === "CONFIRMED";
  if (!open) return { ok: false, reason: "closed", ...info };

  if (row.purpose === "CONFIRM") {
    await db.appointment.update({ where: { id: a.id }, data: { status: "CONFIRMED", ownerResponse: "CONFIRMED", ownerRespondedAt: now } });
    return { ok: true, outcome: "CONFIRMED", ...info };
  }
  await db.appointment.update({ where: { id: a.id }, data: { status: "CANCELLED", ownerResponse: "CANCELLED", ownerRespondedAt: now } });
  return { ok: true, outcome: "CANCELLED", ...info };
}
