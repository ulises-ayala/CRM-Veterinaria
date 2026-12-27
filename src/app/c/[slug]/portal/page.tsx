import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { isDemoClinic } from "@/server/demo";
import { getClinicBySlug, getOwnerContext } from "@/server/auth/owner-session";
import { listOwnerPets } from "@/server/services/portal";
import { listOwnerStays } from "@/server/services/stay-report";
import { PortalStays } from "@/components/portal/stay-banner";
import { LoginCard } from "@/components/portal/login-card";
import { PortalPetCard } from "@/components/portal/portal-pet-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ILLUSTRATIONS } from "@/lib/assets";
import { SPECIES_LABEL, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { greeting, petStatus } from "@/lib/portal-copy";
import { todayDate } from "@/lib/dates";
import { plural, whatsappLink } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const clinic = await getClinicBySlug((await params).slug);
  return { title: clinic ? `Portal · ${clinic.name}` : "Portal" };
}

export default async function PortalHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  const ctx = await getOwnerContext(slug);

  if (!ctx) {
    return (
      <main className="py-3 sm:py-6">
        <LoginCard
          slug={slug}
          clinicName={clinic.name}
          demo={isDemoClinic(slug)}
          askLinkHref={whatsappLink(clinic.phone, `¡Hola! Quiero mi enlace para entrar al portal de mascotas de ${clinic.name}. Mi nombre es `)}
        />
      </main>
    );
  }

  const [pets, stays] = await Promise.all([listOwnerPets(db, clinic.id, ctx.owner.id), listOwnerStays(db, clinic.id, ctx.owner.id)]);
  const today = todayDate(clinic.timezone);
  const hour = Number(new Intl.DateTimeFormat("es-AR", { timeZone: clinic.timezone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const active = pets.filter((p) => !p.deceased);
  // Saludo en dos tonos (DESIGN.md §4): "Buenas tardes," en tinta y el nombre en gris.
  const hello = greeting(ctx.owner.firstName, hour);
  const comma = hello.indexOf(", ");

  return (
    <main className="py-5 sm:py-8">
      <div className="rise px-2 sm:px-0">
        <h1 className="text-[48px] leading-[0.95] tracking-[-0.05em] sm:text-[64px]">
          {comma > 0 ? (
            <>
              {hello.slice(0, comma + 1)} <span className="text-ink-2">{hello.slice(comma + 2)}</span>
            </>
          ) : (
            hello
          )}
        </h1>
        <p className="mt-3 text-[17px] text-ink-2">
          {active.length === 0 ? "Todavía no hay mascotas en tu cuenta." : `Acá están ${plural(active.length, "mascota", "mascotas")} de tu familia.`}
        </p>
      </div>

      <PortalStays slug={slug} stays={stays.map((x) => ({ id: x.id, kind: x.kind, status: x.status, petName: x.pet.name, admittedAt: x.admittedAt, dischargedAt: x.dischargedAt }))} showPet />

      {pets.length === 0 ? (
        <EmptyState
          className="glass mt-6 rounded-[30px]"
          illustration={ILLUSTRATIONS.portalEmpty}
          title="Aún no tenés mascotas cargadas"
          description={`Cuando ${clinic.name} las registre, las vas a ver acá con sus vacunas y turnos.`}
        />
      ) : (
        <ul className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2">
          {pets.map((p, i) => {
            const age = ageLabel(p.birthDate, today);
            const subtitle = [SPECIES_LABEL[p.species as Species], p.breed, age].filter(Boolean).join(" · ");
            return (
              <li key={p.id}>
                <PortalPetCard
                  href={`/c/${slug}/portal/mascotas/${p.id}`}
                  name={p.name}
                  species={p.species}
                  photoUrl={p.photoUrl}
                  subtitle={subtitle}
                  deceased={p.deceased}
                  status={p.deceased ? null : petStatus(p.name, p.reminders, today, clinic.reminderLeadDays)}
                  index={i}
                />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
