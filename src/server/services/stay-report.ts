import type { Clinic, PrismaClient } from "@prisma/client";
import type { NotificationChannel } from "@/server/notifications/types";
import { stayReportMessage } from "@/lib/messages";
import { DomainError } from "./events";

/**
 * Informe de alta (epicrisis / comprobante de estadía), acceso del dueño al estado de la estadía y envío por email.
 * Staff: por clínica. Dueño: además exige el vínculo PetOwner dentro de la misma consulta (una estadía ajena es "no existe").
 */

export type StayScope = { clinicId: string; ownerId?: string };

function petAccess(scope: StayScope) {
  return scope.ownerId ? { pet: { owners: { some: { ownerId: scope.ownerId, owner: { clinicId: scope.clinicId } } } } } : {};
}

export async function getStayReport(db: PrismaClient, scope: StayScope, id: string) {
  const stay = await db.stay.findFirst({
    where: { id, clinicId: scope.clinicId, status: "DISCHARGED", ...petAccess(scope) },
    include: {
      clinic: true,
      pet: { include: { owners: { include: { owner: true }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] } } },
      responsible: { select: { name: true } },
      dischargedBy: { select: { name: true } },
      kennel: { select: { name: true } },
      entries: { orderBy: { at: "asc" }, include: { author: { select: { name: true } } } },
      orders: { orderBy: { createdAt: "asc" }, include: { _count: { select: { administrations: true } } } },
      sale: { include: { items: { orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!stay) throw new DomainError("El informe no existe.");
  return stay;
}
export type StayReport = Awaited<ReturnType<typeof getStayReport>>;

/** Estadías de las mascotas del dueño que importan en el portal: en curso, reservadas y las últimas con alta. */
export async function listOwnerStays(db: PrismaClient, clinicId: string, ownerId: string) {
  return db.stay.findMany({
    where: { clinicId, status: { in: ["ACTIVE", "RESERVED", "DISCHARGED"] }, pet: { owners: { some: { ownerId, owner: { clinicId } } } } },
    orderBy: [{ admittedAt: "desc" }],
    take: 12,
    select: { id: true, kind: true, status: true, admittedAt: true, expectedDischargeAt: true, dischargedAt: true, pet: { select: { id: true, name: true, species: true, photoUrl: true } } },
  });
}

/** Una estadía vista por su dueño: sin jaula, sin notas internas y solo las anotaciones marcadas como visibles. */
export async function getOwnerStay(db: PrismaClient, clinicId: string, ownerId: string, id: string) {
  return db.stay.findFirst({
    where: { id, clinicId, status: { in: ["ACTIVE", "RESERVED", "DISCHARGED"] }, pet: { owners: { some: { ownerId, owner: { clinicId } } } } },
    select: {
      id: true,
      kind: true,
      status: true,
      admittedAt: true,
      expectedDischargeAt: true,
      dischargedAt: true,
      reason: true,
      pet: { select: { id: true, name: true, species: true, breed: true, photoUrl: true } },
      entries: { where: { visibleToOwner: true }, orderBy: { at: "desc" }, take: 10, select: { id: true, at: true, text: true, kind: true } },
    },
  });
}

/**
 * Manda por email el aviso de que el informe está listo, con el link al portal, y deja constancia (Notification).
 * Va al dueño de la estadía si tiene email; si no, al primer dueño de la mascota que tenga.
 */
export async function sendStayReport(db: PrismaClient, channelFor: NotificationChannel | ((clinic: Clinic) => NotificationChannel), input: { clinicId: string; stayId: string; baseUrl?: string }) {
  const baseUrl = (input.baseUrl ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const stay = await db.stay.findFirst({
    where: { id: input.stayId, clinicId: input.clinicId },
    include: { clinic: true, pet: { include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" } } } } },
  });
  if (!stay) throw new DomainError("La estadía no existe.");
  if (stay.status !== "DISCHARGED") throw new DomainError("El informe se manda cuando la estadía tiene el alta.");
  const owners = stay.pet.owners.map((o) => o.owner);
  const owner = owners.find((o) => o.id === stay.ownerId && o.email) ?? owners.find((o) => o.email);
  if (!owner?.email) throw new DomainError("Ningún dueño de esta mascota tiene email cargado.");
  const portalUrl = `${baseUrl}/c/${stay.clinic.slug}/portal/estadias/${stay.id}`;
  const body = stayReportMessage({ ownerFirstName: owner.firstName, clinicName: stay.clinic.name, petName: stay.pet.name, kind: stay.kind as "HOSPITALIZATION" | "BOARDING", portalUrl });
  const subject = stay.kind === "HOSPITALIZATION" ? `Informe de alta de ${stay.pet.name}` : `Estadía de ${stay.pet.name} en la guardería`;
  const channel = typeof channelFor === "function" ? channelFor(stay.clinic) : channelFor;
  if (channel.disabled) throw new DomainError("El envío de emails todavía no está activado. Mientras tanto, podés imprimirlo.");
  let ok = false;
  try {
    ok = (await channel.send(owner.email, { subject, body, buttons: [{ url: portalUrl, label: "Ver el informe" }] })).ok;
  } catch {
    ok = false;
  }
  await db.notification.create({ data: { clinicId: input.clinicId, ownerId: owner.id, stayId: stay.id, channel: channel.name, status: ok ? "SENT" : "FAILED", body } });
  if (!ok) throw new DomainError("No pudimos enviar el email. Probá de nuevo en un momento.");
  return { to: owner.email, ownerName: `${owner.firstName} ${owner.lastName}`.trim() };
}
