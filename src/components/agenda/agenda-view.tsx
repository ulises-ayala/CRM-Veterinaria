"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/field";
import { SERVICE_AREAS, SERVICE_AREA_LABEL, type ServiceArea } from "@/lib/constants";
import { ILLUSTRATIONS } from "@/lib/assets";
import type { PetOption } from "./pet-picker";
import type { PosProduct } from "@/server/services/catalog";
import { RegisterEventDialog } from "@/components/events/register-event-dialog";
import { AppointmentFormDialog, type AppointmentDraft } from "./appointment-form";
import { AppointmentSheet, changeStatus, checkInAppointment } from "./appointment-sheet";
import { DayList } from "./day-list";
import { WeekGrid } from "./week-grid";
import { ResourceDay, type ResourceColumn } from "./resource-day";
import type { AgendaDay, AgendaEventType, ApptData, GridColumn, ServiceTypeOption, StaffOption } from "./types";

export type AgendaViewMode = "day" | "week" | "list";

interface Props {
  view: AgendaViewMode;
  focus: string;
  today: string;
  days: AgendaDay[];
  rangeLabel: string;
  prev: string;
  next: string;
  appointments: ApptData[];
  pets: PetOption[];
  petSpecies: Record<string, string>;
  /** Profesionales para elegir al agendar. */
  staff: StaffOption[];
  /** Columnas de la vista Día: profesionales de la clínica y los que tienen turnos ese día. */
  professionals: StaffOption[];
  serviceTypes: ServiceTypeOption[];
  /** Horario de atención por fecha (minutos desde medianoche); null = cerrado. */
  dayHours: Record<string, { open: number; close: number } | null>;
  startHour: number;
  endHour: number;
  /** Filtros vigentes: "" = todos, "none" = sin asignar, o el id del profesional. */
  prof: string;
  area: string;
  currentStaffId: string;
  eventTypes: AgendaEventType[];
  nowMin: number;
  canDelete: boolean;
  /** La URL trae ?nuevo=1: abrir el alta de turno al entrar. */
  initialNew?: boolean;
  /** Catálogo para la comanda al registrar la atención. */
  catalog?: PosProduct[];
}

