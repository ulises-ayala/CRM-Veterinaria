import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { PetStatusPanel } from "./pet-status-panel";
import type { PortalStatus } from "@/lib/portal-copy";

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
      className="rise group block rounded-[1.4rem] border border-line bg-surface p-4 shadow-sm transition-[transform,box-shadow] duration-200 ease-snap active:scale-[0.985] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-md"
      style={{ ["--i" as string]: index + 1 }}
    >
      <div className="flex items-center gap-4">
        <SpeciesAvatar species={species} photoUrl={photoUrl} size="lg" label={name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[28px] leading-none">{name}</h2>
            {deceased && <Badge>En el recuerdo</Badge>}
          </div>
          <p className="mt-1.5 text-sm text-ink-2">{subtitle}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform duration-200 ease-snap group-hover:translate-x-0.5" aria-hidden />
      </div>
      {status && <PetStatusPanel status={status} className="mt-4" />}
    </Link>
  );
}
