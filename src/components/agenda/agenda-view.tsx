"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { SearchOption } from "@/components/ui/search-select";
import { RegisterEventDialog } from "@/components/events/register-event-dialog";
import { cn } from "@/lib/format";
import { AppointmentFormDialog, type AppointmentDraft } from "./appointment-form";
import { AppointmentSheet, changeStatus } from "./appointment-sheet";
import { DayList } from "./day-list";
import { WeekGrid } from "./week-grid";
import type { AgendaDay, AgendaEventType, ApptData, StaffOption } from "./types";

interface Props {
  view: "day" | "week";
  focus: string;
  today: string;
  days: AgendaDay[];
  rangeLabel: string;
  prev: string;
  next: string;
  appointments: ApptData[];
  pets: SearchOption[];
  petSpecies: Record<string, string>;
  staff: StaffOption[];
  currentStaffId: string;
  eventTypes: AgendaEventType[];
  nowMin: number;
  canDelete: boolean;
}

export function AgendaView(p: Props) {
  const router = useRouter();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<{ draft: AppointmentDraft } | null>(null);
  const [registering, setRegistering] = React.useState<ApptData | null>(null);
  const selected = p.appointments.find((a) => a.id === openId) ?? null;
  const dayLabel = (a: ApptData) => p.days.find((d) => d.key === a.date)?.long ?? a.date;
  const q = (view: string, date: string) => `?view=${view}&date=${date}`;
  const refresh = () => router.refresh();

  const stats = React.useMemo(() => {
    const active = p.appointments.filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW");
    return { total: active.length };
  }, [p.appointments]);

  const newAt = (date: string, time: string) => setForm({ draft: { date, time } });
  const defaultDate = p.view === "day" ? p.focus : p.today >= p.days[0].key && p.today <= p.days[p.days.length - 1].key ? p.today : p.days[0].key;

  const regTypes = registering
    ? p.eventTypes
        .filter((t) => !t.species || t.species.split(",").includes(p.petSpecies[registering.petId] ?? ""))
        .map((t) => ({ id: t.id, name: t.name, category: t.category, repeatEveryDays: t.repeatEveryDays }))
    : [];

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[32px] leading-[1.1] sm:text-[38px]">Agenda</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {stats.total === 0
              ? p.view === "day" ? "No hay turnos para este día." : "No hay turnos en esta semana."
              : `${stats.total} ${stats.total === 1 ? "turno" : "turnos"} ${p.view === "day" ? "para este día" : "en la semana"}.`}
          </p>
        </div>
        <Button size="lg" onClick={() => newAt(defaultDate, "10:00")}>
          <Plus className="size-4" aria-hidden /> Nuevo turno
        </Button>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-3">
        <div className="order-1 flex items-center gap-1.5">
          <Link href={q(p.view, p.prev)} aria-label={p.view === "day" ? "Día anterior" : "Semana anterior"} scroll={false} className={buttonClass("secondary", "icon")}>
            <ChevronLeft className="size-[18px]" />
          </Link>
          <Link href={q(p.view, p.next)} aria-label={p.view === "day" ? "Día siguiente" : "Semana siguiente"} scroll={false} className={buttonClass("secondary", "icon")}>
            <ChevronRight className="size-[18px]" />
          </Link>
          <Link href={q(p.view, p.today)} scroll={false} className={buttonClass("secondary", "md")} aria-disabled={p.focus === p.today && p.view === "day"}>
            Hoy
          </Link>
        </div>
        <h2 className="order-3 min-w-0 flex-1 basis-full font-display text-[22px] leading-tight first-letter:uppercase sm:order-2 sm:basis-48" aria-live="polite">{p.rangeLabel}</h2>
        <label className="sr-only" htmlFor="ag-goto">Ir a una fecha</label>
        <input
          id="ag-goto"
          type="date"
          value={p.focus}
          onChange={(e) => e.target.value && router.push(q(p.view, e.target.value), { scroll: false })}
          className="tnum order-3 hidden h-10 rounded-control sm:block border border-line-strong bg-surface px-3 text-sm shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-ink-3/50 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
        />
        <div role="group" aria-label="Vista" className="order-2 ml-auto flex rounded-control bg-sunken p-1 sm:order-4 sm:ml-0">
          {(["day", "week"] as const).map((v) => (
            <Link
              key={v}
              href={q(v, p.focus)}
              scroll={false}
              aria-current={p.view === v ? "true" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-[0.5rem] px-4 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150",
                p.view === v ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink",
              )}
            >
              {v === "day" ? "Día" : "Semana"}
            </Link>
          ))}
        </div>
      </div>

      {p.view === "day" ? (
        <Card className="rise overflow-hidden">
          <DayList
            appointments={p.appointments}
            isToday={p.focus === p.today}
            nowMin={p.nowMin}
            onOpen={(a) => setOpenId(a.id)}
            onRegister={setRegistering}
            onCreate={() => newAt(p.focus, "10:00")}
            emptyText={p.focus === p.today ? "No hay turnos para hoy" : "No hay turnos para este día"}
          />
        </Card>
      ) : (
        <>
          <div className="rise hidden md:block">
            <WeekGrid days={p.days} appointments={p.appointments} nowMin={p.nowMin} onOpen={(a) => setOpenId(a.id)} onCreateAt={newAt} />
          </div>
          <div className="space-y-5 md:hidden">
            {p.appointments.length === 0 && (
              <Card><EmptyState icon={<CalendarDays />} title="Semana libre" description="No hay turnos esta semana. Agendá el primero." action={<Button onClick={() => newAt(defaultDate, "10:00")}><Plus className="size-4" aria-hidden /> Nuevo turno</Button>} /></Card>
            )}
            {p.days.map((d) => {
              const items = p.appointments.filter((a) => a.date === d.key);
              if (items.length === 0 && p.appointments.length === 0) return null;
              if (items.length === 0 && new Date(`${d.key}T12:00:00Z`).getUTCDay() === 0) return null;
              return (
                <section key={d.key} aria-labelledby={`d-${d.key}`}>
                  <div className="mb-2 flex items-center gap-2.5">
                    <h3 id={`d-${d.key}`} className="text-[17px] first-letter:uppercase">{d.long}</h3>
                    {d.isToday && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-fg">Hoy</span>}
                    <span className="tnum text-[13px] text-ink-3">{items.length}</span>
                  </div>
                  <Card className="overflow-hidden">
                    <DayList appointments={items} isToday={d.isToday} nowMin={p.nowMin} onOpen={(a) => setOpenId(a.id)} onRegister={setRegistering} compactEmpty emptyText="Sin turnos." />
                  </Card>
                </section>
              );
            })}
          </div>
        </>
      )}

      <AppointmentSheet
        appt={selected}
        dayLabel={selected ? dayLabel(selected) : ""}
        canDelete={p.canDelete}
        onClose={() => setOpenId(null)}
        onEdit={(a) => {
          setOpenId(null);
          setForm({ draft: { id: a.id, petId: a.petId, date: a.date, time: a.time, durationMin: a.durationMin, reason: a.reason, staffId: a.staffId } });
        }}
        onRegister={(a) => {
          setOpenId(null);
          setRegistering(a);
        }}
      />

      <AppointmentFormDialog
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        draft={form?.draft ?? { date: p.today, time: "10:00" }}
        pets={p.pets}
        staff={p.staff}
        currentStaffId={p.currentStaffId}
        today={p.today}
      />

      {registering && (
        <RegisterEventDialog
          key={registering.id}
          open
          hideTrigger
          onOpenChange={(o) => !o && setRegistering(null)}
          petId={registering.petId}
          petName={registering.petName}
          types={regTypes}
          today={p.today}
          defaultNotes={registering.reason}
          onRegistered={() => {
            const a = registering;
            setRegistering(null);
            if (a.status === "SCHEDULED" || a.status === "CONFIRMED") void changeStatus(a, "DONE", refresh);
            else refresh();
          }}
        />
      )}
    </>
  );
}
