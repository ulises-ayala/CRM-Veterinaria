import type { Prisma, PrismaClient } from "@prisma/client";

export interface SearchHit {
  type: "pet" | "owner";
  id: string;
  title: string;
  subtitle: string;
  href: string;
  species?: string;
}

/** Buscador global (⌘K): mascotas y dueños. Cada palabra tiene que coincidir en algún campo. */
export async function searchGlobal(db: PrismaClient, clinicId: string, q: string, limit = 6): Promise<SearchHit[]> {
  const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  if (terms.length === 0) return [];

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
    db_pets(db, petWhere, limit),
    db.owner.findMany({
      where: ownerWhere,
      take: limit,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: { pets: { include: { pet: { select: { name: true } } }, take: 3 } },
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
      };
    }),
    ...owners.map<SearchHit>((o) => ({
      type: "owner",
      id: o.id,
      title: `${o.firstName} ${o.lastName}`,
      subtitle: [o.pets.map((x) => x.pet.name).join(", "), o.phone].filter(Boolean).join(" · "),
      href: `/panel/duenos/${o.id}`,
    })),
  ];
}

function db_pets(db: PrismaClient, where: Prisma.PetWhereInput, take: number) {
  return db.pet.findMany({
    where,
    take,
    orderBy: [{ deceased: "asc" }, { name: "asc" }],
    include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
  });
}
