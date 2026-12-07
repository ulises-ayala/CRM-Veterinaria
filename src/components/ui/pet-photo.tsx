import * as React from "react";
import Image from "next/image";
import { PawPrint } from "lucide-react";
import { cn } from "@/lib/format";
import { SPECIES_ICON, speciesTone } from "./species";

export const PET_PHOTO_SIZE = {
  // v3: los avatares chicos son círculos (como los pacientes de la referencia); los grandes, rectángulos bien redondeados.
  sm: "size-9 rounded-full [&>svg]:size-[18px]",
  md: "size-11 rounded-full [&>svg]:size-[22px]",
  lg: "size-14 rounded-full [&>svg]:size-7",
  xl: "size-24 rounded-[24px] [&>svg]:size-12 sm:size-28 sm:rounded-[28px]",
  hero: "size-44 rounded-[32px] [&>svg]:size-20 sm:size-60",
  fill: "size-full rounded-[18px] [&>svg]:size-14",
} as const;

const SIZES_ATTR = { sm: "36px", md: "44px", lg: "56px", xl: "112px", hero: "240px", fill: "(min-width:1280px) 380px, (min-width:640px) 45vw, 92vw" } as const;

export type PetPhotoSize = keyof typeof PET_PHOTO_SIZE;

/**
 * Foto de la mascota: cuadrado redondeado sobre el tono de su especie (se ve mientras carga),
 * `object-cover`, sin bordes. Sin foto → ícono de la especie sobre el tono.
 */
export function PetPhoto({
  species,
  photoUrl,
  name,
  size = "md",
  className,
  priority,
  sizes,
}: {
  species: string;
  photoUrl?: string | null;
  /** Nombre de la mascota: alt de la foto. Sin nombre, la foto es decorativa. */
  name?: string;
  size?: PetPhotoSize;
  className?: string;
  priority?: boolean;
  /** Pisa el `sizes` por defecto de la imagen (p. ej. una cabecera `fill` mucho más ancha que una tarjeta). */
  sizes?: string;
}) {
  const Icon = SPECIES_ICON[species] ?? PawPrint;
  const local = !!photoUrl && photoUrl.startsWith("/");
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden",
        speciesTone(species),
        PET_PHOTO_SIZE[size],
        className,
      )}
      {...(!photoUrl ? { "aria-hidden": true } : {})}
    >
      {photoUrl ? (
        local ? (
          <Image
            src={photoUrl}
            alt={name ?? ""}
            fill
            sizes={sizes ?? SIZES_ATTR[size]}
            priority={priority}
            // Las fotos subidas (/media/) exigen la cookie de sesión: el optimizador no puede reenviarla.
            unoptimized={photoUrl.startsWith("/media/")}
            className="object-cover"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={name ?? ""} className="absolute inset-0 size-full object-cover" />
        )
      ) : (
        <Icon />
      )}
    </span>
  );
}
