import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

/** Vigencia del link mágico. */
export const LOGIN_TOKEN_TTL_MS = 30 * 60 * 1000;
/** Tope de links pedidos por dueño en la última hora (evita spam de correo). */
export const MAX_LINKS_PER_HOUR = 5;
/**
 * Vigencia del enlace que genera la veterinaria desde el panel (WhatsApp o QR en el mostrador):
 * más largo que el del email porque el dueño puede abrirlo horas o días después. Igual se usa una sola vez.
 */
export const STAFF_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Pide un link mágico. Devuelve null (sin revelar nada) si el email no existe en esa clínica
 * o si el dueño ya pidió demasiados links. El token en claro solo se devuelve acá: en la base queda el hash.
 */
export async function requestLoginToken(
  db: PrismaClient,
  clinicId: string,
  email: string,
  now: Date = new Date(),
  opts: { maxPerHour?: number } = {},
): Promise<{ token: string; owner: { id: string; firstName: string; email: string } } | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const owner = await db.owner.findFirst({ where: { clinicId, email: normalized } });
  if (!owner?.email) return null;

  const recent = await db.ownerLoginToken.count({
    where: { ownerId: owner.id, createdAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) } },
  });
  if (recent >= (opts.maxPerHour ?? MAX_LINKS_PER_HOUR)) return null;

  const token = randomBytes(32).toString("base64url");
  await db.ownerLoginToken.create({
    data: { ownerId: owner.id, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS) },
  });
  return { token, owner: { id: owner.id, firstName: owner.firstName, email: owner.email } };
}

/**
 * Enlace de acceso generado por el staff para un dueño de SU clínica. No necesita email: sirve para
 * mandarlo por WhatsApp o mostrarlo como QR. Generar uno nuevo NO anula los anteriores: si recepción ya
 * mandó uno por WhatsApp y después muestra el QR, los dos siguen andando (cada uno, una sola vez).
 * Devuelve null si el dueño no es de la clínica.
 */
export async function issueStaffAccessToken(
  db: PrismaClient,
  clinicId: string,
  ownerId: string,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date; owner: { id: string; firstName: string; phone: string | null } } | null> {
  const owner = await db.owner.findFirst({ where: { id: ownerId, clinicId } });
  if (!owner) return null;
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + STAFF_LINK_TTL_MS);
  await db.ownerLoginToken.create({ data: { ownerId: owner.id, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt, owner: { id: owner.id, firstName: owner.firstName, phone: owner.phone } };
}

/**
 * Canjea un token: de un solo uso, no vencido y de un dueño de ESTA clínica.
 * El "marcar usado" es atómico (updateMany con condición), así dos canjes simultáneos no pasan los dos.
 */
export async function consumeLoginToken(
  db: PrismaClient,
  clinicId: string,
  rawToken: string,
  now: Date = new Date(),
): Promise<{ ownerId: string; clinicId: string } | null> {
  if (!rawToken || rawToken.length < 20 || rawToken.length > 200) return null;
  const row = await db.ownerLoginToken.findUnique({ where: { tokenHash: hashToken(rawToken) }, include: { owner: true } });
  if (!row || row.owner.clinicId !== clinicId) return null;
  if (row.usedAt || row.expiresAt <= now) return null;
  const res = await db.ownerLoginToken.updateMany({
    where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  if (res.count !== 1) return null;
  return { ownerId: row.owner.id, clinicId: row.owner.clinicId };
}
