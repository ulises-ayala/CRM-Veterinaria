"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DoorOpen, MonitorPlay, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { PetPhoto } from "@/components/ui/pet-photo";
import type { PetOption } from "@/components/agenda/pet-picker";
import type { ServiceTypeOption } from "@/components/agenda/types";
import { changeTicketStatusAction } from "@/server/actions/waiting";
import { ILLUSTRATIONS } from "@/lib/assets";
import { SERVICE_AREAS, SERVICE_AREA_LABEL, TICKET_STATUS_LABEL, type ServiceArea } from "@/lib/constants";
import { plural } from "@/lib/format";
import { sortQueue, type TicketView } from "@/lib/waiting";
import { CheckInDialog, type CheckInAppt } from "./checkin-dialog";
import { TicketCard, type TicketAction } from "./ticket-card";
import { TicketSheet } from "./ticket-sheet";
import { useAutoRefresh, useNow } from "./use-auto-refresh";

const TOAST: Record<TicketAction, (n: string) => { title: string; description?: string }> = {
  CALLED: (n) => ({ title: `Llamaste a ${n}`, description: "Aparece en la pantalla de llamados." }),
  WAITING: (n) => ({ title: `${n} volvió a la cola` }),
  IN_PROGRESS: (n) => ({ title: `${n}: en atención` }),
  DONE: (n) => ({ title: `${n} terminó`, description: "Si venía con turno, quedó como atendido." }),
  READY_TO_PAY: (n) => ({ title: `${n} pasa a cobrar`, description: "El mostrador lo ve en “Para cobrar”." }),
  LEFT: (n) => ({ title: `${n} se fue`, description: "Salió de la cola." }),
};

/** Orden dentro de un área: en atención → llamados → en espera (urgentes primero) → para cobrar. */
function groupTickets(items: TicketView[]) {
  return [
    { key: "attending", title: "En atención", items: sortQueue(items.filter((t) => t.status === "IN_PROGRESS" || t.status === "CALLED").map(asQueue)).map(back(items)) },
    { key: "waiting", title: "En espera", items: sortQueue(items.filter((t) => t.status === "WAITING").map(asQueue)).map(back(items)) },
    { key: "pay", title: "Para cobrar", items: items.filter((t) => t.status === "READY_TO_PAY") },
  ].filter((g) => g.items.length > 0);
}
const asQueue = (t: TicketView) => ({ id: t.id, priority: t.priority, arrivedAt: new Date(t.arrivedAt) });
const back = (all: TicketView[]) => (q: { id: string }) => all.find((t) => t.id === q.id)!;

