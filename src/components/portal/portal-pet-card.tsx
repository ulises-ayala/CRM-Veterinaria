import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Badge } from "@/components/ui/badge";
import { PetStatusPanel } from "./pet-status-panel";
import type { PortalStatus } from "@/lib/portal-copy";

/** Tarjeta de mascota del inicio: foto chica como identidad, nombre grande y el estado en una frase. */
export function PortalPetCard({
  href,
  name,
  species,
  photoUrl,
  subtitle,
  status,
  deceased,
  index = 0,
}: {
  href: string;
  name: string;
  species: string;
  photoUrl: string | null;
  subtitle: string;
  status: PortalStatus | null;
  deceased?: boolean;
  index?: number;
}) {
  return (
    <Link
      href={href}
      className="rise group flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-4 transition-[transform,border-color] duration-200 ease-snap active:scale-[0.985] [@media(hover:hover)]:hover:border-line-strong"
      style={{ ["--i" as string]: index + 1 }}
    >
      <div className="flex items-center gap-4">
        <div className="size-24 shrink-0">
          <PetPhoto
            species={species}
            photoUrl={photoUrl}
            name={name}
            size="fill"
            className={`rounded-[18px]! [&>svg]:size-11! ${deceased ? "grayscale-[40%]" : ""}`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-[28px] leading-[1.05] tracking-[-0.03em]">{name}</h2>
          <p className="mt-1 text-[15px] leading-snug text-ink-2">{subtitle}</p>
          {deceased && <Badge className="mt-2">En el recuerdo</Badge>}
        </div>
        <ChevronRight
          className="size-5 shrink-0 text-ink-3 transition-transform duration-200 ease-snap [@media(hover:hover)]:group-hover:translate-x-0.5"
          aria-hidden
        />
      </div>
      {status && <PetStatusPanel status={status} className="mt-auto" />}
    </Link>
  );
}
