import type { Species } from "@/lib/constants";
import { petPhotoPath } from "@/lib/assets";

/** Foto representante de cada especie para el selector del alta (mascotas de la demo). Reptil/otro: ícono. */
const REPRESENTATIVE: Partial<Record<Species, string>> = {
  DOG: petPhotoPath("Max"),
  CAT: petPhotoPath("Olivia"),
  BIRD: petPhotoPath("Kiwi"),
  RABBIT: petPhotoPath("Pipo"),
  RODENT: petPhotoPath("Tita"),
};

export function speciesImage(species: Species): string | undefined {
  return REPRESENTATIVE[species];
}