export function SalaBoard({
  tickets,
  past,
  meId,
  serverNow,
  checkInAppts,
  pets,
  serviceTypes,
  initialOpenId,
  canHospitalize,
}: {
  tickets: TicketView[];
  past: TicketView[];
  meId: string;
  serverNow: number;
  checkInAppts: CheckInAppt[];
  pets: PetOption[];
  serviceTypes: ServiceTypeOption[];
  initialOpenId?: string;
  canHospitalize?: boolean;
}) {
  const router = useRouter();
  useAutoRefresh(10_000);
  const now = useNow(serverNow);
  const [filter, setFilter] = React.useState<"all" | "mine">("all");
  const [checkIn, setCheckIn] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(initialOpenId ?? null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [leaving, setLeaving] = React.useState<TicketView | null>(null);
  const [showPast, setShowPast] = React.useState(false);
  const [, startTransition] = React.useTransition();

  const mineOf = (t: TicketView) => t.staffId === meId || (t.apptStaffId === meId && t.status === "WAITING");
  const visible = filter === "mine" ? tickets.filter(mineOf) : tickets;
  const opened = [...tickets, ...past].find((t) => t.id === openId) ?? null;
  const unreadTotal = tickets.reduce((n, t) => n + t.unread, 0);
  const waiting = tickets.filter((t) => t.status === "WAITING" || t.status === "CALLED").length;
  const urgent = tickets.filter((t) => t.priority === "URGENT" && t.status === "WAITING").length;
  const mineCount = tickets.filter(mineOf).length;

  const areas = SERVICE_AREAS.filter((a) => visible.some((t) => t.area === a));

  function act(t: TicketView, to: TicketAction) {
    if (to === "LEFT") return setLeaving(t);
    setBusyId(t.id);
    startTransition(async () => {
      const res = await changeTicketStatusAction(t.id, to);
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      const m = TOAST[to](t.petName);
      toast.success(m.title, m.description ? { description: m.description } : undefined);
      router.refresh();
    });
  }

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[40px] leading-[1.02] sm:text-[52px]">Sala de espera</h1>
          <p className="mt-3 text-[15px] text-ink-2" aria-live="polite">
            {tickets.length === 0
              ? "No hay nadie en la sala."
              : `${plural(waiting, "paciente espera", "pacientes esperan")}${urgent > 0 ? ` · ${plural(urgent, "urgencia", "urgencias")}` : ""}${unreadTotal > 0 ? ` · ${plural(unreadTotal, "mensaje sin leer", "mensajes sin leer")}` : ""}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/panel/sala/pantalla" target="_blank" className={buttonClass("secondary", "lg")}>
            <MonitorPlay className="size-4" strokeWidth={1.75} aria-hidden /> Pantalla de llamados
          </Link>
          <Button size="lg" onClick={() => setCheckIn(true)}>
            <DoorOpen className="size-4" strokeWidth={1.75} aria-hidden /> Dar ingreso
          </Button>
        </div>
      </header>

      <div className="glass mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card p-2.5 pr-5 sm:mb-4">
        <Segmented
          label="Qué mostrar"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `Toda la sala (${tickets.length})` },
            { value: "mine", label: `Mi cola (${mineCount})` },
          ]}
        />
        <p className="flex items-center gap-2 text-[13px] text-ink-2 max-sm:basis-full max-sm:px-2"><span className="size-1.5 rounded-full bg-ok" aria-hidden /> Se actualiza sola cada pocos segundos.</p>
      </div>

      {visible.length === 0 ? (
        <div className="glass rounded-card">
          <EmptyState
            illustration={ILLUSTRATIONS.emptyAgenda}
            title={filter === "mine" ? "No tenés pacientes en tu cola" : "La sala está vacía"}
            description={filter === "mine" ? "Cuando llames a alguien o te asignen un turno, aparece acá." : "Cuando llegue alguien, dale ingreso y entra a la cola."}
            action={<Button onClick={() => setCheckIn(true)}><DoorOpen className="size-4" strokeWidth={1.75} aria-hidden /> Dar ingreso</Button>}
          />
        </div>
      ) : (
        <div className="grid items-start gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
          {areas.map((a) => {
            const items = visible.filter((t) => t.area === a);
            return (
              <section key={a} aria-labelledby={`area-${a}`} className="glass min-w-0 rounded-card p-3 sm:p-4">
                <header className="mb-3 flex items-baseline justify-between gap-3 px-1.5 pt-1">
                  <h2 id={`area-${a}`} className="text-[20px] leading-tight sm:text-[22px]">{SERVICE_AREA_LABEL[a as ServiceArea]}</h2>
                  <span className="tnum text-[13px] text-ink-2">{plural(items.length, "paciente", "pacientes")}</span>
                </header>
                <div className="space-y-5">
                  {groupTickets(items).map((g) => (
                    <div key={g.key}>
                      <h3 className="mb-2 px-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{g.title}</h3>
                      <ul className="space-y-2">
                        {g.items.map((t) => (
                          <li key={t.id}>
                            <TicketCard t={t} now={now} meId={meId} busy={busyId === t.id} onAction={act} onOpen={(x) => setOpenId(x.id)} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <section className="glass mt-3 rounded-card px-5 py-4 sm:mt-4 sm:px-6" aria-labelledby="past-h">
          <div className="flex items-center justify-between gap-3">
            <h2 id="past-h" className="text-[20px] sm:text-[22px]">Pasaron hoy</h2>
            <Button variant="secondary" size="sm" className="max-sm:h-10" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)}>
              {showPast ? "Ocultar" : `Ver los ${past.length}`}
            </Button>
          </div>
          {showPast && (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {past.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5">
                  <PetPhoto species={t.species} photoUrl={t.photoUrl} name={t.petName} size="sm" />
                  <p className="min-w-0 flex-1 truncate font-medium">{t.petName}{t.ownerName && <span className="font-normal text-ink-3"> · {t.ownerName}</span>}</p>
                  <span className="hidden text-[13px] text-ink-3 sm:block">{t.serviceName ?? SERVICE_AREA_LABEL[t.area as ServiceArea]}</span>
                  <Badge tone={t.status === "DONE" ? "ok" : "warn"}>{TICKET_STATUS_LABEL[t.status]}</Badge>
                  <Button variant="ghost" size="icon" className="!size-10 sm:!size-9" onClick={() => setOpenId(t.id)} aria-label={`Ver mensajes de ${t.petName}`}><Users className="size-4" strokeWidth={1.75} aria-hidden /></Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <CheckInDialog open={checkIn} onOpenChange={setCheckIn} appts={checkInAppts} pets={pets} serviceTypes={serviceTypes} />
      <TicketSheet ticket={opened} onClose={() => setOpenId(null)} canHospitalize={canHospitalize} />
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(o) => !o && setLeaving(null)}
        title={`¿${leaving?.petName ?? ""} se fue?`}
        description="Sale de la cola sin atenderse. Si volvió a esperar, dale ingreso de nuevo. El turno de la agenda no se modifica."
        confirmLabel="Sí, se fue"
        danger
        loading={busyId === leaving?.id}
        onConfirm={() => {
          const t = leaving;
          if (!t) return;
          setBusyId(t.id);
          startTransition(async () => {
            const res = await changeTicketStatusAction(t.id, "LEFT");
            setBusyId(null);
            setLeaving(null);
            if (!res.ok) return void toast.error(res.error);
            toast.success(TOAST.LEFT(t.petName).title);
            router.refresh();
          });
        }}
      />
    </>
  );
}

