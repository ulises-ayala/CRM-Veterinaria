import type { PrismaClient } from "@prisma/client";

export interface RecentPatient {
  petId: string;
  name: string;
  species: string;
  photoUrl: string | null;
  eventName: string;
  date: Date;
}

/** Últimas mascotas distintas con eventos de la clínica (sin fallecidas), más reciente primero. */
export async function recentPatients(db: PrismaClient, clinicId: string, limit = 6): Promise<RecentPatient[]> {
  if (limit <= 0) return [];
  const events = await db.event.findMany({
    where: { clinicId, pet: { deceased: false } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: Math.max(limit * 5, 30),
    select: {
      petId: true,
      date: true,
      pet: { select: { name: true, species: true, photoUrl: true } },
      eventType: { select: { name: true } },
    },
  });
  const seen = new Set<string>();
  const out: RecentPatient[] = [];
  for (const e of events) {
    if (seen.has(e.petId)) continue;
    seen.add(e.petId);
    out.push({ petId: e.petId, name: e.pet.name, species: e.pet.species, photoUrl: e.pet.photoUrl, eventName: e.eventType.name, date: e.date });
    if (out.length >= limit) break;
  }
  return out;
}
