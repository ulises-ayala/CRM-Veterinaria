import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PawPrint } from "lucide-react";
import { db } from "@/server/db";
import { getClinicBySlug, getOwnerContext } from "@/server/auth/owner-session";
import { listOwnerPets } from "@/server/services/portal";
import { LoginCard } from "@/components/portal/login-card";
import { PortalPetCard } from "@/components/portal/portal-pet-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SPECIES_LABEL, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { greeting, petStatus } from "@/lib/portal-copy";
import { todayDate } from "@/lib/dates";
import { plural } from "@/lib/format";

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
      <main className="py-8 sm:py-12">
        <LoginCard slug={slug} clinicName={clinic.name} demo={process.env.DEMO_MODE === "true"} />
      </main>
    );
  }

  const pets = await listOwnerPets(db, clinic.id, ctx.owner.id);
  const today = todayDate(clinic.timezone);
  const hour = Number(new Intl.DateTimeFormat("es-AR", { timeZone: clinic.timezone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const active = pets.filter((p) => !p.deceased);

  return (
    <main className="py-6 sm:py-8">
      <div className="rise">
        <h1 className="text-[34px] leading-[1.08] sm:text-[42px]">{greeting(ctx.owner.firstName, hour)}</h1>
        <p className="mt-2 text-[16px] text-ink-2">
          {active.length === 0 ? "Todavía no hay mascotas en tu cuenta." : `Acá están ${plural(active.length, "mascota", "mascotas")} de tu familia.`}
        </p>
      </div>

      {pets.length === 0 ? (
        <EmptyState
          className="mt-6 rounded-card border border-dashed border-line-strong"
          icon={<PawPrint />}
          title="Aún no tenés mascotas cargadas"
          description={`Cuando ${clinic.name} las registre, las vas a ver acá con sus vacunas y turnos.`}
        />
      ) : (
        <ul className="mt-6 space-y-4">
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
