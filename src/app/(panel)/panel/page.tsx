import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BedDouble, BellRing, CalendarDays, ChartColumn, DoorOpen, PackageOpen, PawPrint, Plus, Receipt, Wallet, type LucideIcon } from "lucide-react";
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
import { cn, fullName, whatsappLink } from "@/lib/format";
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

/** Acción de encabezado de panel ("Abrir agenda →"): píldora blanca, 40px de alto en celular. */
const panelLink =
  "pill-white inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-ink-2 transition-[background-color,color,transform] duration-150 ease-snap hover:bg-white hover:text-ink active:scale-[0.97] sm:h-9";

/** Píldora de resumen bajo el saludo: blanca con canto, número en tinta. */
const summaryPill =
  "pill-white inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-3.5 text-[13px] text-ink-2 transition-[background-color,color,transform] duration-150 ease-snap hover:bg-white hover:text-ink active:scale-[0.97] sm:h-9";

/** "$ 36.900,00" → ["$ 36.900", ",00"]: los centavos van en gris (DESIGN §4). */
function splitMoney(cents: number) {
  const [int, dec] = formatARS(cents).split(",");
  return [int, `,${dec ?? "00"}`] as const;
}

/** Indicador del inicio: panel de vidrio con etiqueta, ícono en círculo blanco y número grande liviano. */
function StatTile({
  href,
  label,
  icon: Icon,
  value,
  muted,
  sub,
  money,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  value: ReactNode;
  muted?: ReactNode;
  sub: ReactNode;
  /** Importes: el número se ajusta al ancho de la tarjeta. */
  money?: boolean;
}) {
  return (
    <Link
      href={href}
      className="@container group glass flex min-h-[132px] min-w-0 flex-col justify-between rounded-card p-4 transition-[background-color,transform] duration-200 ease-snap active:scale-[0.985] sm:p-5 [@media(hover:hover)]:hover:bg-white/80"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="pt-1 text-[13px] font-medium leading-tight text-ink-2">{label}</span>
        <span className="pill-white grid size-9 shrink-0 place-items-center rounded-full text-ink transition-transform duration-200 ease-snap [@media(hover:hover)]:group-hover:-translate-y-0.5">
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
      </span>
      <span className="mt-3 block min-w-0">
        <span className={cn("display-num block whitespace-nowrap", money ? "text-[clamp(20px,13cqi,36px)]" : "text-[40px] sm:text-[44px]")}>
          {value}
          {muted != null && <span className="text-ink-3">{muted}</span>}
        </span>
        <span className="mt-1.5 block truncate text-[12.5px] text-ink-2">{sub}</span>
      </span>
    </Link>
  );
}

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
  const done = appts.filter((a) => a.status === "DONE").length;
  const attending = room.active.filter((t) => t.status === "IN_PROGRESS").length;
  const hasSummary = stayHome.hospitalized + stayHome.boarding > 0 || can(user.role, "reports") || pendingSales > 0 || lowStock.length > 0;
  const nextOwner = nextAppt?.pet.owners[0]?.owner;

  return (
    <>
      <header className="rise mb-6 sm:mb-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
          <div className="min-w-0">
            {/* En desktop la fecha ya está en la barra superior. */}
            <p className={`${eyebrow} mb-2.5 text-ink-2 first-letter:uppercase lg:hidden`}>{formatDayName(today)}</p>
            <h1 className="text-[40px] leading-[1] sm:text-[56px]">
              {greeting(hour)},<span className="text-ink-3"> {first}</span>
            </h1>
            <p className="mt-3 max-w-xl text-[15px] text-ink-2">
              {overdueAll.length > 0
                ? `Hay ${overdueAll.length} ${overdueAll.length === 1 ? "recordatorio vencido" : "recordatorios vencidos"} y ${weekCount} por vencer esta semana.`
                : weekCount > 0
                  ? `No hay nada vencido. Esta semana vencen ${weekCount} recordatorios.`
                  : "Todo al día. No hay nada vencido ni por vencer esta semana."}
            </p>
          </div>
          <QuickActions />
        </div>
        {hasSummary && (
          <ul className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&>li]:shrink-0" aria-label="Resumen">
            {stayHome.hospitalized + stayHome.boarding > 0 && (
              <li>
                <Link href="/panel/internacion" className={summaryPill}>
                  <BedDouble className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden />
                  <span>
                    <span className="tnum font-semibold text-ink">{stayHome.hospitalized}</span> {stayHome.hospitalized === 1 ? "internado" : "internados"} · <span className="tnum font-semibold text-ink">{stayHome.boarding}</span> en guardería
                    {stayHome.overdueDoses > 0 && <> · <span className="tnum font-semibold text-danger-ink">{stayHome.overdueDoses}</span> {stayHome.overdueDoses === 1 ? "dosis atrasada" : "dosis atrasadas"}</>}
                  </span>
                </Link>
              </li>
            )}
            {pendingSales > 0 && (
              <li>
                <Link href="/panel/ventas?vista=pendientes" className={summaryPill}>
                  <Receipt className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden />
                  <span><span className="tnum font-semibold text-ink">{pendingSales}</span> {pendingSales === 1 ? "pendiente de cobro" : "pendientes de cobro"}</span>
                </Link>
              </li>
            )}
            {lowStock.length > 0 && (
              <li>
                <Link href="/panel/inventario/stock?filtro=bajo" className={summaryPill}>
                  <PackageOpen className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden />
                  <span><span className="tnum font-semibold text-warn-ink">{lowStock.length}</span> {lowStock.length === 1 ? "producto con stock bajo" : "productos con stock bajo"}</span>
                </Link>
              </li>
            )}
            {can(user.role, "reports") && (
              <li>
                <Link href="/panel/estadisticas" className={summaryPill}>
                  <ChartColumn className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden /> Estadísticas: cómo viene la clínica
                </Link>
              </li>
            )}
          </ul>
        )}
      </header>

      {/* Fila 1: siguiente turno (acento de marca) + indicadores */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="next-h"
          className="glass-accent rise flex min-w-0 flex-col rounded-[28px] p-5 sm:p-6"
          style={{ ["--i" as string]: 1 }}
        >
          <header className="flex items-center justify-between gap-3">
            <h2 id="next-h" className="text-[20px] leading-tight sm:text-[22px]">Siguiente turno</h2>
            {nextAppt && (
              <span className="tnum rounded-full border border-edge bg-white/60 px-3 py-1 text-[13px] font-medium text-ink">
                {untilLabel(minutesOfDay(nextAppt.startsAt, tz), nowMin)}
              </span>
            )}
          </header>
          {nextAppt ? (
            <div className="mt-4 flex flex-1 flex-col gap-5">
              <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                <PetPhoto
                  species={nextAppt.pet.species}
                  photoUrl={nextAppt.pet.photoUrl}
                  name={nextAppt.pet.name}
                  size="xl"
                  className="border border-edge !rounded-[22px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="display-num text-[52px] sm:text-[64px]">{formatTime(nextAppt.startsAt, tz)}</p>
                  <p className="mt-2 truncate text-[22px] font-medium leading-tight tracking-[-0.02em]">{nextAppt.pet.name}</p>
                  <p className="mt-0.5 truncate text-sm text-ink-2">
                    {nextAppt.reason}
                    {nextOwner && <> · {fullName(nextOwner)}</>}
                  </p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Link href={`/panel/mascotas/${nextAppt.petId}`} className={buttonClass("night", "md", "max-sm:h-11 max-sm:flex-1")}>
                  Ver ficha <ArrowRight className="size-4" aria-hidden strokeWidth={1.75} />
                </Link>
                <Link href={agendaHref} className={buttonClass("secondary", "md", "max-sm:h-11 max-sm:flex-1")}>
                  <CalendarDays className="size-4" strokeWidth={1.75} aria-hidden /> Ver en la agenda
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 items-end justify-between gap-4">
              <div className="flex h-full flex-col justify-between gap-5">
                <div>
                  <p className="text-[30px] font-medium leading-[1.05] tracking-[-0.03em] sm:text-[36px]">
                    {appts.length === 0 ? "Día sin turnos" : "No quedan turnos por hoy"}
                  </p>
                  <p className="mt-2 max-w-xs text-sm text-ink-2">
                    {appts.length === 0 ? "Los turnos que agendes para hoy van a aparecer acá." : "Ya pasaron todos los turnos del día."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/panel/agenda?nuevo=1" className={buttonClass("night", "md", "max-sm:h-11")}>
                    <Plus className="size-4" aria-hidden strokeWidth={1.75} /> Agendar turno
                  </Link>
                </div>
              </div>
              <Image src={ILLUSTRATIONS.emptyAgenda} alt="" width={200} height={160} className="hidden h-auto w-40 shrink-0 select-none sm:block xl:w-48" />
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatTile
            href={agendaHref}
            label="Turnos de hoy"
            icon={CalendarDays}
            value={active.length > 0 ? done : 0}
            muted={active.length > 0 ? ` de ${active.length}` : undefined}
            sub={active.length > 0 ? `${active.length - done} por atender` : "Sin turnos agendados"}
          />
          <StatTile
            href="/panel/sala"
            label="Esperan en sala"
            icon={DoorOpen}
            value={roomWaiting}
            sub={room.active.length === 0 ? "La sala está vacía" : `${attending} en atención`}
          />
          <StatTile
            href="/panel/recordatorios"
            label="Para avisar"
            icon={BellRing}
            value={toNotify.length}
            sub={overdueToNotify.length > 0 ? <span className="text-danger-ink">{overdueToNotify.length} {overdueToNotify.length === 1 ? "vencido" : "vencidos"}</span> : "Nada vencido"}
          />
          {collected ? (
            <StatTile
              href="/panel/cobros?periodo=today"
              label="Cobrado hoy"
              icon={Wallet}
              money
              value={splitMoney(collected.totalCents)[0]}
              muted={splitMoney(collected.totalCents)[1]}
              sub={collected.count === 0 ? "Sin cobros todavía" : collected.count === 1 ? "1 cobro" : `${collected.count} cobros`}
            />
          ) : (
            <StatTile
              href="/panel/mascotas"
              label="Pacientes activos"
              icon={PawPrint}
              value={activePets}
              sub="En la clínica"
            />
          )}
        </div>
      </div>

      {/* Fila 2: agenda del día + avisos */}
      <div className="mt-3 grid grid-cols-1 items-start gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 2 }}
          title="Agenda de hoy"
          meta={active.length ? `${active.length} ${active.length === 1 ? "turno" : "turnos"}` : undefined}
          action={<Link href="/panel/agenda" className={panelLink}>Abrir agenda <ArrowRight className="size-3.5" aria-hidden strokeWidth={1.75} /></Link>}
        >
          {appts.length === 0 ? (
            <EmptyState
              icon={<CalendarDays strokeWidth={1.75} />}
              title="No hay turnos para hoy"
              description="Buen momento para un mate."
              action={<Link href="/panel/agenda?nuevo=1" className={buttonClass("secondary", "sm", "max-sm:h-10")}><Plus className="size-3.5" aria-hidden strokeWidth={1.75} /> Nuevo turno</Link>}
              className="px-0 py-4"
            />
          ) : (
            <AgendaTimeline items={timeline} href={agendaHref} nowIndex={nowIndex} nowLabel={nowLabel} />
          )}
        </HomeCard>

        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 3 }}
          title="Para avisar"
          meta={toNotify.length ? `${toNotify.length} sin avisar` : undefined}
          action={<Link href="/panel/recordatorios" className={panelLink}>Ver todos <ArrowRight className="size-3.5" aria-hidden strokeWidth={1.75} /></Link>}
        >
          {groups.length === 0 ? (
            <EmptyState illustration={ILLUSTRATIONS.emptyReminders} title="Nadie para avisar" description="Los avisos urgentes ya salieron. Buen trabajo." className="px-0 py-4" />
          ) : (
            <NotifyCardBody groups={groups} totalAll={toNotify.length} />
          )}
        </HomeCard>
      </div>

      {/* Fila 3: sala + pacientes recientes */}
      <div className="mt-3 grid grid-cols-1 items-start gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 4 }}
          title="En sala"
          meta={room.active.length ? `${roomWaiting} ${roomWaiting === 1 ? "espera" : "esperan"}` : undefined}
          action={<Link href="/panel/sala" className={panelLink}>Abrir la sala <ArrowRight className="size-3.5" aria-hidden strokeWidth={1.75} /></Link>}
        >
          <RoomCardBody items={roomItems} serverNow={Date.now()} />
        </HomeCard>

        <HomeCard
          className="rise"
          style={{ ["--i" as string]: 5 }}
          title="Atendidos hace poco"
          action={<Link href="/panel/mascotas" className={panelLink}><span className="tnum">{activePets}</span> <span className="max-sm:hidden">{activePets === 1 ? "paciente activo" : "pacientes activos"}</span><span className="sm:hidden">activos</span></Link>}
        >
          {recent.length === 0 ? (
            <p className="rounded-control bg-sunken px-4 py-6 text-center text-sm text-ink-2">Todavía no hay eventos registrados.</p>
          ) : (
            <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
              {recent.map((p) => (
                <li key={p.petId} className="w-[132px] shrink-0 snap-start sm:w-auto">
                  <Link href={`/panel/mascotas/${p.petId}`} className="group block rounded-[18px] transition-transform duration-200 ease-snap active:scale-[0.98]">
                    <div className="aspect-square w-full overflow-hidden rounded-[18px] border border-edge">
                      <PetPhoto species={p.species} photoUrl={p.photoUrl} name={p.name} size="fill" className="!rounded-[17px] transition-transform duration-300 ease-snap [@media(hover:hover)]:group-hover:scale-[1.03]" />
                    </div>
                    <p className="mt-2 truncate font-semibold">{p.name}</p>
                    <p className="truncate text-[12.5px] text-ink-2">{p.eventName}</p>
                    <p className="truncate text-[12px] text-ink-3 first-letter:uppercase">{relativeDays(p.date, today)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </HomeCard>
      </div>
    </>
  );
}
