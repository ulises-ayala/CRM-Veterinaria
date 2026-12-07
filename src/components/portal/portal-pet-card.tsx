import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Badge } from "@/components/ui/badge";
import { PetStatusPanel } from "./pet-status-panel";
import type { PortalStatus } from "@/lib/portal-copy";

/** Tarjeta de mascota del inicio: panel de vidrio con la foto grande, el nombre y el estado en una frase. */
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
      className="rise group flex h-full flex-col rounded-[28px] glass p-2 transition-[transform,background-color] duration-200 ease-snap active:scale-[0.985] [@media(hover:hover)]:hover:bg-white/85"
      style={{ ["--i" as string]: index + 1 }}
    >
      <div className="relative aspect-[4/3] w-full">
        <PetPhoto
          species={species}
          photoUrl={photoUrl}
          name={name}
          size="fill"
          className={`rounded-[22px]! [&>svg]:size-16! ${deceased ? "grayscale-[40%]" : ""}`}
        />
        <span
          aria-hidden
          className="pill-white absolute right-3 top-3 grid size-10 place-items-center rounded-full text-ink transition-transform duration-200 ease-snap [@media(hover:hover)]:group-hover:-translate-y-0.5 [@media(hover:hover)]:group-hover:translate-x-0.5"
        >
          <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
        </span>
      </div>
      <div className="px-3 pb-3 pt-4">
        <h2 className="break-words text-[30px] leading-[1.02] tracking-[-0.035em]">{name}</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-ink-2">{subtitle}</p>
        {deceased && <Badge className="mt-2.5">En el recuerdo</Badge>}
      </div>
      {status && <PetStatusPanel status={status} className="mt-auto" />}
    </Link>
  );
}
