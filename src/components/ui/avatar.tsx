import * as React from "react";
import { Bird, Cat, Dog, PawPrint, Rabbit, Rat, Turtle } from "lucide-react";
import { cn, initials } from "@/lib/format";

const SPECIES_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  DOG: Dog,
  CAT: Cat,
  BIRD: Bird,
  RABBIT: Rabbit,
  RODENT: Rat,
  REPTILE: Turtle,
  OTHER: PawPrint,
};

// Cada especie tiene su tono propio (cálido, bajo en saturación) para reconocer de un vistazo.
const SPECIES_TONE: Record<string, string> = {
  DOG: "bg-[oklch(0.93_0.05_65)] text-[oklch(0.42_0.09_55)]",
  CAT: "bg-[oklch(0.93_0.04_20)] text-[oklch(0.45_0.11_25)]",
  BIRD: "bg-[oklch(0.93_0.045_195)] text-[oklch(0.4_0.08_200)]",
  RABBIT: "bg-[oklch(0.93_0.04_330)] text-[oklch(0.44_0.1_335)]",
  RODENT: "bg-[oklch(0.93_0.045_95)] text-[oklch(0.43_0.08_85)]",
  REPTILE: "bg-[oklch(0.93_0.05_150)] text-[oklch(0.4_0.09_150)]",
  OTHER: "bg-sunken text-ink-2",
};

const SIZE = {
  sm: "size-9 rounded-[0.7rem] [&>svg]:size-[18px]",
  md: "size-11 rounded-[0.85rem] [&>svg]:size-[22px]",
  lg: "size-14 rounded-[1.1rem] [&>svg]:size-7",
  xl: "size-24 rounded-[1.75rem] [&>svg]:size-12 sm:size-28",
} as const;

export function SpeciesAvatar({
  species,
  photoUrl,
  size = "md",
  className,
  label,
}: {
  species: string;
  photoUrl?: string | null;
  size?: keyof typeof SIZE;
  className?: string;
  label?: string;
}) {
  const Icon = SPECIES_ICON[species] ?? PawPrint;
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photoUrl} alt={label ?? ""} className={cn("shrink-0 object-cover", SIZE[size], className)} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center", SPECIES_TONE[species] ?? SPECIES_TONE.OTHER, SIZE[size], className)}
    >
      <Icon />
    </span>
  );
}

export function PersonAvatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sz = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[size];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold tracking-tight text-brand-800",
        sz,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
