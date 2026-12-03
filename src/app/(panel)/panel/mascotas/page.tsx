import type { Metadata } from "next";
import Link from "next/link";
import { PawPrint, SearchX } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listPets } from "@/server/services/pets";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { PetCard } from "@/components/pets/pet-card";
import { PetFormDialog } from "@/components/pets/pet-form-dialog";
import { SPECIES, SPECIES_PLURAL } from "@/lib/constants";
import { cn, fullName, plural } from "@/lib/format";
import { todayDate } from "@/lib/dates";
import { reminderUrgency } from "@/lib/reminders";

export const metadata: Metadata = { title: "Mascotas" };

export default async function PetsPage({ searchParams }: { searchParams: Promise<{ q?: string; species?: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { q, species } = await searchParams;
  const activeSpecies = SPECIES.find((s) => s === species);
  const today = todayDate(clinic.timezone);

  const [pets, owners, counts] = await Promise.all([
    listPets(db, clinicId, { q, species: activeSpecies }),
    db.owner.findMany({ where: { clinicId }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    db.pet.groupBy({ by: ["species"], where: { clinicId }, _count: true }),
  ]);
  const total = counts.reduce((n, c) => n + c._count, 0);
  const countOf = (s: string) => counts.find((c) => c.species === s)?._count ?? 0;
  const href = (s?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("species", s);
    return `/panel/mascotas${p.size ? `?${p}` : ""}`;
  };
  const ownerOptions = owners.map((o) => ({ value: o.id, label: fullName(o), hint: o.dni ? `DNI ${o.dni}` : (o.phone ?? undefined) }));

  return (
    <>
      <PageHeader
        title="Mascotas"
        description={`${plural(total, "paciente", "pacientes")} en la clínica.`}
        actions={<PetFormDialog owners={ownerOptions} />}
      />
      <div className="mb-5 space-y-3.5">
        <SearchInput placeholder="Buscá por nombre, raza o dueño" className="max-w-xl" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por especie">
          {[{ key: undefined, label: "Todas", n: total }, ...SPECIES.filter((s) => countOf(s) > 0).map((s) => ({ key: s as string | undefined, label: SPECIES_PLURAL[s], n: countOf(s) }))].map((f) => {
            const active = f.key === activeSpecies;
            return (
              <Link
                key={f.label}
                href={href(f.key)}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96]",
                  active ? "border-brand bg-brand text-brand-fg" : "border-line-strong bg-surface text-ink-2 hover:bg-sunken",
                )}
              >
                {f.label} <span className={cn("tnum text-xs", active ? "text-brand-fg/75" : "text-ink-3")}>{f.n}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {pets.length === 0 ? (
        <Card>
          {q || activeSpecies ? (
            <EmptyState icon={<SearchX />} title="No hay mascotas con ese filtro" description="Probá con otro nombre, quitá el filtro de especie o buscá por el dueño." />
          ) : (
            <EmptyState icon={<PawPrint />} title="Todavía no hay mascotas" description="Creá la primera ficha para empezar a registrar vacunas." action={<PetFormDialog owners={ownerOptions} />} />
          )}
        </Card>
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
