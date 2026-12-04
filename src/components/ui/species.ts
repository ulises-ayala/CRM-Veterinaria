import * as React from "react";
import { Bird, Cat, Dog, PawPrint, Rabbit, Rat, Turtle } from "lucide-react";

export const SPECIES_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  DOG: Dog,
  CAT: Cat,
  BIRD: Bird,
  RABBIT: Rabbit,
  RODENT: Rat,
  REPTILE: Turtle,
  OTHER: PawPrint,
};

/** Tono de especie v2: fondo detrás de la foto + tinta para ícono/texto encima. */
export const SPECIES_TONE: Record<string, string> = {
  DOG: "bg-sp-dog text-sp-dog-ink",
  CAT: "bg-sp-cat text-sp-cat-ink",
  BIRD: "bg-sp-bird text-sp-bird-ink",
  RABBIT: "bg-sp-rabbit text-sp-rabbit-ink",
  RODENT: "bg-sp-rodent text-sp-rodent-ink",
  REPTILE: "bg-sp-reptile text-sp-reptile-ink",
  OTHER: "bg-sunken text-ink-2",
};

export function speciesTone(species: string) {
  return SPECIES_TONE[species] ?? SPECIES_TONE.OTHER;
}
