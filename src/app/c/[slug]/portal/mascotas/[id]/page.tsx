import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarClock, ChevronLeft, MessageCircle, Mars, Venus, Weight } from "lucide-react";
import { db } from "@/server/db";
import { requireOwner } from "@/server/auth/owner-session";
import { getOwnerPet } from "@/server/services/portal";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PetStatusPanel } from "@/components/portal/pet-status-panel";
import { WeightChart, WeightDelta } from "@/components/pets/weight-chart";
import { EventTimeline, type TimelineItem } from "@/components/events/event-timeline";
import { SEX_LABEL, SPECIES_LABEL, type Sex, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { formatDate, formatTime, relativeDays, todayDate, toDateOnly } from "@/lib/dates";
import { petStatus, petWeightLabel } from "@/lib/portal-copy";
import { reminderUrgency } from "@/lib/reminders";
import { whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Mi mascota" };

export default async function PortalPetPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { owner, clinic } = await requireOwner(slug);
  // El vínculo PetOwner + clínica se verifica dentro de la consulta: una mascota ajena es un 404.
  const pet = await getOwnerPet(db, clinic.id, owner.id, id);
  if (!pet) notFound();

  const today = todayDate(clinic.timezone);
  const status = pet.deceased ? null : petStatus(pet.name, pet.reminders, today, clinic.reminderLeadDays);
  const age = ageLabel(pet.birthDate, today);
  const needsAttention = pet.reminders.some((r) => reminderUrgency(r.dueDate, today, clinic.reminderLeadDays) !== "FUTURE");
  const bookHref = whatsappLink(
    clinic.phone,
    `Hola! Soy ${owner.firstName} ${owner.lastName}. Quiero pedir un turno para ${pet.name}.`,
  );

  const timeline: TimelineItem[] = pet.events.map((e) => ({
    id: e.id,
    typeName: e.eventType.name,
    category: e.eventType.category,
    color: e.eventType.color,
    dateLabel: formatDate(e.date),
    day: format(e.date, "d"),
    monthLabel: format(e.date, "MMM", { locale: es }).replace(".", ""),
    year: e.date.getUTCFullYear(),
    relative: relativeDays(e.date, today),
    notes: e.notes,
    batch: null,
    weightLabel: e.weightKg != null ? petWeightLabel(e.weightKg) : null,
    staffName: null,
  }));

  const weightPoints = pet.weights.map((w) => ({ date: w.date.toISOString(), label: formatDate(w.date), kg: w.weightKg, note: w.note }));
  const first = pet.weights[0];
  const last = pet.weights[pet.weights.length - 1];
  const hasUpcoming = pet.reminders.length > 0 || pet.appointments.length > 0;

  return (
    <main className="py-5 sm:py-7">
      <Link href={`/c/${slug}/portal`} className="-ml-1 mb-4 inline-flex h-9 items-center gap-1 rounded-full pr-3 text-sm text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden /> Tus mascotas
      </Link>

      <section className="rise flex items-center gap-4">
        <SpeciesAvatar species={pet.species} photoUrl={pet.photoUrl} size="xl" label={pet.name} className="!size-[88px]" />
        <div className="min-w-0">
          <h1 className="text-[40px] leading-none sm:text-[48px]">{pet.name}</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {SPECIES_LABEL[pet.species as Species]}
            {pet.breed && <> · {pet.breed}</>}
          </p>
        </div>
      </section>
      <div className="rise mt-4 flex flex-wrap gap-2" style={{ ["--i" as string]: 1 }}>
        {pet.deceased && <Badge>En el recuerdo</Badge>}
        {age && <Badge tone="brand">{age}</Badge>}
        <Badge>
          {pet.sex === "FEMALE" ? <Venus className="size-3" aria-hidden /> : <Mars className="size-3" aria-hidden />}
          {SEX_LABEL[pet.sex as Sex]}
        </Badge>
        {pet.neutered && <Badge>Castrado/a</Badge>}
        {last && (
          <Badge>
            <Weight className="size-3" aria-hidden /> <span className="tnum">{petWeightLabel(last.weightKg)}</span>
          </Badge>
        )}
      </div>

      {status && <PetStatusPanel status={status} className="rise mt-5" />}

      <div className="mt-7 space-y-6">
        {!pet.deceased && (
          <Card className="rise" style={{ ["--i" as string]: 2 }}>
            <CardHeader title="Lo que viene" description="Vacunas, desparasitaciones y turnos de esta mascota." />
            <div className="p-5 pt-4">
              {!hasUpcoming ? (
                <p className="rounded-control bg-sunken px-4 py-3 text-sm text-ink-2">Por ahora no hay nada agendado. Cuando toque algo, te lo mostramos acá.</p>
              ) : (
                <ul className="space-y-2.5">
                  {pet.appointments.map((a) => (
                    <li key={a.id} className="flex items-center gap-3.5 rounded-[0.95rem] bg-brand-50 px-4 py-3">
                      <CalendarClock className="size-5 shrink-0 text-brand-700" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug"><span className="first-letter:uppercase">{format(toDateOnly(a.startsAt, clinic.timezone), "EEE d MMM", { locale: es }).replace(/\./g, "")}</span> · {formatTime(a.startsAt, clinic.timezone)} h</p>
                        <p className="truncate text-[13px] text-ink-2">Turno · {a.reason}</p>
                      </div>
                      <Badge tone={a.status === "CONFIRMED" ? "ok" : "neutral"}>{a.status === "CONFIRMED" ? "Confirmado" : "Agendado"}</Badge>
                    </li>
                  ))}
                  {pet.reminders.map((r) => {
                    const u = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
                    return (
                      <li key={r.id} className="flex items-center gap-3.5 rounded-[0.95rem] bg-paper px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold leading-snug">{r.title}</p>
                          <p className="tnum text-[13px] text-ink-2">{formatDate(r.dueDate)} · {relativeDays(r.dueDate, today)}</p>
                        </div>
                        <Badge tone={u === "OVERDUE" ? "danger" : u === "SOON" ? "warn" : "neutral"} dot>
                          {u === "OVERDUE" ? "Para ponerse al día" : u === "SOON" ? "Pronto" : "Más adelante"}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
              {needsAttention && bookHref && (
                <a href={bookHref} target="_blank" rel="noopener noreferrer" className={buttonClass("soft", "md", "mt-4 w-full")}>
                  <MessageCircle className="size-4" aria-hidden /> Pedir turno para {pet.name}
                </a>
              )}
            </div>
          </Card>
        )}

        {weightPoints.length > 0 && (last?.weightKg ?? 0) >= 0.1 && (
          <Card className="rise" style={{ ["--i" as string]: 3 }}>
            <CardHeader title="Peso" description={weightPoints.length > 1 ? "Cómo fue cambiando con el tiempo." : "Último pesaje."} />
            <div className="px-3 pb-5 pt-3 sm:px-5">
              <WeightChart points={weightPoints} />
              {first && last && first !== last && (
                <WeightDelta className="mt-2 px-2" delta={last.weightKg - first.weightKg} since={formatDate(first.date)} />
              )}
            </div>
          </Card>
        )}

        <Card className="rise" style={{ ["--i" as string]: 4 }}>
          <CardHeader title="Historial" description="Todo lo que se hizo en la veterinaria, de lo más nuevo a lo más viejo." />
          <div className="p-5 pt-5">
            {timeline.length === 0 ? (
              <EmptyState className="py-8" icon={<CalendarClock />} title="Todavía no hay visitas" description={`Cuando ${pet.name} venga a la veterinaria, vas a ver todo acá.`} />
            ) : (
              <EventTimeline items={timeline} />
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
