import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChartColumn, Plus } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOpenReminders } from "@/server/services/reminders";
import { listAppointments } from "@/server/services/appointments";
import { recentPatients } from "@/server/services/home";
import { lowStockProducts } from "@/server/services/stock";
import { pendingSalesCount } from "@/server/services/sales";
import { stayHomeSummary } from "@/server/services/stay-queries";
import { listBoard } from "@/server/services/waiting";
import { RoomCardBody, type RoomItem } from "@/components/home/room-card-body";
import { totalInRange } from "@/server/services/payments";
import { can } from "@/server/auth/permissions";
import { formatARS } from "@/lib/money";
import { EmptyState } from "@/components/ui/empty-state";
import { PetPhoto } from "@/components/ui/pet-photo";
import { buttonClass } from "@/components/ui/button";
import { ILLUSTRATIONS } from "@/lib/assets";
import { HomeCard } from "@/components/home/home-card";
import { QuickActions } from "@/components/home/quick-actions";
import { AgendaTimeline, type TimelineAppt } from "@/components/home/agenda-timeline";
import { NotifyCardBody, type NotifyGroup, type NotifyItem } from "@/components/home/notify-card-body";
import { type AppointmentStatus } from "@/lib/constants";
import { addDays, dayRange, formatDayName, formatTime, minutesOfDay, relativeDays, todayDate, toDateInput } from "@/lib/dates";
import { fullName, whatsappLink } from "@/lib/format";
import { reminderUrgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";

export const metadata: Metadata = { title: "Inicio" };

function greeting(hour: number) {
  if (hour < 12) return "Buen día";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

/** "en 25 min" / "en 1 h 20 min" / "en curso" hasta el inicio del turno. */
function untilLabel(startMin: number, nowMin: number) {
  const d = startMin - nowMin;
  if (d <= 0) return "en curso";
  if (d < 60) return `en ${d} min`;
  const h = Math.floor(d / 60);
  const m = d % 60;
  return m ? `en ${h} h ${m} min` : `en ${h} h`;
}

const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.08em]";

export default async function HomePage() {
  const { user, clinic, clinicId } = await requireStaff();
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("es-AR", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now));
  const nowMin = minutesOfDay(now, tz);
  const { start, end } = dayRange(today, tz);

  const showFinance = can(user.role, "finance");
  const showStock = can(user.role, "inventory");
  const [reminders, activePets, weekCount, appts, recent, collected, lowStock, pendingSales, room, stayHome] = await Promise.all([
    listOpenReminders(db, clinicId),
    db.pet.count({ where: { clinicId, deceased: false } }),
    db.reminder.count({ where: { clinicId, status: { in: ["PENDING", "NOTIFIED"] }, dueDate: { gte: today, lte: addDays(today, 7) }, pet: { deceased: false } } }),
    listAppointments(db, clinicId, start, end),
    recentPatients(db, clinicId, 6),
    showFinance ? totalInRange(db, clinicId, { from: today, to: today }, tz) : null,
    showStock ? lowStockProducts(db, clinicId) : [],
    pendingSalesCount(db, clinicId),
    listBoard(db, clinicId, start),
    stayHomeSummary(db, clinicId, now),
  ]);
  const roomItems: RoomItem[] = room.active
    .filter((t) => t.status !== "READY_TO_PAY")
    .slice(0, 6)
    .map((t) => ({ id: t.id, petName: t.pet.name, species: t.pet.species, photoUrl: t.pet.photoUrl, area: t.area, serviceName: t.serviceType?.name ?? null, status: t.status as RoomItem["status"], priority: t.priority as RoomItem["priority"], arrivedAt: t.arrivedAt.toISOString() }));
  const roomWaiting = room.active.filter((t) => t.status === "WAITING" || t.status === "CALLED").length;

  const urgencyOf = (r: (typeof reminders)[number]) => reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
  const overdueAll = reminders.filter((r) => urgencyOf(r) === "OVERDUE");
  // "Para avisar" = todavía sin avisar (PENDING), vencidos o dentro de la ventana de aviso.
  const toNotify = reminders.filter((r) => r.status === "PENDING" && urgencyOf(r) !== "FUTURE");
  const overdueToNotify = toNotify.filter((r) => urgencyOf(r) === "OVERDUE");
  const soonToNotify = toNotify.filter((r) => urgencyOf(r) === "SOON");

  const toItem = (r: (typeof reminders)[number]): NotifyItem => {
    const owner = r.pet.owners[0]?.owner;
    const msg = reminderMessage({ ownerFirstName: owner?.firstName, clinicName: clinic.name, petName: r.pet.name, title: r.title, dueDate: r.dueDate, overdue: urgencyOf(r) === "OVERDUE" });
    const rel = relativeDays(r.dueDate, today);
    return {
      id: r.id, petId: r.petId, petName: r.pet.name, species: r.pet.species, photoUrl: r.pet.photoUrl, title: r.title,
      ownerId: owner?.id ?? null, ownerName: owner ? fullName(owner) : null, waHref: whatsappLink(owner?.phone, msg), message: msg,
      relative: urgencyOf(r) === "OVERDUE" ? rel : rel.charAt(0).toUpperCase() + rel.slice(1),
    };
  };
  const groups: NotifyGroup[] = [
    { key: "OVERDUE" as const, rs: overdueToNotify },
    { key: "SOON" as const, rs: soonToNotify },
  ]
    .filter((g) => g.rs.length > 0)
    .map((g) => ({ key: g.key, total: g.rs.length, items: g.rs.slice(0, 5).map(toItem) }));

  const isOpen = (s: string) => s === "SCHEDULED" || s === "CONFIRMED";
  const active = appts.filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW");
  const nextAppt = appts.find((a) => isOpen(a.status) && minutesOfDay(a.startsAt, tz) + a.durationMin > nowMin);
  const nextId = nextAppt?.id;

  const timeline: TimelineAppt[] = appts.map((a) => {
    const past = !isOpen(a.status) || minutesOfDay(a.startsAt, tz) + a.durationMin <= nowMin;
    return {
      id: a.id, time: formatTime(a.startsAt, tz), petName: a.pet.name, species: a.pet.species, photoUrl: a.pet.photoUrl, reason: a.reason,
      status: a.status as AppointmentStatus, phase: a.id === nextId ? "next" : past ? "past" : "later",
    };
  });
  // "Ahora" va antes del primer turno no pasado, solo si el día ya arrancó (hay algún turno pasado o en curso).
  const firstUpcoming = timeline.findIndex((t) => t.phase !== "past");
  const started = appts.length > 0 && (timeline.some((t) => t.phase === "past") || minutesOfDay(appts[0].startsAt, tz) <= nowMin);
  const nowIndex = !started ? null : firstUpcoming === -1 ? timeline.length : firstUpcoming;
  const nowLabel = `Ahora · ${formatTime(now, tz)}`;
  const agendaHref = `/panel/agenda?view=day&date=${toDateInput(today)}`;

  const first = user.name.replace(/^(Dra?\.)\s*/, "").split(" ")[0];

  return (
    <>
      <header className="rise mb-7 sm:mb-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
          <div className="min-w-0">
            <p className={`${eyebrow} mb-2 text-ink-3 first-letter:uppercase`}>{formatDayName(today)}</p>
            <h1 className="text-[34px] leading-[1] sm:text-[44px]">{greeting(hour)}, {first}</h1>
            <p className="mt-3 max-w-xl text-[15px] text-ink-2">
              {overdueAll.length > 0
                ? `Hay ${overdueAll.length} ${overdueAll.length === 1 ? "recordatorio vencido" : "recordatorios vencidos"} y ${weekCount} por vencer esta semana.`
                : weekCount > 0
                  ? `No hay nada vencido. Esta semana vencen ${weekCount} recordatorios.`
                  : "Todo al día. No hay nada vencido ni por vencer esta semana."}
            </p>
            {collected && (
              <p className="mt-1.5 text-[13px] text-ink-3">
                <Link href="/panel/cobros?periodo=today" className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink">
                  Cobrado hoy: <span className="tnum font-semibold text-ink-2">{formatARS(collected.totalCents)}</span>
                  {collected.count > 0 && <> · {collected.count === 1 ? "1 cobro" : `${collected.count} cobros`}</>}
                </Link>
              </p>
            )}
            {stayHome.hospitalized + stayHome.boarding > 0 && (
              <p className="mt-1.5 text-[13px] text-ink-3">
                <Link href="/panel/internacion" className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink">
                  <span className="tnum font-semibold text-ink-2">{stayHome.hospitalized}</span> {stayHome.hospitalized === 1 ? "internado" : "internados"} · <span className="tnum font-semibold text-ink-2">{stayHome.boarding}</span> en guardería
                  {stayHome.overdueDoses > 0 && <> · <span className="tnum font-semibold text-danger-ink">{stayHome.overdueDoses}</span> {stayHome.overdueDoses === 1 ? "dosis atrasada" : "dosis atrasadas"}</>}
                </Link>
              </p>
            )}
            {can(user.role, "reports") && (
              <p className="mt-1.5 text-[13px] text-ink-3">
                <Link href="/panel/estadisticas" className="inline-flex items-center gap-1 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink">
                  <ChartColumn className="size-3.5" aria-hidden /> Estadísticas: cómo viene la clínica
                </Link>
              </p>
            )}
            {(pendingSales > 0 || lowStock.length > 0) && (
              <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-3">
                {pendingSales > 0 && (
                  <Link href="/panel/ventas?vista=pendientes" className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink">
                    <span className="tnum font-semibold text-ink-2">{pendingSales}</span> {pendingSales === 1 ? "pendiente de cobro" : "pendientes de cobro"}
                  </Link>
                )}
                {lowStock.length > 0 && (
                  <Link href="/panel/inventario/stock?filtro=bajo" className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink">
                    <span className="tnum font-semibold text-warn-ink">{lowStock.length}</span> {lowStock.length === 1 ? "producto con stock bajo" : "productos con stock bajo"}
                  </Link>
                )}
              </p>
            )}
          </div>
          <QuickActions />
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 1 }}
          title="Agenda de hoy"
          meta={active.length ? `${active.length} ${active.length === 1 ? "turno" : "turnos"}` : undefined}
          action={<Link href="/panel/agenda" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">Abrir agenda <ArrowRight className="size-3.5" aria-hidden /></Link>}
        >
          {nextAppt && (
            <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-4 rounded-[12px] bg-apricot-soft p-4">
              <PetPhoto species={nextAppt.pet.species} photoUrl={nextAppt.pet.photoUrl} name={nextAppt.pet.name} size="xl" />
              <div className="min-w-0 flex-1 basis-44">
                <p className={`${eyebrow} text-apricot-ink`}>Siguiente · {untilLabel(minutesOfDay(nextAppt.startsAt, tz), nowMin)}</p>
                <p className="display-num mt-1 text-[36px]">{formatTime(nextAppt.startsAt, tz)}</p>
                <p className="truncate text-[20px] font-semibold leading-tight tracking-[-0.015em]">{nextAppt.pet.name}</p>
                <p className="mt-0.5 truncate text-sm text-ink-2">
                  {nextAppt.reason}
                  {nextAppt.pet.owners[0] && <> · {fullName(nextAppt.pet.owners[0].owner)}</>}
                </p>
              </div>
              <Link href={`/panel/mascotas/${nextAppt.petId}`} className={buttonClass("night", "md", "max-sm:w-full")}>
                Ver ficha <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          )}
          {appts.length === 0 ? (
            <EmptyState
              illustration={ILLUSTRATIONS.emptyAgenda}
              title="No hay turnos para hoy"
              description="Buen momento para un mate."
              action={<Link href="/panel/agenda?nuevo=1" className={buttonClass("secondary", "sm")}><Plus className="size-3.5" aria-hidden /> Nuevo turno</Link>}
              className="px-0 py-4"
            />
          ) : (
            <AgendaTimeline items={timeline} href={agendaHref} nowIndex={nowIndex} nowLabel={nowLabel} />
          )}
        </HomeCard>

        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 2 }}
          title="Para avisar"
          meta={toNotify.length ? `${toNotify.length} sin avisar` : undefined}
          action={<Link href="/panel/recordatorios" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">Ver todos <ArrowRight className="size-3.5" aria-hidden /></Link>}
        >
          {groups.length === 0 ? (
            <EmptyState illustration={ILLUSTRATIONS.emptyReminders} title="Nadie para avisar" description="Los avisos urgentes ya salieron. Buen trabajo." className="px-0 py-4" />
          ) : (
            <NotifyCardBody groups={groups} totalAll={toNotify.length} />
          )}
        </HomeCard>
      </div>

      <HomeCard
        className="rise mt-6"
        style={{ ["--i" as string]: 3 }}
        title="En sala"
        meta={room.active.length ? `${roomWaiting} ${roomWaiting === 1 ? "espera" : "esperan"}` : undefined}
        action={<Link href="/panel/sala" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">Abrir la sala <ArrowRight className="size-3.5" aria-hidden /></Link>}
      >
        <RoomCardBody items={roomItems} serverNow={Date.now()} />
      </HomeCard>

      <HomeCard
        className="rise mt-6"
        style={{ ["--i" as string]: 4 }}
        title="Atendidos hace poco"
        action={<span className="text-[13px] text-ink-3"><span className="tnum">{activePets}</span>{" "}<span className="max-sm:hidden">{activePets === 1 ? "paciente activo" : "pacientes activos"}</span><span className="sm:hidden">activos</span></span>}
      >
        {recent.length === 0 ? (
          <p className="rounded-control bg-sunken px-4 py-6 text-center text-sm text-ink-3">Todavía no hay eventos registrados.</p>
        ) : (
          <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0 sm:pb-0">
            {recent.map((p) => (
              <li key={p.petId} className="w-[132px] shrink-0 snap-start sm:w-auto">
                <Link href={`/panel/mascotas/${p.petId}`} className="group block rounded-[12px] [@media(hover:hover)]:hover:opacity-90">
                  <div className="aspect-square w-full">
                    <PetPhoto species={p.species} photoUrl={p.photoUrl} name={p.name} size="fill" className="!rounded-[12px]" />
                  </div>
                  <p className="mt-2 truncate font-semibold">{p.name}</p>
                  <p className="truncate text-[12px] text-ink-3">{p.eventName} · {relativeDays(p.date, today)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </HomeCard>
    </>
  );
}
