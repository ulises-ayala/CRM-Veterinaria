import type { Species } from "@/lib/constants";

/** Razas comunes en Argentina por especie, de más a menos frecuente. Siempre se puede escribir otra. */
export const BREEDS: Record<Species, string[]> = {
  DOG: [
    "Mestizo", "Labrador", "Caniche", "Golden Retriever", "Ovejero Alemán", "Pitbull", "Bulldog francés", "Beagle",
    "Cocker Spaniel", "Border Collie", "Yorkshire Terrier", "Chihuahua", "Dachshund", "Rottweiler", "Shih Tzu",
    "Boxer", "Dogo Argentino", "Cimarrón Uruguayo", "Pastor Belga", "Husky Siberiano", "Schnauzer", "Maltés",
    "Bulldog inglés", "Doberman", "Galgo", "Pug", "Fox Terrier", "Salchicha",
  ],
  CAT: [
    "Mestizo", "Europeo común", "Siamés", "Persa", "Angora", "Maine Coon", "Bengalí", "Ragdoll", "British Shorthair",
    "Sphynx", "Azul ruso", "Birmano", "Scottish Fold", "Himalayo",
  ],
  BIRD: ["Canario", "Cotorra", "Loro barranquero", "Agapornis", "Ninfa", "Periquito", "Cardenal", "Diamante mandarín", "Loro hablador", "Cacatúa", "Jilguero"],
  RABBIT: ["Mestizo", "Cabeza de león", "Mini lop", "Enano holandés", "Belier", "Rex", "Angora", "Gigante de Flandes"],
  RODENT: ["Hámster sirio", "Hámster ruso", "Cobayo", "Chinchilla", "Rata doméstica", "Ratón", "Jerbo", "Cuis"],
  REPTILE: ["Tortuga de agua", "Tortuga terrestre", "Iguana", "Gecko leopardo", "Dragón barbudo", "Serpiente del maíz", "Camaleón"],
  OTHER: [],
};

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Sugerencias para lo que se va escribiendo (sin acentos, por coincidencia en cualquier palabra). */
export function suggestBreeds(species: Species, text: string, limit = 8): string[] {
  const list = BREEDS[species] ?? [];
  const t = norm(text.trim());
  if (!t) return list.slice(0, limit);
  const starts = list.filter((b) => norm(b).startsWith(t));
  const contains = list.filter((b) => !starts.includes(b) && norm(b).includes(t));
  return [...starts, ...contains].slice(0, limit);
}
