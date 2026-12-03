import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, CalendarHeart, Plus } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOpenReminders } from "@/server/services/reminders";
import { listAppointments } from "@/server/services/appointments";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { ReminderRow, type ReminderRowData } from "@/components/reminders/reminder-row";
import { STATUS_ICON } from "@/components/agenda/status";
import { APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { APPT_TONE } from "@/lib/appointments";
import { addDays, dayRange, formatDate, formatDayName, formatTime, minutesOfDay, relativeDays, todayDate, toDateInput } from "@/lib/dates";
import { cn, fullName, whatsappLink } from "@/lib/format";
import { reminderUrgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";

export const metadata: Metadata = { title: "Inicio" };

function greeting(hour: number) {
  if (hour < 12) return "Buen día";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

const PER_GROUP = 4;

export default async function HomePage() {
  const { user, clinic, clinicId } = await requireStaff();
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("es-AR", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now));
  const nowMin = minutesOfDay(now, tz);
  const { start, end } = dayRange(today, tz);

  const [reminders, activePets, weekCount, appts] = await Promise.all([
    listOpenReminders(db, clinicId),
    db.pet.count({ where: { clinicId, deceased: false } }),
    db.reminder.count({ where: { clinicId, status: { in: ["PENDING", "NOTIFIED"] }, dueDate: { gte: today, lte: addDays(today, 7) }, pet: { deceased: false } } }),
    listAppointments(db, clinicId, start, end),
  ]);

  const overdueAll = reminders.filter((r) => reminderUrgency(r.dueDate, today, clinic.reminderLeadDays) === "OVERDUE");
  // "A quién avisar" = todavía sin avisar (PENDING), vencidos o dentro de la ventana de aviso.
  const toNotify = reminders.filter((r) => r.status === "PENDING" && reminderUrgency(r.dueDate, today, clinic.reminderLeadDays) !== "FUTURE");
  const overdueToNotify = toNotify.filter((r) => reminderUrgency(r.dueDate, today, clinic.reminderLeadDays) === "OVERDUE");
  const soonToNotify = toNotify.filter((r) => reminderUrgency(r.dueDate, today, clinic.reminderLeadDays) === "SOON");

  const toRow = (r: (typeof reminders)[number]) => {
    const urgency = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
    const owner = r.pet.owners[0]?.owner;
    const msg = reminderMessage({ ownerFirstName: owner?.firstName, clinicName: clinic.name, petName: r.pet.name, title: r.title, dueDate: r.dueDate, overdue: urgency === "OVERDUE" });
    const row: ReminderRowData = {
      id: r.id, petId: r.petId, petName: r.pet.name, title: r.title, dueInput: toDateInput(r.dueDate), dueLabel: formatDate(r.dueDate),
      relative: relativeDays(r.dueDate, today), urgency, status: "PENDING", notes: r.notes,
      ownerId: owner?.id ?? null, ownerName: owner ? fullName(owner) : null, waHref: whatsappLink(owner?.phone, msg), message: msg,
    };
    return row;
  };
  const groups = [
    { key: "OVERDUE", label: "Vencidos", dot: "bg-danger", all: overdueToNotify, rows: overdueToNotify.slice(0, PER_GROUP).map(toRow) },
    { key: "SOON", label: "Esta semana", dot: "bg-warn", all: soonToNotify, rows: soonToNotify.slice(0, PER_GROUP).map(toRow) },
  ].filter((g) => g.all.length > 0);
  const hidden = toNotify.length - groups.reduce((n, g) => n + g.rows.length, 0);

  const active = appts.filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW");
  const nextId = appts.find((a) => (a.status === "SCHEDULED" || a.status === "CONFIRMED") && minutesOfDay(a.startsAt, tz) + a.durationMin > nowMin)?.id;

  const first = user.name.replace(/^(Dra?\.)\s*/, "").split(" ")[0];
  const kpis = [
    { label: "turnos hoy", value: active.length, href: "/panel/agenda", tone: "text-ink" },
    { label: "vencidos", value: overdueAll.length, href: "/panel/recordatorios", tone: overdueAll.length ? "text-danger-ink" : "text-ink" },
    { label: "vencen en 7 días", value: weekCount, href: "/panel/recordatorios", tone: "text-ink" },
    { label: "pacientes activos", value: activePets, href: "/panel/mascotas", tone: "text-ink" },
  ];

  return (
    <>
      <header className="rise mb-6 sm:mb-8">
        <p className="mb-1 text-sm text-ink-3 first-letter:uppercase sm:hidden">{formatDayName(today)}</p>
        <h1 className="text-[34px] leading-tight sm:text-[44px]">{greeting(hour)}, {first}</h1>
        <p className="mt-2 max-w-xl text-[15px] text-ink-2">
          {overdueAll.length > 0
            ? `Hay ${overdueAll.length} ${overdueAll.length === 1 ? "recordatorio vencido" : "recordatorios vencidos"} y ${weekCount} por vencer esta semana.`
            : weekCount > 0
              ? `No hay nada vencido. Esta semana vencen ${weekCount} recordatorios.`
              : "Todo al día. No hay nada vencido ni por vencer esta semana."}
        </p>
      </header>

      <Card className="rise mb-6 overflow-hidden" style={{ ["--i" as string]: 1 }}>
        <ul className="grid grid-cols-2 divide-line max-sm:[&>li:nth-child(n+3)]:border-t max-sm:[&>li:nth-child(even)]:border-l sm:grid-cols-4 sm:divide-x">
          {kpis.map((k) => (
            <li key={k.label} className="border-line">
              <Link href={k.href} className="group block px-4 py-3.5 transition-colors duration-150 hover:bg-sunken/60 sm:px-5 sm:py-4">
                <span className={cn("tnum block font-display text-[26px] font-semibold leading-none sm:text-[30px]", k.tone)}>{k.value}</span>
                <span className="mt-1.5 block text-[13px] text-ink-3">{k.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="rise lg:col-start-2 lg:row-start-1" style={{ ["--i" as string]: 2 }}>
          <CardHeader
            title="Agenda de hoy"
            description={active.length ? `${active.length} ${active.length === 1 ? "turno" : "turnos"}` : undefined}
            action={<Link href="/panel/agenda" className={buttonClass("ghost", "sm")}>Abrir <ArrowRight className="size-3.5" aria-hidden /></Link>}
          />
          {appts.length === 0 ? (
            <EmptyState
              icon={<CalendarHeart />}
              title="No hay turnos para hoy"
              description="Buen momento para un mate."
              action={<Link href="/panel/agenda" className={buttonClass("secondary", "sm")}><Plus className="size-3.5" aria-hidden /> Nuevo turno</Link>}
              className="py-10"
            />
          ) : (
            <ul className="mt-2 divide-y divide-line pb-1">
              {appts.map((a) => {
                const st = a.status as AppointmentStatus;
                const Icon = STATUS_ICON[st];
                const closed = st === "CANCELLED" || st === "NO_SHOW";
                return (
                  <li key={a.id}>
                    <Link href={`/panel/agenda?view=day&date=${toDateInput(today)}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-sunken/60">
                      <span className={cn("tnum w-11 shrink-0 text-[15px] font-semibold", closed && "text-ink-3 line-through decoration-1")}>{formatTime(a.startsAt, tz)}</span>
                      <SpeciesAvatar species={a.pet.species} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-sm font-semibold", closed && "text-ink-3")}>{a.pet.name}</span>
                        <span className="block truncate text-[13px] text-ink-3">{a.reason}</span>
                      </span>
                      {a.id === nextId ? (
                        <Badge tone="brand">Siguiente</Badge>
                      ) : (
                        <Badge tone={APPT_TONE[st]} className="shrink-0"><Icon className="size-3" aria-hidden />{APPOINTMENT_STATUS_LABEL[st]}</Badge>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="rise lg:col-start-1 lg:row-start-1" style={{ ["--i" as string]: 3 }}>
          <CardHeader
            title="A quién avisar"
            description={toNotify.length ? `${toNotify.length} sin avisar, listos para WhatsApp.` : undefined}
            action={<Link href="/panel/recordatorios" className={buttonClass("ghost", "sm")}>Ver todos ({toNotify.length}) <ArrowRight className="size-3.5" aria-hidden /></Link>}
          />
          {groups.length === 0 ? (
            <EmptyState icon={<BellRing />} title="Nadie para avisar" description="Los avisos urgentes ya salieron. Buen trabajo." className="py-12" />
          ) : (
            <div className="pb-1">
              {groups.map((g) => (
                <section key={g.key} aria-label={g.label}>
                  <p className="mt-3 flex items-center gap-2 px-5 text-[13px] font-semibold text-ink-2">
                    <span className={cn("size-2 rounded-full", g.dot)} aria-hidden />
                    {g.label}
                    <span className="tnum font-medium text-ink-3">{g.all.length}</span>
                  </p>
                  <ul className="divide-y divide-line">
                    {g.rows.map((r) => <ReminderRow key={r.id} r={r} today={toDateInput(today)} />)}
                  </ul>
                  {g.all.length > g.rows.length && (
                    <p className="px-5 pb-2 pt-1 text-[13px] text-ink-3">y {g.all.length - g.rows.length} más</p>
                  )}
                </section>
              ))}
              {hidden > 0 && (
                <div className="border-t border-line px-5 py-3">
                  <Link href="/panel/recordatorios" className={buttonClass("secondary", "sm")}>Ver los {toNotify.length} <ArrowRight className="size-3.5" aria-hidden /></Link>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
