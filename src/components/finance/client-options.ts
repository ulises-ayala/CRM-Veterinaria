import type { ClientOption } from "./payment-meta";

interface Clients {
  pets: { id: string; name: string; species: string; photoUrl: string | null; ownerId: string | null; ownerName: string | null }[];
  owners: { id: string; name: string; petCount: number }[];
}

/** Mascotas primero (la búsqueda típica es por el nombre del paciente), después dueños. */
export function toClientOptions({ pets, owners }: Clients): ClientOption[] {
  return [
    ...pets.map<ClientOption>((p) => ({
      key: `p:${p.id}`,
      kind: "pet",
      petId: p.id,
      ownerId: p.ownerId,
      label: p.name,
      hint: p.ownerName ?? undefined,
      species: p.species,
      photoUrl: p.photoUrl,
    })),
    ...owners.map<ClientOption>((o) => ({
      key: `o:${o.id}`,
      kind: "owner",
      petId: null,
      ownerId: o.id,
      label: o.name,
      hint: o.petCount === 0 ? "Dueño · sin mascotas" : o.petCount === 1 ? "Dueño · 1 mascota" : `Dueño · ${o.petCount} mascotas`,
    })),
  ];
}
