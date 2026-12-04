import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listPets } from "@/server/services/pets";
import { getHealthPlan } from "@/server/services/onboarding";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import { PetCard } from "@/components/pets/pet-card";
import { NewPetLauncher } from "@/components/pets/pet-onboarding";
import { SPECIES, SPECIES_PLURAL } from "@/lib/constants";
import { plural } from "@/lib/format";
import { todayDate, toDateInput } from "@/lib/dates";
import { reminderUrgency } from "@/lib/reminders";
import { ILLUSTRATIONS } from "@/lib/assets";

export const metadata: Metadata = { title: "Mascotas" };

export default async function PetsPage({ searchParams }: { searchParams: Promise<{ q?: string; species?: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { q, species } = await searchParams;
  const activeSpecies = SPECIES.find((s) => s === species);
  const today = todayDate(clinic.timezone);

  const [pets, counts, plan] = await Promise.all([
    listPets(db, clinicId, { q, species: activeSpecies }),
    db.pet.groupBy({ by: ["species"], where: { clinicId }, _count: true }),
    getHealthPlan(db, clinicId),
  ]);
  const total = counts.reduce((n, c) => n + c._count, 0);
  const countOf = (s: string) => counts.find((c) => c.species === s)?._count ?? 0;
  const href = (s?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("species", s);
    return `/panel/mascotas${p.size ? `?${p}` : ""}`;
  };
  const filters = [{ key: undefined as string | undefined, label: "Todas", n: total }, ...SPECIES.filter((s) => countOf(s) > 0).map((s) => ({ key: s as string | undefined, label: SPECIES_PLURAL[s], n: countOf(s) }))];

  return (
    <>
      <PageHeader
        title="Mascotas"
        description={`${plural(total, "paciente", "pacientes")} en la clínica.`}
        actions={<NewPetLauncher autoOpen plan={plan} today={toDateInput(today)} />}
      />
      <div className="mb-8 space-y-4">
        <SearchInput placeholder="Buscá por nombre, raza o dueño" className="max-w-xl" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por especie">
          {filters.map((f) => {
            const active = f.key === activeSpecies;
            return (
              <Link key={f.label} href={href(f.key)} scroll={false} aria-current={active ? "true" : undefined} className={chipClass(active)}>
                {f.label} <span className={active ? "tnum text-xs text-night-fg-2" : "tnum text-xs text-ink-3"}>{f.n}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {pets.length === 0 ? (
        q || activeSpecies ? (
          <EmptyState icon={<SearchX />} title="No hay mascotas con ese filtro" description="Probá con otro nombre, quitá el filtro de especie o buscá por el dueño." />
        ) : (
          <EmptyState
            illustration={ILLUSTRATIONS.emptyPets}
            title="Todavía no hay mascotas"
            description="Creá la primera ficha para empezar a registrar vacunas."
            action={<NewPetLauncher plan={plan} today={toDateInput(today)} />}
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pets.map((p, i) => {
            const next = p.reminders[0];
            const main = p.owners[0]?.owner;
            return (
              <PetCard
                key={p.id}
                index={i}
                pet={p}
                today={today}
                ownerLine={main ? `${main.firstName} ${main.lastName}` : undefined}
                next={next ? { title: next.title, dueDate: next.dueDate, urgency: reminderUrgency(next.dueDate, today, clinic.reminderLeadDays) } : null}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