export function AgendaView(p: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<{ draft: AppointmentDraft } | null>(null);
  const [registering, setRegistering] = React.useState<ApptData | null>(null);
  const selected = p.appointments.find((a) => a.id === openId) ?? null;
  const dayLabel = (a: ApptData) => p.days.find((d) => d.key === a.date)?.long ?? a.date;
  /** Mantiene los filtros al navegar entre fechas y vistas. */
  const q = (view: string, date: string, over: { prof?: string; area?: string } = {}) => {
    const prof = over.prof ?? p.prof;
    const area = over.area ?? p.area;
    return `?view=${view}&date=${date}${prof ? `&prof=${encodeURIComponent(prof)}` : ""}${area ? `&area=${area}` : ""}`;
  };
  const refresh = () => router.refresh();
  const filtered = !!p.prof || !!p.area;

  const stats = React.useMemo(() => {
    const active = p.appointments.filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW");
    return { total: active.length };
  }, [p.appointments]);

  const newAt = (date: string, time: string, staffId?: string | null) => setForm({ draft: { date, time, ...(staffId !== undefined ? { staffId: staffId ?? "" } : {}) } });
  const defaultDate = p.view !== "week" ? p.focus : p.today >= p.days[0].key && p.today <= p.days[p.days.length - 1].key ? p.today : p.days[0].key;

  // "+ Nuevo → Turno" navega a ?nuevo=1: abre el alta y limpia la URL para que no se reabra al recargar.
  React.useEffect(() => {
    if (!p.initialNew) return;
    setForm({ draft: { date: defaultDate, time: "" } });
    router.replace(`${pathname}${q(p.view, p.focus)}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.initialNew]);

  const resourceColumns: ResourceColumn[] = React.useMemo(() => {
    const day = p.days[0];
    const open = p.dayHours[day.key] ?? null;
    const base = { date: day.key, isToday: day.isToday, open };
    const people = p.prof === "none" ? [] : p.prof ? p.professionals.filter((s) => s.id === p.prof) : p.professionals;
    const cols: ResourceColumn[] = people.map((s) => ({
      ...base,
      key: s.id,
      staffId: s.id,
      name: s.name,
      label: s.name,
      items: p.appointments.filter((a) => a.staffId === s.id),
    }));
    if (!p.prof || p.prof === "none") {
      cols.push({ ...base, key: "none", staffId: null, name: "Sin asignar", label: "Sin asignar", items: p.appointments.filter((a) => !a.staffId) });
    }
    return cols;
  }, [p.days, p.dayHours, p.prof, p.professionals, p.appointments]);

  const weekColumns: GridColumn[] = React.useMemo(
    () =>
      p.days.map((d) => ({
        key: d.key,
        label: d.long,
        date: d.key,
        isToday: d.isToday,
        open: p.dayHours[d.key] ?? null,
        items: p.appointments.filter((a) => a.date === d.key),
      })),
    [p.days, p.dayHours, p.appointments],
  );

  const regTypes = registering
    ? p.eventTypes
        .filter((t) => !t.species || t.species.split(",").includes(p.petSpecies[registering.petId] ?? ""))
        .map((t) => ({ id: t.id, name: t.name, category: t.category, repeatEveryDays: t.repeatEveryDays }))
    : [];

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[40px] leading-[1.02] sm:text-[52px]">Agenda</h1>
          <p className="mt-3 text-[15px] text-ink-2">
            {stats.total === 0
              ? p.view !== "week" ? "No hay turnos para este día." : "No hay turnos en esta semana."
              : `${stats.total} ${stats.total === 1 ? "turno" : "turnos"} ${p.view !== "week" ? "para este día" : "en la semana"}.`}
            {filtered && " Hay filtros activos."}
          </p>
        </div>
        <Button size="lg" onClick={() => newAt(defaultDate, "")}>
          <Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo turno
        </Button>
      </header>

      {/* Barra de navegación y filtros: un panel de vidrio */}
      <div className="glass mb-3 rounded-card sm:mb-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 p-3 sm:px-4">
          <div className="order-1 flex items-center gap-1.5">
            <Link href={q(p.view, p.prev)} aria-label={p.view !== "week" ? "Día anterior" : "Semana anterior"} scroll={false} className={buttonClass("secondary", "icon")}>
              <ChevronLeft className="size-[18px]" strokeWidth={1.75} />
            </Link>
            <Link href={q(p.view, p.next)} aria-label={p.view !== "week" ? "Día siguiente" : "Semana siguiente"} scroll={false} className={buttonClass("secondary", "icon")}>
              <ChevronRight className="size-[18px]" strokeWidth={1.75} />
            </Link>
            <Link href={q(p.view, p.today)} scroll={false} className={buttonClass("secondary", "md", "px-4")} aria-disabled={p.focus === p.today && p.view !== "week"}>
              Hoy
            </Link>
          </div>
          <h2 className="order-3 min-w-0 flex-1 basis-full px-1 font-display text-[24px] leading-tight first-letter:uppercase sm:order-2 sm:basis-48 sm:px-0" aria-live="polite">{p.rangeLabel}</h2>
          <label className="sr-only" htmlFor="ag-goto">Ir a una fecha</label>
          <input
            id="ag-goto"
            type="date"
            value={p.focus}
            onChange={(e) => e.target.value && router.push(q(p.view, e.target.value), { scroll: false })}
            className="tnum order-3 hidden h-10 rounded-full border border-line-strong bg-field px-4 text-sm transition-[border-color,box-shadow] duration-150 hover:border-ink-3/50 focus:border-brand-700 focus:outline-none focus:ring-[3px] focus:ring-brand/30 sm:block"
          />
          <Segmented
            className="order-2 ml-auto sm:order-4 sm:ml-0"
            label="Vista"
            value={p.view}
            onChange={(v) => router.push(q(v, p.focus), { scroll: false })}
            options={[
              { value: "day", label: "Día" },
              { value: "week", label: "Semana" },
              { value: "list", label: "Lista" },
            ]}
          />
        </div>
  
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-line px-3 py-2.5 sm:px-4" role="group" aria-label="Filtros de la agenda">
          <div className="flex items-center gap-2">
            <label htmlFor="ag-prof" className="text-[13px] font-medium text-ink-2">Profesional</label>
            <div className="w-52 max-sm:w-40">
              <Select id="ag-prof" value={p.prof} onChange={(e) => router.push(q(p.view, p.focus, { prof: e.target.value }), { scroll: false })} className="h-9 text-sm max-sm:h-10">
                <option value="">Todos</option>
                {p.professionals.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                <option value="none">Sin asignar</option>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="ag-area" className="text-[13px] font-medium text-ink-2">Área</label>
            <div className="w-52 max-sm:w-40">
              <Select id="ag-area" value={p.area} onChange={(e) => router.push(q(p.view, p.focus, { area: e.target.value }), { scroll: false })} className="h-9 text-sm max-sm:h-10">
                <option value="">Todas</option>
                {SERVICE_AREAS.map((a) => <option key={a} value={a}>{SERVICE_AREA_LABEL[a as ServiceArea]}</option>)}
              </Select>
            </div>
          </div>
          {filtered && (
            <Link href={q(p.view, p.focus, { prof: "", area: "" })} scroll={false} className="text-[13px] font-medium text-brand-800 underline-offset-4 hover:underline">
              Quitar filtros
            </Link>
          )}
        </div>
      </div>

      {p.view === "day" ? (
        <div className="rise">
          <ResourceDay
            columns={resourceColumns}
            startHour={p.startHour}
            endHour={p.endHour}
            nowMin={p.nowMin}
            isToday={p.focus === p.today}
            emptyText={p.focus === p.today ? "No hay turnos para hoy" : "No hay turnos para este día"}
            onOpen={(a) => setOpenId(a.id)}
            onRegister={setRegistering}
            onCheckIn={(a) => void checkInAppointment(a, refresh)}
            onCreateAt={newAt}
          />
        </div>
      ) : p.view === "list" ? (
        <div className="glass rise overflow-hidden rounded-card [&>ul]:border-t-0">
          <DayList
            appointments={p.appointments}
            isToday={p.focus === p.today}
            nowMin={p.nowMin}
            onOpen={(a) => setOpenId(a.id)}
            onRegister={setRegistering}
            onCheckIn={(a) => void checkInAppointment(a, refresh)}
            onCreate={() => newAt(p.focus, "")}
            emptyText={p.focus === p.today ? "No hay turnos para hoy" : "No hay turnos para este día"}
          />
        </div>
      ) : (
        <>
          <div className="rise hidden md:block">
            <WeekGrid
              days={p.days}
              columns={weekColumns}
              startHour={p.startHour}
              endHour={p.endHour}
              nowMin={p.nowMin}
              href={(d) => q("day", d)}
              onOpen={(a) => setOpenId(a.id)}
              onCreateAt={(d, t) => newAt(d, t)}
            />
          </div>
          <div className="space-y-3 md:hidden">
            {p.appointments.length === 0 && (
              <div className="glass rounded-card">
                <EmptyState illustration={ILLUSTRATIONS.emptyAgenda} title="Semana libre" description="No hay turnos esta semana. Agendá el primero." action={<Button onClick={() => newAt(defaultDate, "")}><Plus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo turno</Button>} />
              </div>
            )}
            {p.days.map((d) => {
              const items = p.appointments.filter((a) => a.date === d.key);
              if (items.length === 0 && p.appointments.length === 0) return null;
              if (items.length === 0 && new Date(`${d.key}T12:00:00Z`).getUTCDay() === 0) return null;
              return (
                <section key={d.key} aria-labelledby={`d-${d.key}`} className="glass overflow-hidden rounded-card">
                  <div className="flex items-center gap-2.5 px-4 py-3">
                    <h3 id={`d-${d.key}`} className="text-[17px] first-letter:uppercase">{d.long}</h3>
                    {d.isToday && <span className="rounded-full bg-night px-2 py-0.5 text-[11px] font-semibold text-night-fg">Hoy</span>}
                    <span className="tnum text-[13px] text-ink-3">{items.length}</span>
                  </div>
                  <DayList appointments={items} isToday={d.isToday} nowMin={p.nowMin} onOpen={(a) => setOpenId(a.id)} onRegister={setRegistering} onCheckIn={(a) => void checkInAppointment(a, refresh)} compactEmpty emptyText="Sin turnos." />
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
          setForm({ draft: { id: a.id, petId: a.petId, date: a.date, time: a.time, durationMin: a.durationMin, reason: a.reason, staffId: a.staffId, serviceTypeId: a.serviceTypeId } });
        }}
        onRegister={(a) => {
          setOpenId(null);
          setRegistering(a);
        }}
      />

      <AppointmentFormDialog
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        draft={form?.draft ?? { date: p.today, time: "" }}
        pets={p.pets}
        staff={p.staff}
        serviceTypes={p.serviceTypes}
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
          catalog={p.catalog}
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
