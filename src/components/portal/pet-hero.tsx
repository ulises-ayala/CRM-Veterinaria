import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { speciesTone } from "@/components/ui/species";
import { cn } from "@/lib/format";

/**
 * Cabecera de la ficha en el portal: tarjeta compacta en el tono de la especie, foto como
 * identidad (cuadrada, chica) a la izquierda y nombre + especie/raza a la derecha. Los datos
 * van aparte (PetFacts), en grande. Sin foto, PetPhoto cae al ícono de la especie.
 */
export function PetHero({
  species,
  photoUrl,
  name,
  subtitle,
  backHref,
  deceased,
}: {
  species: string;
  photoUrl?: string | null;
  name: string;
  subtitle: string;
  backHref: string;
  deceased?: boolean;
}) {
  return (
    <header className="rise">
      <Link
        href={backHref}
        className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-control px-2 text-[15px] font-medium text-ink-2 transition-[color,background-color,transform] duration-150 active:scale-[0.97] [@media(hover:hover)]:hover:bg-sunken [@media(hover:hover)]:hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Tus mascotas
      </Link>

      <div className={cn("mt-1 flex items-center gap-4 rounded-[20px] p-4 sm:gap-5 sm:p-5", speciesTone(species))}>
        <div className="size-[88px] shrink-0 sm:size-28">
          <PetPhoto
            species={species}
            photoUrl={photoUrl}
            name={name}
            size="fill"
            priority
            className={cn("rounded-[18px]! ring-2 ring-current/20 [&>svg]:size-10!", deceased && "grayscale-[40%]")}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-[32px] leading-[1.02] tracking-[-0.03em] text-ink sm:text-[40px]">{name}</h1>
          {subtitle && <p className="mt-1.5 text-[16px] leading-snug text-ink-2">{subtitle}</p>}
          {deceased && (
            <span className="mt-2 inline-flex h-7 items-center rounded-full bg-white/60 px-3 text-[13px] font-semibold text-ink">En el recuerdo</span>
          )}
        </div>
      </div>
    </header>
  );
}
