import type { Prisma, PrismaClient } from "@prisma/client";

export interface SearchHit {
  type: "pet" | "owner";
  id: string;
  title: string;
  subtitle: string;
  href: string;
  species?: string;
  photoUrl?: string | null;
  /** Solo mascotas: raza y nombre del dueño principal. */
  breed?: string | null;
  ownerName?: string | null;
  /** Solo dueños: sus mascotas (para mostrar las fotos apiladas). */
  pets?: { name: string; species: string; photoUrl: string | null }[];
}

/** Buscador global (⌘K): mascotas y dueños. Cada palabra tiene que coincidir en algún campo. */
export async function searchGlobal(
  db: PrismaClient,
  clinicId: string,
  q: string,
  limit = 6,
  opts: { petsOnly?: boolean } = {},
): Promise<SearchHit[]> {
  const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  // Sin texto: solo en modo "elegí la mascota" se devuelven las más recientes.
  if (terms.length === 0 && !opts.petsOnly) return [];

  const petWhere: Prisma.PetWhereInput = {
    clinicId,
    AND: terms.map((t) => ({
      OR: [
        { name: { contains: t } },
        { breed: { contains: t } },
        { microchip: { contains: t } },
        { owners: { some: { owner: { OR: [{ firstName: { contains: t } }, { lastName: { contains: t } }] } } } },
      ],
    })),
  };
  const ownerWhere: Prisma.OwnerWhereInput = {
    clinicId,
    AND: terms.map((t) => ({
      OR: [
        { firstName: { contains: t } },
        { lastName: { contains: t } },
        { dni: { contains: t } },
        { phone: { contains: t } },
        { email: { contains: t } },
        { pets: { some: { pet: { name: { contains: t } } } } },
      ],
    })),
  };

  const [pets, owners] = await Promise.all([
    db_pets(db, petWhere, limit, terms.length === 0),
    opts.petsOnly ? Promise.resolve([]) : db.owner.findMany({
      where: ownerWhere,
      take: limit,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: { pets: { include: { pet: { select: { name: true, species: true, photoUrl: true } } }, take: 3 } },
    }),
  ]);

  return [
    ...pets.map<SearchHit>((p) => {
      const o = p.owners[0]?.owner;
      return {
        type: "pet",
        id: p.id,
        title: p.name,
        subtitle: [p.breed, o ? `${o.firstName} ${o.lastName}` : null].filter(Boolean).join(" · "),
        href: `/panel/mascotas/${p.id}`,
        species: p.species,
        photoUrl: p.photoUrl,
        breed: p.breed,
        ownerName: o ? `${o.firstName} ${o.lastName}` : null,
      };
    }),
    ...owners.map<SearchHit>((o) => ({
      type: "owner",
      id: o.id,
      title: `${o.firstName} ${o.lastName}`,
      subtitle: [o.pets.map((x) => x.pet.name).join(", "), o.phone].filter(Boolean).join(" · "),
      href: `/panel/duenos/${o.id}`,
      pets: o.pets.map((x) => ({ name: x.pet.name, species: x.pet.species, photoUrl: x.pet.photoUrl })),
    })),
  ];
}

function db_pets(db: PrismaClient, where: Prisma.PetWhereInput, take: number, recent = false) {
  return db.pet.findMany({
    where: recent ? { clinicId: where.clinicId, deceased: false } : where,
    take,
    orderBy: recent ? [{ updatedAt: "desc" }] : [{ deceased: "asc" }, { name: "asc" }],
    include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
  });
}
