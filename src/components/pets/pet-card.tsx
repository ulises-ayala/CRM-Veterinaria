import Link from "next/link";
import { Mars, Venus } from "lucide-react";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SPECIES_LABEL, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { relativeDays } from "@/lib/dates";
import { URGENCY_LABEL, type Urgency } from "@/lib/reminders";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TONE = { OVERDUE: "danger", SOON: "warn", FUTURE: "neutral" } as const;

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
  return (
    <Link
      href={`/panel/mascotas/${pet.id}`}
      className="rise group flex flex-col gap-4 rounded-card border border-line bg-surface p-4 shadow-xs transition-[transform,box-shadow,border-color] duration-200 ease-snap hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md active:translate-y-0 active:scale-[0.99]"
      style={{ ["--i" as string]: Math.min(index, 10) }}
    >
      <div className="flex items-start gap-3.5">
        <SpeciesAvatar species={pet.species} photoUrl={pet.photoUrl} size="lg" label={pet.name} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-[19px] font-semibold leading-tight">{pet.name}</h3>
            {pet.sex === "FEMALE" ? (
              <Venus className="size-3.5 shrink-0 text-ink-3" aria-label="Hembra" />
            ) : (
              <Mars className="size-3.5 shrink-0 text-ink-3" aria-label="Macho" />
            )}
          </div>
          <p className="truncate text-[13px] text-ink-2">{pet.breed || SPECIES_LABEL[pet.species as Species]}</p>
          <p className="truncate text-xs text-ink-3">{[age, ownerLine].filter(Boolean).join(" · ")}</p>
        </div>
        {pet.deceased && <Badge>En el recuerdo</Badge>}
      </div>
      {!pet.deceased && (
        <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
          {next ? (
            <>
              <span className="min-w-0 truncate text-ink-2">{next.title}</span>
              <Badge tone={TONE[next.urgency]} dot className="shrink-0">
                {next.urgency === "OVERDUE"
                  ? `${URGENCY_LABEL.OVERDUE} ${relativeDays(next.dueDate, today)}`
                  : cap(relativeDays(next.dueDate, today))}
              </Badge>
            </>
          ) : (
            <span className="text-ink-3">Sin recordatorios pendientes</span>
          )}
        </div>
      )}
    </Link>
  );
}
