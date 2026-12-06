import * as React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarClock, FileCheck2, MessageCircle } from "lucide-react";
import { db } from "@/server/db";
import { requireOwner } from "@/server/auth/owner-session";
import { getOwnerPet } from "@/server/services/portal";
import { listOwnerStays } from "@/server/services/stay-report";
import { PortalStays } from "@/components/portal/stay-banner";
import { Section } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PetStatusPanel } from "@/components/portal/pet-status-panel";
import { PetHero } from "@/components/portal/pet-hero";
import { PetFacts } from "@/components/portal/pet-facts";
import { PetNextCard } from "@/components/portal/pet-next-card";
import { PetTabs } from "@/components/portal/pet-tabs";
import { WeightChart } from "@/components/pets/weight-chart";
import { EventTimeline, type TimelineItem } from "@/components/events/event-timeline";
import { SEX_LABEL, SPECIES_LABEL, type Sex, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { formatDate, formatTime, relativeDays, todayDate, toDateOnly } from "@/lib/dates";
import { petStatus, petWeightLabel } from "@/lib/portal-copy";
import { reminderUrgency } from "@/lib/reminders";
import { whatsappLink } from "@/lib/format";

function capitalize(v: string) {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

export const metadata: Metadata = { title: "Mi mascota" };

export default async function PortalPetPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { owner, clinic } = await requireOwner(slug);
  // El vínculo PetOwner + clínica se verifica dentro de la consulta: una mascota ajena es un 404.
  const pet = await getOwnerPet(db, clinic.id, owner.id, id);
  if (!pet) notFound();

  const stays = (await listOwnerStays(db, clinic.id, owner.id)).filter((x) => x.pet.id === pet.id);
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
  const last = pet.weights[pet.weights.length - 1];
  const prev = pet.weights.length > 1 ? pet.weights[pet.weights.length - 2] : undefined;
  const weightDeltaKg = last && prev ? Math.round((last.weightKg - prev.weightKg) * 100) / 100 : null;
  const weightDeltaLabel = weightDeltaKg != null && weightDeltaKg !== 0 ? petWeightLabel(Math.abs(weightDeltaKg)) : null;
  const hasUpcoming = pet.reminders.length > 0 || pet.appointments.length > 0;

  const upcomingCount = pet.appointments.length + pet.reminders.length;

  const nextAppt = pet.deceased ? undefined : pet.appointments[0];
  const nextReminder = pet.deceased || nextAppt ? undefined : pet.reminders[0];
  let next: React.ReactNode = null;
  if (nextAppt) {
    const d = toDateOnly(nextAppt.startsAt, clinic.timezone);
    next = (
      <PetNextCard
        className="rise mt-4"
        kind="appointment"
        day={format(d, "d")}
        month={format(d, "MMM", { locale: es }).replace(".", "")}
        title="Turno"
        when={`${capitalize(format(d, "EEEE", { locale: es }))} · ${formatTime(nextAppt.startsAt, clinic.timezone)} h`}
        detail={nextAppt.reason}
      />
    );
  } else if (nextReminder) {
    next = (
      <PetNextCard
        className="rise mt-4"
        kind="reminder"
        day={format(nextReminder.dueDate, "d")}
        month={format(nextReminder.dueDate, "MMM", { locale: es }).replace(".", "")}
        title={nextReminder.title}
        when={`${capitalize(format(nextReminder.dueDate, "EEEE", { locale: es }))} · ${relativeDays(nextReminder.dueDate, today)}`}
        bookHref={bookHref}
        bookLabel={`Pedir turno para ${pet.name}`}
      />
    );
  }

  const upcoming = pet.deceased ? (
    <p className="rounded-control bg-sunken px-4 py-3.5 text-[16px] text-ink-2">{pet.name} ya no tiene citas agendadas.</p>
  ) : (
    <Section title="Próximas citas" description={<span className="text-[15px]">Turnos, vacunas y desparasitaciones que vienen.</span>}>
      {!hasUpcoming ? (
        <p className="rounded-control bg-sunken px-4 py-3.5 text-[16px] text-ink-2">Por ahora no hay nada agendado. Cuando toque algo, te lo mostramos acá.</p>
      ) : (
        <div className="space-y-6">
          {pet.appointments.length > 0 && (
            <ul className="space-y-3">
              {pet.appointments.map((a) => {
                const d = toDateOnly(a.startsAt, clinic.timezone);
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-apricot-soft p-4 text-apricot-ink">
                    <div className="w-14 shrink-0 text-center">
                      <p className="display-num text-[40px]">{format(d, "d")}</p>
                      <p className="mt-0.5 text-[13px] font-semibold uppercase tracking-[0.08em]">{format(d, "MMM", { locale: es }).replace(".", "")}</p>
                    </div>
                    <div className="min-w-0 flex-1 basis-40 border-l border-apricot-ink/20 pl-4">
                      <p className="text-[13px] font-semibold uppercase tracking-[0.08em]">Turno</p>
                      <p className="mt-0.5 text-[18px] font-semibold leading-snug text-ink"><span className="first-letter:uppercase">{format(d, "EEEE", { locale: es })}</span> · <span className="tnum">{formatTime(a.startsAt, clinic.timezone)} h</span></p>
                      <p className="text-[15px] leading-snug">{a.reason}</p>
                    </div>
                    <Badge tone={a.status === "CONFIRMED" ? "ok" : "neutral"} className="shrink-0 bg-white/60">{a.status === "CONFIRMED" ? "Confirmado" : "Agendado"}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
          {pet.reminders.length > 0 && (
            <ul className="divide-y divide-line border-y border-line">
              {pet.reminders.map((r) => {
                const u = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[17px] font-semibold leading-snug">{r.title}</p>
                      <p className="tnum text-[15px] text-ink-2">{formatDate(r.dueDate)} · {relativeDays(r.dueDate, today)}</p>
                    </div>
                    <Badge tone={u === "OVERDUE" ? "danger" : u === "SOON" ? "warn" : "neutral"} dot>
                      {u === "OVERDUE" ? "Para ponerse al día" : u === "SOON" ? "Pronto" : "Más adelante"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {bookHref && (
        <a href={bookHref} target="_blank" rel="noopener noreferrer" className={buttonClass(needsAttention ? "primary" : "night", "lg", "mt-6 w-full")}>
          <MessageCircle className="size-4" aria-hidden /> Pedir turno para {pet.name}
        </a>
      )}
    </Section>
  );

  const history = (
    <>
      <Section title="Historia clínica" description={<span className="text-[15px]">Todo lo que se hizo en la veterinaria, de lo más nuevo a lo más viejo.</span>}>
        {timeline.length === 0 ? (
          <EmptyState className="rounded-card bg-sunken py-10" icon={<CalendarClock />} title="Todavía no hay visitas" description={`Cuando ${pet.name} venga a la veterinaria, vas a ver todo acá.`} />
        ) : (
          <EventTimeline items={timeline} size="lg" />
        )}
      </Section>
      {weightPoints.length > 0 && (last?.weightKg ?? 0) >= 0.1 && (
        <Section title="Peso" description={<span className="text-[15px]">{weightPoints.length > 1 ? "Cómo fue cambiando con el tiempo." : "Último pesaje."}</span>}>
          <WeightChart points={weightPoints} />
        </Section>
      )}
    </>
  );


  return (
    <main className="py-5 sm:py-7">
      <PetHero
        species={pet.species}
        photoUrl={pet.photoUrl}
        name={pet.name}
        subtitle={[SPECIES_LABEL[pet.species as Species], pet.breed].filter(Boolean).join(" · ")}
        backHref={`/c/${slug}/portal`}
        deceased={pet.deceased}
      />

      <PetFacts
        className="rise mt-3"
        age={age}
        sex={pet.sex}
        sexLabel={SEX_LABEL[pet.sex as Sex]}
        weightLabel={last ? petWeightLabel(last.weightKg) : null}
        weightDeltaKg={weightDeltaKg}
        weightDeltaLabel={weightDeltaLabel}
        neutered={pet.neutered}
      />

      {status && <PetStatusPanel status={status} className="rise mt-3" />}

      <PortalStays slug={slug} stays={stays.map((x) => ({ id: x.id, kind: x.kind, status: x.status, petName: x.pet.name, admittedAt: x.admittedAt, dischargedAt: x.dischargedAt }))} />
      {next}

      <a
        href={`/imprimir/portal/${slug}/mascotas/${pet.id}/vacunacion`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass("secondary", "lg", "rise mt-4 w-full !h-auto justify-start gap-3 !whitespace-normal !py-3.5 text-left")}
      >
        <FileCheck2 className="size-5 shrink-0 text-brand-700" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Certificado de vacunación</span>
          <span className="block text-[13px] font-normal text-ink-3">Para viajes, guarderías y hoteles. Lo imprimís o lo guardás en PDF.</span>
        </span>
      </a>

      <div className="rise mt-6" style={{ ["--i" as string]: 2 }}>
        <PetTabs history={history} upcoming={upcoming} upcomingCount={pet.deceased ? 0 : upcomingCount} />
      </div>
    </main>
  );
}
