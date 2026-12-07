import type { Prisma } from "@prisma/client";
import { SEXES, SPECIES } from "./constants";
import { addDays } from "./dates";

/** Filtros de la búsqueda avanzada de pacientes. Todo viaja en la URL (server-rendered, sin JS). */
export interface PetFilters {
  species?: string;
  breed?: string;
  sex?: string;
  /** Edad aproximada en años cumplidos. */
  ageMin?: number;
  ageMax?: number;
  color?: string;
  microchip?: string;
  neutered?: boolean;
  adopted?: boolean;
  ownerName?: string;
  ownerAddress?: string;
  ownerPhone?: string;
}

export type SearchParamBag = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const bool = (v: string | undefined) => (v === "1" ? true : v === "0" ? false : undefined);
const years = (v: string | undefined) => {
  if (v == null || v === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 40 ? Math.floor(n) : undefined;
};
const text = (v: string | undefined, max = 60) => (v ? v.slice(0, max) : undefined);

export function parsePetFilters(sp: SearchParamBag): PetFilters {
  const species = one(sp.species);
  const sex = one(sp.sex);
  const f: PetFilters = {
    species: (SPECIES as readonly string[]).includes(species ?? "") ? species : undefined,
    sex: (SEXES as readonly string[]).includes(sex ?? "") ? sex : undefined,
    breed: text(one(sp.breed)),
    ageMin: years(one(sp.edadMin)),
    ageMax: years(one(sp.edadMax)),
    color: text(one(sp.color), 40),
    microchip: text(one(sp.chip), 30),
    neutered: bool(one(sp.castrado)),
    adopted: bool(one(sp.adoptado)),
    ownerName: text(one(sp.dueno)),
    ownerAddress: text(one(sp.direccion), 100),
    ownerPhone: text(one(sp.telefono), 30),
  };
  if (f.ageMin != null && f.ageMax != null && f.ageMin > f.ageMax) [f.ageMin, f.ageMax] = [f.ageMax, f.ageMin];
  return f;
}

/** Cantidad de filtros avanzados activos (la especie suelta no cuenta: tiene sus chips propios). */
export function advancedCount(f: PetFilters): number {
  return [f.breed, f.sex, f.ageMin, f.ageMax, f.color, f.microchip, f.neutered, f.adopted, f.ownerName, f.ownerAddress, f.ownerPhone].filter((v) => v !== undefined).length;
}

function subtractYears(d: Date, n: number): Date {
  const out = new Date(d);
  out.setUTCFullYear(out.getUTCFullYear() - n);
  return out;
}

/** Rango de nacimiento equivalente a "entre ageMin y ageMax años cumplidos" a la fecha `today`. */
export function birthRangeForAge(ageMin: number | undefined, ageMax: number | undefined, today: Date): Prisma.DateTimeFilter | undefined {
  if (ageMin == null && ageMax == null) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (ageMin != null) range.lte = subtractYears(today, ageMin); // al menos ageMin años
  if (ageMax != null) range.gt = addDays(subtractYears(today, ageMax + 1), 0); // todavía no cumplió ageMax+1
  return range;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 4);

export function buildPetWhere(clinicId: string, f: PetFilters, today: Date, q?: string): Prisma.PetWhereInput {
  const and: Prisma.PetWhereInput[] = [];
  if (f.species) and.push({ species: f.species });
  if (f.sex) and.push({ sex: f.sex });
  if (f.breed) and.push({ breed: { contains: f.breed, mode: "insensitive" as const } });
  if (f.color) and.push({ color: { contains: f.color, mode: "insensitive" as const } });
  if (f.microchip) and.push({ microchip: { contains: f.microchip, mode: "insensitive" as const } });
  if (f.neutered !== undefined) and.push({ neutered: f.neutered });
  if (f.adopted !== undefined) and.push({ adopted: f.adopted });
  const birth = birthRangeForAge(f.ageMin, f.ageMax, today);
  if (birth) and.push({ birthDate: birth });

  const ownerAnd: Prisma.OwnerWhereInput[] = [];
  if (f.ownerName) ownerAnd.push(...words(f.ownerName).map((w) => ({ OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }] })));
  if (f.ownerAddress) ownerAnd.push({ address: { contains: f.ownerAddress, mode: "insensitive" as const } });
  if (f.ownerPhone) ownerAnd.push({ phone: { contains: f.ownerPhone, mode: "insensitive" as const } });
  if (ownerAnd.length) and.push({ owners: { some: { owner: { clinicId, AND: ownerAnd } } } });

  const term = q?.trim();
  if (term) {
    and.push({
      OR: [
        { name: { contains: term, mode: "insensitive" as const } },
        { breed: { contains: term, mode: "insensitive" as const } },
        { microchip: { contains: term, mode: "insensitive" as const } },
        { owners: { some: { owner: { OR: [{ firstName: { contains: term, mode: "insensitive" as const } }, { lastName: { contains: term, mode: "insensitive" as const } }, { dni: { contains: term, mode: "insensitive" as const } }] } } } },
      ],
    });
  }
  return { clinicId, ...(and.length ? { AND: and } : {}) };
}
