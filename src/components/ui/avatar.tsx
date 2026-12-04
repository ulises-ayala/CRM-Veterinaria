import * as React from "react";
import { cn, initials } from "@/lib/format";
import { PetPhoto, type PetPhotoSize } from "./pet-photo";

export { SPECIES_ICON, SPECIES_TONE } from "./species";

/** Compatible con v1: ahora delega en `PetPhoto`. */
export function SpeciesAvatar({
  species,
  photoUrl,
  size = "md",
  className,
  label,
}: {
  species: string;
  photoUrl?: string | null;
  size?: Exclude<PetPhotoSize, "hero">;
  className?: string;
  label?: string;
}) {
  return <PetPhoto species={species} photoUrl={photoUrl} name={label} size={size} className={className} />;
}

export function PersonAvatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sz = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[size];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-apricot-soft font-semibold tracking-tight text-apricot-ink",
        sz,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
