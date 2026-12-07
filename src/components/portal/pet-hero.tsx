import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { speciesTone } from "@/components/ui/species";
import { cn } from "@/lib/format";

/**
 * Cabecera de la ficha en el portal: la foto de la mascota es la cabecera, grande, dentro de un panel de vidrio.
 * Con foto, el nombre va encima (blanco sobre la foto oscurecida abajo). Sin foto, PetPhoto cae al ícono de la
 * especie sobre su tono y el nombre va debajo, en tinta.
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
  const overlay = !!photoUrl;
  const title = (
    <>
      <h1 className={cn("break-words text-[44px] leading-[0.98] tracking-[-0.045em] sm:text-[60px]", overlay ? "text-white" : "text-ink")}>{name}</h1>
      {subtitle && <p className={cn("mt-2 text-[16px] leading-snug sm:text-[17px]", overlay ? "text-white/90" : "text-ink-2")}>{subtitle}</p>}
      {deceased && (
        <span className={cn("mt-3 inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-semibold", overlay ? "bg-white/90 text-ink" : "bg-sunken text-ink")}>En el recuerdo</span>
      )}
    </>
  );

  return (
    <header className="rise">
      <Link
        href={backHref}
        className="pill-white inline-flex h-10 items-center gap-1.5 rounded-full pl-3 pr-4 text-[15px] font-medium text-ink transition-[background-color,transform] duration-150 active:scale-[0.97] [@media(hover:hover)]:hover:bg-white"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden /> Tus mascotas
      </Link>

      <div className="glass mt-3 rounded-[30px] p-2">
        <div className={cn("relative w-full", overlay ? "aspect-[4/3] sm:aspect-[16/10]" : "aspect-[16/9]")}>
          {photoUrl ? (
            // Foto propia (y no PetPhoto) para pedir el ancho real de la cabecera: hasta 640px.
            <span className={cn("absolute inset-0 overflow-hidden rounded-[24px]", speciesTone(species), deceased && "grayscale-[40%]")}>
              {photoUrl.startsWith("/") ? (
                <Image
                  src={photoUrl}
                  alt={name}
                  fill
                  priority
                  sizes="(min-width:672px) 640px, 100vw"
                  unoptimized={photoUrl.startsWith("/media/")}
                  className="object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl} alt={name} className="absolute inset-0 size-full object-cover" />
              )}
            </span>
          ) : (
            <PetPhoto species={species} name={name} size="fill" className={cn("rounded-[24px]! [&>svg]:size-20!", deceased && "grayscale-[40%]")} />
          )}
          {overlay && (
            <>
              <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 rounded-b-[24px] bg-gradient-to-t from-night/80 via-night/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">{title}</div>
            </>
          )}
        </div>
        {!overlay && <div className="px-4 pb-4 pt-5 sm:px-5">{title}</div>}
      </div>
    </header>
  );
}
