import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Phone, SearchX } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOwners } from "@/server/services/owners";
import { getHealthPlan } from "@/server/services/onboarding";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonAvatar } from "@/components/ui/avatar";
import { PetPhoto } from "@/components/ui/pet-photo";
import { SearchInput } from "@/components/ui/search-input";
import { NewOwnerLauncher } from "@/components/owners/owner-create-sheet";
import { fullName, plural, whatsappLink } from "@/lib/format";
import { todayDate, toDateInput } from "@/lib/dates";
import { ILLUSTRATIONS } from "@/lib/assets";

export const metadata: Metadata = { title: "Dueños" };

export default async function OwnersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { q } = await searchParams;
  const [owners, total, plan] = await Promise.all([listOwners(db, clinicId, q), db.owner.count({ where: { clinicId } }), getHealthPlan(db, clinicId)]);
  const today = toDateInput(todayDate(clinic.timezone));

  return (
    <>
      <PageHeader
        title="Dueños"
        description={`${plural(total, "familia registrada", "familias registradas")} en tu clínica.`}
        actions={<NewOwnerLauncher autoOpen plan={plan} today={today} />}
      />
      <SearchInput placeholder="Buscá por nombre, DNI, teléfono o mascota" className="mb-6 max-w-xl" />

      {owners.length === 0 ? (
        q ? (
          <EmptyState icon={<SearchX />} title="No encontramos a nadie" description={`Nada coincide con “${q}”. Probá con otro nombre, el DNI o el nombre de la mascota.`} />
        ) : (
          <EmptyState illustration={ILLUSTRATIONS.emptyPets} title="Todavía no cargaste dueños" description="Empezá por el primero; después le sumás sus mascotas." action={<NewOwnerLauncher plan={plan} today={today} />} />
        )
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {owners.map((o, i) => {
            const wa = whatsappLink(o.phone, `Hola ${o.firstName}, te escribimos de ${clinic.name}.`);
            const pets = o.pets.map((p) => p.pet);
            return (
              <li key={o.id} className="rise group flex items-center gap-2 transition-colors duration-150 hover:bg-sunken/60" style={{ ["--i" as string]: Math.min(i, 8) }}>
                <Link href={`/panel/duenos/${o.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-2 py-3.5 focus-visible:bg-sunken/60 sm:px-3">
                  <PersonAvatar name={fullName(o)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{o.lastName}, {o.firstName}</p>
                    <p className="tnum mt-0.5 truncate text-[13px] text-ink-3">{[o.phone, o.dni && `DNI ${o.dni}`].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
                  </div>
                  {pets.length > 0 && (
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="hidden max-w-[10rem] truncate text-[13px] text-ink-3 md:block">{pets.map((p) => p.name).join(", ")}</span>
                      <span className="flex -space-x-2.5" aria-label={`Mascotas: ${pets.map((p) => p.name).join(", ")}`}>
                        {pets.slice(0, 4).map((p) => (
                          <PetPhoto key={p.id} species={p.species} photoUrl={p.photoUrl} size="md" className="!size-10 !rounded-full ring-2 ring-paper" />
                        ))}
                        {pets.length > 4 && <span className="tnum z-0 grid size-10 place-items-center rounded-full bg-sunken text-xs font-semibold text-ink-2 ring-2 ring-paper">+{pets.length - 4}</span>}
                      </span>
                    </div>
                  )}
                </Link>
                <div className="flex shrink-0 items-center gap-1 pr-2 sm:pr-3">
                  {o.phone && (
                    <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} aria-label={`Llamar a ${fullName(o)}`} className="grid size-10 place-items-center rounded-control text-ink-3 transition-[background-color,color,transform] hover:bg-surface hover:text-ink active:scale-95">
                      <Phone className="size-[18px]" aria-hidden />
                    </a>
                  )}
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Escribir por WhatsApp a ${fullName(o)}`} className="grid size-10 place-items-center rounded-control text-[oklch(0.5_0.14_150)] transition-[background-color,transform] hover:bg-surface active:scale-95">
                      <MessageCircle className="size-[18px]" aria-hidden />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
