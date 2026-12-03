import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

/** Vigencia del link mágico. */
export const LOGIN_TOKEN_TTL_MS = 30 * 60 * 1000;
/** Tope de links pedidos por dueño en la última hora (evita spam de correo). */
export const MAX_LINKS_PER_HOUR = 5;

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
