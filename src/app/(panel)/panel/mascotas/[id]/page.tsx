import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronLeft, Cpu, History, Mars, Palette, Scale, ScrollText, Venus, Weight, BellRing, Users } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getPetDetail } from "@/server/services/pets";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "@/components/ui/delete-button";
import { EditPetButton } from "@/components/pets/pet-form-dialog";
import { PetOwnersCard } from "@/components/pets/pet-owners-card";
import { WeightChart, WeightDelta } from "@/components/pets/weight-chart";
import { EventTimeline, type TimelineItem } from "@/components/events/event-timeline";
import { RegisterEventDialog } from "@/components/events/register-event-dialog";
import { ReminderRow, type ReminderRowData } from "@/components/reminders/reminder-row";
import { NewReminderDialog } from "@/components/reminders/new-reminder-dialog";
import { deletePetAction } from "@/server/actions/pets";
import { listPetNotifications } from "@/server/services/notify";
import { NotificationHistory } from "@/components/notifications/notification-history";
import { NewAppointmentButton } from "@/components/agenda/appointment-form";
import { APPT_TONE } from "@/lib/appointments";
import { APPOINTMENT_STATUS_LABEL, SEX_LABEL, SPECIES_LABEL, type AppointmentStatus, type Sex, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { formatDate, formatDateTime, relativeDays, todayDate, toDateInput } from "@/lib/dates";
import { formatWeight, fullName } from "@/lib/format";
import { reminderUrgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";
import { whatsappLink } from "@/lib/format";
import { format } from "date-fns";
import { es } from "date-fns/locale";


export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { clinicId } = await requireStaff();
  const { id } = await params;
  const pet = await db.pet.findFirst({ where: { id, clinicId } });
  return { title: pet?.name ?? "Mascota" };
}

export default async function PetPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const pet = await getPetDetail(db, clinicId, id);
  if (!pet) notFound();

  const today = todayDate(clinic.timezone);
  const todayInput = toDateInput(today);

  const [staff, notifications] = await Promise.all([
    db.staffUser.findMany({ where: { clinicId, role: { in: ["ADMIN", "VET"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    listPetNotifications(db, clinicId, pet.id),
  ]);
  const [allTypes, allOwners] = await Promise.all([
    db.eventType.findMany({ where: { clinicId, active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.owner.findMany({ where: { clinicId }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  ]);
  const types = allTypes.filter((t) => !t.species || t.species.split(",").includes(pet.species));
  const linked = new Set(pet.owners.map((o) => o.ownerId));
  const candidates = allOwners.filter((o) => !linked.has(o.id)).map((o) => ({ value: o.id, label: fullName(o), hint: o.dni ? `DNI ${o.dni}` : undefined }));

  const primary = pet.owners[0]?.owner;
  const age = ageLabel(pet.birthDate, today);
  const lastWeight = pet.weights[pet.weights.length - 1];
  const prevWeight = pet.weights[pet.weights.length - 2];

  // Línea de tiempo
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
    batch: e.batch,
    weightLabel: e.weightKg != null ? formatWeight(e.weightKg) : null,
    staffName: e.staffUser?.name ?? null,
  }));

  // Recordatorios
  const open = pet.reminders.filter((r) => r.status === "PENDING" || r.status === "NOTIFIED");
  const closed = pet.reminders.filter((r) => r.status === "DONE" || r.status === "CANCELLED");
  // Preselect the event type of the most urgent open reminder (e.g. the overdue vaccine).
  const suggestedTypeId = [...open]
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .find((r) => r.eventTypeId && types.some((t) => t.id === r.eventTypeId))?.eventTypeId ?? undefined;
  const rows: ReminderRowData[] = open.map((r) => {
    const urgency = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
    const msg = reminderMessage({
      ownerFirstName: primary?.firstName, clinicName: clinic.name, petName: pet.name, title: r.title, dueDate: r.dueDate, overdue: urgency === "OVERDUE",
    });
    return {
      id: r.id, petId: pet.id, petName: pet.name, title: r.title, dueInput: toDateInput(r.dueDate), dueLabel: formatDate(r.dueDate),
      relative: relativeDays(r.dueDate, today), urgency, status: r.status as "PENDING" | "NOTIFIED", notes: r.notes,
      ownerId: primary?.id ?? null, ownerName: primary ? fullName(primary) : null, waHref: whatsappLink(primary?.phone, msg), message: msg,
    };
  });

  const urgentRows = rows.filter((r) => r.urgency !== "FUTURE");
  const scheduledRows = rows.filter((r) => r.urgency === "FUTURE");
  const reminderSummary = [
    urgentRows.length ? `${urgentRows.length} ${urgentRows.length === 1 ? "urgente" : "urgentes"}` : null,
    scheduledRows.length ? `${scheduledRows.length} ${scheduledRows.length === 1 ? "programado" : "programados"}` : null,
  ].filter(Boolean).join(" · ");

  const weightPoints = pet.weights.map((w) => ({ date: w.date.toISOString(), label: formatDate(w.date), kg: w.weightKg, note: w.note }));
  const upcoming = pet.appointments.filter((a) => a.startsAt >= new Date() && a.status !== "CANCELLED").reverse();
  const past = pet.appointments.filter((a) => !upcoming.includes(a)).slice(0, 4);
  const appts = [...upcoming, ...past];

  const facts = [
    { icon: Weight, label: "Peso actual", value: lastWeight ? formatWeight(lastWeight.weightKg) : "—" },
    { icon: CalendarDays, label: "Nacimiento", value: pet.birthDate ? formatDate(pet.birthDate) : "—" },
    { icon: Palette, label: "Pelaje", value: pet.color || "—" },
    { icon: Cpu, label: "Microchip", value: pet.microchip || "—" },
  ];

  return (
    <>
      <Link href="/panel/mascotas" className="mb-5 inline-flex items-center gap-1 text-sm text-ink-3 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden /> Mascotas
      </Link>

      {/* Encabezado */}
      <section className="rise relative mb-8 overflow-hidden rounded-[1.5rem] border border-line bg-surface p-6 shadow-sm sm:p-8">
        <svg aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-64 text-brand/[0.06]" viewBox="0 0 100 100" fill="currentColor">
          <ellipse cx="50" cy="66" rx="24" ry="20" /><ellipse cx="22" cy="42" rx="9" ry="12" /><ellipse cx="42" cy="26" rx="9" ry="13" /><ellipse cx="62" cy="26" rx="9" ry="13" /><ellipse cx="80" cy="42" rx="9" ry="12" />
        </svg>
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start">
          <SpeciesAvatar species={pet.species} photoUrl={pet.photoUrl} size="xl" label={pet.name} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-[40px] leading-none sm:text-[48px]">{pet.name}</h1>
              {pet.deceased && <Badge>En el recuerdo</Badge>}
            </div>
            <p className="mt-2.5 text-[17px] text-ink-2">
              {SPECIES_LABEL[pet.species as Species]}
              {pet.breed && <> · {pet.breed}</>}
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {age && <Badge tone="brand">{age}</Badge>}
              <Badge>
                {pet.sex === "FEMALE" ? <Venus className="size-3" aria-hidden /> : <Mars className="size-3" aria-hidden />}
                {SEX_LABEL[pet.sex as Sex]}
              </Badge>
              {pet.neutered && <Badge>Castrado/a</Badge>}
              {primary && (
                <Link href={`/panel/duenos/${primary.id}`} className="inline-flex items-center rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink-2 transition-colors hover:bg-brand-100 hover:text-brand-800">
                  {fullName(primary)}{pet.owners.length > 1 && ` +${pet.owners.length - 1}`}
                </Link>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-col sm:items-stretch">
            {!pet.deceased && <RegisterEventDialog petId={pet.id} petName={pet.name} types={types.map((t) => ({ id: t.id, name: t.name, category: t.category, repeatEveryDays: t.repeatEveryDays }))} today={todayInput} defaultTypeId={suggestedTypeId} />}
            <div className="flex items-center gap-1.5">
              <EditPetButton pet={{ id: pet.id, name: pet.name, species: pet.species, breed: pet.breed, sex: pet.sex, birthDate: pet.birthDate ? toDateInput(pet.birthDate) : null, neutered: pet.neutered, deceased: pet.deceased, color: pet.color, microchip: pet.microchip, notes: pet.notes }} />
              {can(user.role, "delete") && (
                <DeleteButton
                  action={deletePetAction.bind(null, pet.id)}
                  redirectTo="/panel/mascotas"
                  title={`¿Eliminar a ${pet.name}?`}
                  description="Se borra la ficha con todo su historial, pesos y recordatorios. No se puede deshacer."
                  successMessage={`${pet.name} fue eliminado/a`}
                />
              )}
            </div>
          </div>
        </div>
        <dl className="relative mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-xs text-ink-3"><Icon className="size-3.5" aria-hidden />{label}</dt>
              <dd className="tnum mt-1 truncate text-[17px] font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {pet.notes && (
          <p className="relative mt-5 flex gap-2.5 rounded-control bg-warn-soft px-4 py-3 text-sm text-warn-ink">
            <ScrollText className="mt-0.5 size-4 shrink-0" aria-hidden /> {pet.notes}
          </p>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Columna derecha primero en mobile, a la derecha en desktop */}
        <div className="space-y-6 lg:col-start-2 lg:row-start-1">
          <Card className="rise" style={{ ["--i" as string]: 1 }}>
            <CardHeader
              title="Recordatorios"
              description={reminderSummary || undefined}
              action={<NewReminderDialog petId={pet.id} petName={pet.name} today={todayInput} />}
            />
            {rows.length === 0 ? (
              <EmptyState icon={<BellRing />} title="Todo al día" description={`${pet.name} no tiene recordatorios pendientes. Al registrar una vacuna, el próximo se agenda solo.`} className="py-10" />
            ) : (
              <>
                {urgentRows.length > 0 ? (
                  <ul className="mt-2 divide-y divide-line">
                    {urgentRows.map((r) => <ReminderRow key={r.id} r={r} today={todayInput} showPet={false} />)}
                  </ul>
                ) : (
                  <p className="mx-5 mt-3 rounded-control bg-ok-soft px-3.5 py-2.5 text-sm text-ok-ink">Nada urgente: lo próximo está programado más adelante.</p>
                )}
                {scheduledRows.length > 0 && (
                  <>
                    <p className="mt-3 px-5 text-[13px] font-semibold text-ink-2">Programados <span className="tnum font-medium text-ink-3">{scheduledRows.length}</span></p>
                    <ul className="divide-y divide-line">
                      {scheduledRows.map((r) => <ReminderRow key={r.id} r={r} today={todayInput} showPet={false} />)}
                    </ul>
                  </>
                )}
              </>
            )}
            {closed.length > 0 && (
              <details className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                  <History className="size-3.5" aria-hidden /> Historial de recordatorios ({closed.length})
                </summary>
                <ul className="space-y-1.5 px-5 pb-4">
                  {closed.slice(-8).reverse().map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 text-[13px] text-ink-3">
                      <span className="truncate">{r.title} · <span className="tnum">{formatDate(r.dueDate)}</span></span>
                      <Badge tone={r.status === "DONE" ? "ok" : "neutral"}>{r.status === "DONE" ? "Cumplido" : "Cancelado"}</Badge>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>

          <Card className="rise" style={{ ["--i" as string]: 3 }}>
            <CardHeader
              title="Peso"
              description={lastWeight ? undefined : undefined}
              action={lastWeight ? (
                <div className="text-right">
                  <p className="tnum font-display text-[26px] font-semibold leading-none">{formatWeight(lastWeight.weightKg)}</p>
                  {prevWeight && <WeightDelta className="mt-1" delta={lastWeight.weightKg - prevWeight.weightKg} since={formatDate(prevWeight.date)} />}
                </div>
              ) : undefined}
            />
            <div className="px-3 pb-4 pt-3">
              {weightPoints.length === 0 ? (
                <EmptyState icon={<Scale />} title="Sin pesos registrados" description="Al registrar un evento con peso, acá aparece la curva." className="py-8" />
              ) : (
                <WeightChart points={weightPoints} />
              )}
            </div>
          </Card>

          <Card className="rise p-5" style={{ ["--i" as string]: 4 }}>
            <h2 className="mb-3 flex items-center gap-2 text-lg"><Users className="size-4 text-ink-3" aria-hidden /> Dueños</h2>
            <PetOwnersCard
              petId={pet.id}
              petName={pet.name}
              owners={pet.owners.map((o) => ({ id: o.ownerId, name: fullName(o.owner), phone: o.owner.phone, isPrimary: o.isPrimary }))}
              candidates={candidates}
            />
          </Card>

          <Card className="rise" style={{ ["--i" as string]: 5 }}>
            <CardHeader title="Turnos" action={!pet.deceased ? <NewAppointmentButton pet={{ id: pet.id, name: pet.name }} staff={staff} currentStaffId={user.id} today={todayInput} /> : undefined} />
            {appts.length === 0 ? (
              <EmptyState icon={<CalendarDays />} title="Sin turnos" description="Los turnos de esta mascota van a aparecer acá." className="py-8" />
            ) : (
              <ul className="mt-2 divide-y divide-line pb-1">
                {appts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{a.reason}</p>
                      <p className="tnum text-[13px] text-ink-3">{formatDateTime(a.startsAt, clinic.timezone)} hs</p>
                    </div>
                    <Badge tone={APPT_TONE[a.status as AppointmentStatus]}>{APPOINTMENT_STATUS_LABEL[a.status as AppointmentStatus]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="rise" style={{ ["--i" as string]: 6 }}>
            <CardHeader title="Avisos enviados" description="Lo que ya se le comunicó a la familia." />
            <NotificationHistory
              emptyText={`Cuando avises por WhatsApp o email algo de ${pet.name}, queda registrado acá.`}
              items={notifications.map((n) => ({
                id: n.id,
                channel: n.channel,
                status: n.status,
                body: n.body,
                dateLabel: formatDateTime(n.sentAt, clinic.timezone),
                context: n.reminder ? n.reminder.title : n.appointment ? `Turno: ${n.appointment.reason}` : null,
              }))}
            />
          </Card>
        </div>

        <Card className="rise lg:col-start-1 lg:row-start-1" style={{ ["--i" as string]: 2 }}>
          <CardHeader title="Línea de tiempo" description={`${timeline.length} ${timeline.length === 1 ? "evento" : "eventos"} en el historial`} />
          <div className="p-5 pt-6">
            {timeline.length === 0 ? (
              <EmptyState icon={<History />} title="Historial vacío" description={`Registrá la primera vacuna o consulta de ${pet.name} y arranca su historia.`} className="py-10" />
            ) : (
              <EventTimeline items={timeline} />
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
