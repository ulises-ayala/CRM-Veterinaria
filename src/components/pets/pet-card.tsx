import Link from "next/link";
import { Mars, Venus } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Badge } from "@/components/ui/badge";
import { SPECIES_LABEL, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { relativeDays } from "@/lib/dates";
import { URGENCY_LABEL, type Urgency } from "@/lib/reminders";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TONE = { OVERDUE: "danger", SOON: "warn", FUTURE: "neutral" } as const;

/** Tarjeta de mascota (objeto): foto grande, nombre display, datos y próximo recordatorio con su urgencia. */
export function PetCard({
  pet,
  next,
  today,
  ownerLine,
  index = 0,
}: {
  pet: { id: string; name: string; species: string; breed: string | null; sex: string; birthDate: Date | null; photoUrl: string | null; deceased: boolean };
  next: { title: string; dueDate: Date; urgency: Urgency } | null;
  today: Date;
  ownerLine?: string;
  index?: number;
}) {
  const age = ageLabel(pet.birthDate, today);
  const detail = [pet.breed || SPECIES_LABEL[pet.species as Species], age].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/panel/mascotas/${pet.id}`}
      className="rise group flex flex-col rounded-card border border-line bg-surface p-2 transition-[transform,border-color] duration-200 ease-snap active:scale-[0.99] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-line-strong"
      style={{ ["--i" as string]: Math.min(index, 10) }}
    >
      <div className="relative aspect-[5/4] w-full">
        <PetPhoto species={pet.species} photoUrl={pet.photoUrl} name={pet.name} size="fill" />
        {pet.deceased && <Badge className="absolute left-2 top-2 bg-surface/90">En el recuerdo</Badge>}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pb-2 pt-3.5">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-display text-[24px] font-semibold leading-none tracking-[-0.02em]">{pet.name}</h3>
          {pet.sex === "FEMALE" ? (
            <Venus className="size-4 shrink-0 text-ink-3" aria-label="Hembra" />
          ) : (
            <Mars className="size-4 shrink-0 text-ink-3" aria-label="Macho" />
          )}
        </div>
        <p className="mt-1.5 truncate text-[13.5px] text-ink-2">{detail}</p>
        {ownerLine && <p className="truncate text-[13px] text-ink-3">{ownerLine}</p>}
        {!pet.deceased && (
          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
            {next ? (
              <>
                <span className="min-w-0 truncate text-ink-2">{next.title}</span>
                <Badge tone={TONE[next.urgency]} dot className="shrink-0">
                  {next.urgency === "OVERDUE" ? `${URGENCY_LABEL.OVERDUE} ${relativeDays(next.dueDate, today)}` : cap(relativeDays(next.dueDate, today))}
                </Badge>
              </>
            ) : (
              <span className="text-ink-3">Sin recordatorios pendientes</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
