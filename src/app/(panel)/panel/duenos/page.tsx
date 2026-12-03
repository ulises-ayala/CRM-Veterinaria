import type { Metadata } from "next";
import Link from "next/link";
import { Phone, SearchX, Users } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOwners } from "@/server/services/owners";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonAvatar, SpeciesAvatar } from "@/components/ui/avatar";
import { SearchInput } from "@/components/ui/search-input";
import { OwnerFormDialog } from "@/components/owners/owner-form-dialog";
import { fullName, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Dueños" };

export default async function OwnersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { clinicId } = await requireStaff();
  const { q } = await searchParams;
  const [owners, total] = await Promise.all([listOwners(db, clinicId, q), db.owner.count({ where: { clinicId } })]);

  return (
    <>
      <PageHeader
        title="Dueños"
        description={`${plural(total, "familia registrada", "familias registradas")} en tu clínica.`}
        actions={<OwnerFormDialog />}
      />
      <SearchInput placeholder="Buscá por nombre, DNI, teléfono o mascota" className="mb-5 max-w-xl" />

      <Card className="overflow-hidden">
        {owners.length === 0 ? (
          q ? (
            <EmptyState icon={<SearchX />} title="No encontramos a nadie" description={`Nada coincide con “${q}”. Probá con otro nombre, el DNI o el nombre de la mascota.`} />
          ) : (
            <EmptyState icon={<Users />} title="Todavía no cargaste dueños" description="Empezá por el primero; después le sumás sus mascotas." action={<OwnerFormDialog />} />
          )
        ) : (
          <ul className="divide-y divide-line">
            {owners.map((o, i) => (
              <li key={o.id} className="rise" style={{ ["--i" as string]: Math.min(i, 8) }}>
                <Link
                  href={`/panel/duenos/${o.id}`}
                  className="group flex items-center gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-sunken/60 focus-visible:bg-sunken/60"
                >
                  <PersonAvatar name={fullName(o)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{o.lastName}, {o.firstName}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-ink-3">
                      {o.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" aria-hidden />{o.phone}</span>}
                      {o.dni && <span className="tnum">DNI {o.dni}</span>}
                    </p>
                  </div>
                  <div className="hidden items-center gap-1.5 sm:flex">
                    {o.pets.slice(0, 4).map(({ pet }) => (
                      <span key={pet.id} className="inline-flex items-center gap-1.5 rounded-full bg-sunken py-1 pl-1 pr-3 text-[13px] font-medium">
                        <SpeciesAvatar species={pet.species} size="sm" className="!size-6 !rounded-full [&>svg]:!size-3.5" />
                        {pet.name}
                      </span>
                    ))}
                    {o.pets.length > 4 && <span className="text-xs text-ink-3">+{o.pets.length - 4}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
