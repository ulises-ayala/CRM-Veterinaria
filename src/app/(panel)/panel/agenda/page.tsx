import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { listAppointments } from "@/server/services/appointments";
import { posCatalog } from "@/server/services/catalog";
import { AgendaView, type AgendaViewMode } from "@/components/agenda/agenda-view";
import { listServiceTypes } from "@/server/services/service-types";
import { gridBounds, hoursForDate, parseBusinessHours, toMinutes } from "@/lib/business-hours";
import { SERVICE_AREAS } from "@/lib/constants";
import type { AgendaDay, AgendaEventType, ApptData, ServiceTypeOption } from "@/components/agenda/types";
import type { AppointmentStatus } from "@/lib/constants";
import { addDays, dayRange, diffInDays, formatDayName, formatTime, minutesOfDay, parseDateInput, startOfWeek, todayDate, toDateInput, toLocalDateInput } from "@/lib/dates";
import { fullName, whatsappLink } from "@/lib/format";
import { appointmentMessage } from "@/lib/messages";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; nuevo?: string; prof?: string; area?: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const view: AgendaViewMode = sp.view === "week" ? "week" : sp.view === "list" ? "list" : "day";
  const areaFilter = (SERVICE_AREAS as readonly string[]).includes(sp.area ?? "") ? (sp.area as string) : "";
  const hours = parseBusinessHours(clinic.businessHours);
  const focus = (sp.date && parseDateInput(sp.date)) || today;

  const first = view === "week" ? startOfWeek(focus) : focus;
  const count = view === "week" ? 7 : 1;
  const from = dayRange(first, tz).start;
  const to = dayRange(addDays(first, count - 1), tz).end;

  const [allAppts, pets, allStaff, types, serviceTypes, tickets] = await Promise.all([
    listAppointments(db, clinicId, from, to),
    db.pet.findMany({
      where: { clinicId, deceased: false },
      orderBy: { name: "asc" },
      include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
    }),
    db.staffUser.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true, role: true } }),
    db.eventType.findMany({ where: { clinicId, active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    listServiceTypes(db, clinicId, { onlyActive: true }),
    db.waitingTicket.findMany({ where: { clinicId, appointmentId: { not: null }, status: { in: ["WAITING", "CALLED", "IN_PROGRESS", "READY_TO_PAY"] } }, select: { appointmentId: true, status: true } }),
  ]);

  // Profesionales para agendar: ADMIN/VET. Columnas del día: ellos + cualquiera que tenga turnos.
  const staff = allStaff.filter((s) => s.role === "ADMIN" || s.role === "VET").map((s) => ({ id: s.id, name: s.name }));
  const withAppts = new Set(allAppts.map((a) => a.staffUserId).filter(Boolean));
  const professionals = allStaff.filter((s) => s.role === "ADMIN" || s.role === "VET" || withAppts.has(s.id)).map((s) => ({ id: s.id, name: s.name }));

  const profFilter = sp.prof === "none" || professionals.some((s) => s.id === sp.prof) ? (sp.prof as string) : "";
  const appts = allAppts.filter(
    (a) => (!profFilter || (profFilter === "none" ? !a.staffUserId : a.staffUserId === profFilter)) && (!areaFilter || a.serviceType?.area === areaFilter),
  );

  const [noticeCounts, emailNotices] = await Promise.all([
    db.notification.groupBy({ by: ["appointmentId"], where: { clinicId, appointmentId: { in: appts.map((a) => a.id) } }, _count: true }),
    db.notification.findMany({ where: { clinicId, channel: "EMAIL", status: "SENT", appointmentId: { in: appts.map((a) => a.id) } }, select: { appointmentId: true } }),
  ]);
  const notices = new Map(noticeCounts.map((n) => [n.appointmentId, n._count]));
  const emailed = new Set(emailNotices.map((n) => n.appointmentId));
  const ticketOf = new Map(tickets.map((t) => [t.appointmentId, t.status]));
  const todayKey = toDateInput(today);
  const data: ApptData[] = appts.map((a) => {
    const owner = a.pet.owners[0]?.owner ?? null;
    const dayDiff = diffInDays(new Date(`${toLocalDateInput(a.startsAt, tz)}T12:00:00Z`), today);
    const dayLabel = dayDiff === 0 ? "hoy" : dayDiff === 1 ? "mañana" : `el ${formatDayName(new Date(`${toLocalDateInput(a.startsAt, tz)}T12:00:00Z`))}`;
    const time = formatTime(a.startsAt, tz);
    const msg = appointmentMessage({ ownerFirstName: owner?.firstName, clinicName: clinic.name, petName: a.pet.name, dayLabel, time });
    return {
      id: a.id,
      petId: a.petId,
      petName: a.pet.name,
      species: a.pet.species,
      photoUrl: a.pet.photoUrl,
      ownerId: owner?.id ?? null,
      ownerName: owner ? fullName(owner) : null,
      date: toLocalDateInput(a.startsAt, tz),
      time,
      endTime: formatTime(new Date(a.startsAt.getTime() + a.durationMin * 60_000), tz),
      startMin: minutesOfDay(a.startsAt, tz),
      durationMin: a.durationMin,
      reason: a.reason,
      status: a.status as AppointmentStatus,
      staffId: a.staffUserId,
      staffName: a.staffUser?.name ?? null,
      waHref: whatsappLink(owner?.phone, msg),
      waMessage: msg,
      notices: notices.get(a.id) ?? 0,
      serviceTypeId: a.serviceTypeId,
      serviceName: a.serviceType?.name ?? null,
      serviceColor: a.serviceType?.color ?? null,
      area: a.serviceType?.area ?? null,
      emailNotified: emailed.has(a.id),
      ownerResponse: (a.ownerResponse as "CONFIRMED" | "CANCELLED" | null) ?? null,
      isToday: toLocalDateInput(a.startsAt, tz) === todayKey,
      ticketStatus: (ticketOf.get(a.id) as ApptData["ticketStatus"]) ?? null,
    };
  });

  const days: AgendaDay[] = Array.from({ length: count }, (_, i) => {
    const d = addDays(first, i);
    return {
      key: toDateInput(d),
      weekday: format(d, "EEE", { locale: es }).replace(".", ""),
      dayNum: format(d, "d"),
      long: formatDayName(d),
      isToday: toDateInput(d) === toDateInput(today),
    };
  });

  const dayHours = Object.fromEntries(
    days.map((d) => {
      const h = hoursForDate(hours, d.key);
      return [d.key, h ? { open: toMinutes(h.open), close: toMinutes(h.close) } : null];
    }),
  );
  const { startHour, endHour } = gridBounds(hours, days.map((d) => d.key), data);
  const serviceOptions: ServiceTypeOption[] = serviceTypes.map((t) => ({ id: t.id, name: t.name, area: t.area, color: t.color, durationMin: t.defaultDurationMin }));
  const eventTypes: AgendaEventType[] = types.map((t) => ({ id: t.id, name: t.name, category: t.category, repeatEveryDays: t.repeatEveryDays, species: t.species }));
  const nowMin = minutesOfDay(new Date(), tz);
  const catalog = await posCatalog(db, clinicId);

  return (
    <AgendaView
      view={view}
      focus={toDateInput(focus)}
      today={toDateInput(today)}
      days={days}
      rangeLabel={rangeLabel(first, view === "week" ? addDays(first, 6) : first, view === "week" ? "week" : "day")}
      prev={toDateInput(addDays(first, view === "week" ? -7 : -1))}
      next={toDateInput(addDays(first, view === "week" ? 7 : 1))}
      appointments={data}
      pets={pets.map((p) => ({ value: p.id, label: p.name, hint: p.owners[0] ? fullName(p.owners[0].owner) : undefined, species: p.species, photoUrl: p.photoUrl }))}
      staff={staff}
      professionals={professionals}
      serviceTypes={serviceOptions}
      dayHours={dayHours}
      startHour={startHour}
      endHour={endHour}
      prof={profFilter}
      area={areaFilter}
      currentStaffId={user.id}
      eventTypes={eventTypes}
      nowMin={nowMin}
      canDelete={can(user.role, "delete")}
      initialNew={sp.nuevo === "1"}
      catalog={catalog}
      petSpecies={Object.fromEntries(pets.map((p) => [p.id, p.species]))}
    />
  );
}

function rangeLabel(a: Date, b: Date, view: "day" | "week") {
  if (view === "day") return formatDayName(a);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth();
  return sameMonth
    ? `${format(a, "d", { locale: es })} al ${format(b, "d 'de' MMMM", { locale: es })}`
    : `${format(a, "d 'de' MMM", { locale: es })} al ${format(b, "d 'de' MMM", { locale: es })}`;
}
